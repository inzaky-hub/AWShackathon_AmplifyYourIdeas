/**
 * confirmEntity Lambda handler
 *
 * Called from the confirmEntity AppSync mutation (Amplify Gen 2 custom handler).
 *
 * Transaction (atomic):
 *   1. Authorise — verify that the VQ item belongs to the calling user.
 *   2. Delete the ValidationQueueItem (condition: attribute_exists(id)).
 *   3. Put a new GraphNode record.
 *
 * Returns the created GraphNode on success, or throws on failure (VQ item is
 * left untouched when the transaction rolls back).
 */

import type { AppSyncResolverHandler } from 'aws-lambda';
import {
  DynamoDBClient,
  TransactWriteItemsCommand,
  GetItemCommand,
} from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import { randomUUID } from 'crypto';

const dynamo = new DynamoDBClient({ region: process.env.AWS_REGION ?? 'eu-central-1' });

interface ConfirmEntityArgs {
  id: string;
  editedValue?: string;
}

interface GraphNodeResult {
  id: string;
  __typename: string;
  owner: string;
  type: string;
  label: string;
  properties: string;
  confirmedAt: string;
  sourceProofId: string | undefined;
  createdAt: string;
  updatedAt: string;
}

function getTableNames(): { vqTable: string; nodeTable: string } {
  // Amplify Gen 2 injects individual table name env vars per model at deploy time.
  // The pattern is: AMPLIFY_DATA_<ModelName>_TABLE_NAME (all caps).
  // We also support the AMPLIFY_TABLE_NAMES JSON map for local overrides.
  const jsonMap = process.env.AMPLIFY_TABLE_NAMES;
  if (jsonMap && jsonMap !== '{}') {
    const parsed = JSON.parse(jsonMap) as Record<string, string>;
    if (parsed.ValidationQueueItem && parsed.GraphNode) {
      return { vqTable: parsed.ValidationQueueItem, nodeTable: parsed.GraphNode };
    }
  }

  const vqTable =
    process.env['AMPLIFY_DATA_VALIDATIONQUEUEITEM_TABLE_NAME'] ??
    process.env.VQ_TABLE_NAME ??
    '';
  const nodeTable =
    process.env['AMPLIFY_DATA_GRAPHNODE_TABLE_NAME'] ??
    process.env.NODE_TABLE_NAME ??
    '';

  return { vqTable, nodeTable };
}

export const handler: AppSyncResolverHandler<ConfirmEntityArgs, GraphNodeResult | null> = async (
  event
) => {
  const { id, editedValue } = event.arguments;

  // Cognito identity — `sub` is the user's stable identifier.
  const ownerId = (event.identity as { sub?: string } | null)?.sub;
  if (!ownerId) throw new Error('Unauthorized');

  const { vqTable, nodeTable } = getTableNames();

  if (!vqTable || !nodeTable) {
    throw new Error(
      'Table names not configured. ' +
        'Expected AMPLIFY_TABLE_NAMES or AMPLIFY_DATA_*_TABLE_NAME env vars.'
    );
  }

  // ── 1. Fetch the VQ item ──────────────────────────────────────────────────
  const getResult = await dynamo.send(
    new GetItemCommand({
      TableName: vqTable,
      Key: marshall({ id }),
    })
  );

  if (!getResult.Item) {
    throw new Error(`ValidationQueueItem ${id} not found`);
  }

  const vqItem = unmarshall(getResult.Item) as {
    id: string;
    owner?: string;
    ownerId?: string;
    entityType: string;
    value: string;
    sourceProofId?: string;
  };

  // Support both `owner` (Amplify Gen 2 auto-field) and `ownerId` (legacy).
  const itemOwner = vqItem.owner ?? vqItem.ownerId;
  if (itemOwner !== ownerId) {
    throw new Error('Unauthorized — item belongs to a different user');
  }

  const finalValue = editedValue ?? vqItem.value;
  const originalValue = editedValue ? vqItem.value : undefined;
  const nodeId = randomUUID();
  const now = new Date().toISOString();

  const properties: Record<string, unknown> = {
    sourceProofId: vqItem.sourceProofId,
  };
  if (originalValue !== undefined) {
    properties.originalValue = originalValue;
  }

  // ── 2. Atomic transaction ─────────────────────────────────────────────────
  //   Leg A: delete the VQ item (guarded — fails if already deleted)
  //   Leg B: create the GraphNode
  await dynamo.send(
    new TransactWriteItemsCommand({
      TransactItems: [
        {
          Delete: {
            TableName: vqTable,
            Key: marshall({ id }),
            // Guard: only delete if the item still exists (prevents double-confirm).
            ConditionExpression: 'attribute_exists(id)',
          },
        },
        {
          Put: {
            TableName: nodeTable,
            Item: marshall({
              id: nodeId,
              __typename: 'GraphNode',
              // `owner` is the Amplify Gen 2 auto-generated ownership field.
              owner: ownerId,
              type: vqItem.entityType,
              label: finalValue,
              properties: JSON.stringify(properties),
              confirmedAt: now,
              sourceProofId: vqItem.sourceProofId ?? null,
              createdAt: now,
              updatedAt: now,
            }),
            // Guard: prevent overwriting an existing node with the same id (UUID collision
            // is astronomically unlikely, but the guard makes the intent explicit).
            ConditionExpression: 'attribute_not_exists(id)',
          },
        },
      ],
    })
  );

  // ── 3. Return the new GraphNode ───────────────────────────────────────────
  return {
    id: nodeId,
    __typename: 'GraphNode',
    owner: ownerId,
    type: vqItem.entityType,
    label: finalValue,
    properties: JSON.stringify(properties),
    confirmedAt: now,
    sourceProofId: vqItem.sourceProofId,
    createdAt: now,
    updatedAt: now,
  };
};
