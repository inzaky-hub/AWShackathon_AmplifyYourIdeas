/**
 * account-deletion Lambda
 *
 * Permanently deletes all data owned by a user:
 *   1. Query DynamoDB for all items where PK = "USER#<sub>" (paginated)
 *   2. Query GSI1 for all items where ownerId = sub (paginated)
 *   3. Batch-delete all DynamoDB records (25 per BatchWriteItem call)
 *   4. List and delete all S3 objects under proofs/<sub>/, exports/<sub>/, pdfs/<sub>/
 *      (1 000 per DeleteObjects call)
 *   5. Delete the Cognito user via AdminDeleteUser
 *
 * Input:  { ownerId: string }  — the Cognito sub from ctx.identity.sub
 * Output: { success: boolean }
 *
 * Requirement 16.6: must complete within 30 seconds (Lambda timeout set accordingly).
 */

import {
  DynamoDBClient,
  QueryCommand,
  BatchWriteItemCommand,
  type WriteRequest,
} from '@aws-sdk/client-dynamodb';
import {
  S3Client,
  ListObjectsV2Command,
  DeleteObjectsCommand,
  type ObjectIdentifier,
} from '@aws-sdk/client-s3';
import {
  CognitoIdentityProviderClient,
  AdminDeleteUserCommand,
} from '@aws-sdk/client-cognito-identity-provider';
import { marshall } from '@aws-sdk/util-dynamodb';

// ── Config ────────────────────────────────────────────────────────

const REGION         = process.env.AWS_REGION         ?? 'eu-central-1';
const TABLE_NAME     = process.env.TABLE_NAME          ?? 'SiraMain';
const BUCKET         = process.env.STORAGE_BUCKET_NAME ?? 'sira-uploads';
const USER_POOL_ID   = process.env.USER_POOL_ID        ?? '';

const dynamo  = new DynamoDBClient({ region: REGION });
const s3      = new S3Client({ region: REGION });
const cognito = new CognitoIdentityProviderClient({ region: REGION });

// ── Types ─────────────────────────────────────────────────────────

export interface AccountDeletionEvent {
  arguments: { ownerId: string };
  identity?: { sub?: string };
}

export interface AccountDeletionResult {
  success: boolean;
}

// ── DynamoDB helpers ──────────────────────────────────────────────

/**
 * Query DynamoDB for all items with PK = "USER#<sub>" using paginated Query.
 * Returns an array of { PK, SK } key objects suitable for BatchWriteItem.
 */
async function queryByPrimaryKey(sub: string): Promise<WriteRequest[]> {
  const pk = `USER#${sub}`;
  const writes: WriteRequest[] = [];
  let lastKey: Record<string, unknown> | undefined;

  do {
    const result = await dynamo.send(new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'PK = :pk',
      ExpressionAttributeValues: marshall({ ':pk': pk }),
      ProjectionExpression: 'PK, SK',
      ExclusiveStartKey: lastKey as never,
    }));

    for (const item of result.Items ?? []) {
      writes.push({ DeleteRequest: { Key: item } });
    }
    lastKey = result.LastEvaluatedKey as Record<string, unknown> | undefined;
  } while (lastKey);

  return writes;
}

/**
 * Query GSI1 (index name: GSI1) for all items where ownerId = sub.
 * Returns an array of { PK, SK } key objects.
 *
 * Note: GSI projections may not include PK/SK. We ask for ALL_ATTRIBUTES
 * but only collect the table key fields to build the delete request.
 */
async function queryByOwnerGsi(sub: string): Promise<WriteRequest[]> {
  const writes: WriteRequest[] = [];
  let lastKey: Record<string, unknown> | undefined;

  do {
    try {
      const result = await dynamo.send(new QueryCommand({
        TableName: TABLE_NAME,
        IndexName: 'GSI1',
        KeyConditionExpression: 'ownerId = :sub',
        ExpressionAttributeValues: marshall({ ':sub': sub }),
        ProjectionExpression: 'PK, SK',
        ExclusiveStartKey: lastKey as never,
      }));

      for (const item of result.Items ?? []) {
        // Only add if the item has both PK and SK (table key attributes)
        if (item['PK'] && item['SK']) {
          writes.push({ DeleteRequest: { Key: { PK: item['PK'], SK: item['SK'] } } });
        }
      }
      lastKey = result.LastEvaluatedKey as Record<string, unknown> | undefined;
    } catch (err: unknown) {
      // GSI may not exist in all environments; log and continue
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`GSI1 query failed (skipping): ${message}`);
      break;
    }
  } while (lastKey);

  return writes;
}

/**
 * Deduplicate write requests by composite key "PK|SK" so we don't send
 * the same delete twice (PK-based query and GSI query may overlap).
 */
function deduplicateWriteRequests(requests: WriteRequest[]): WriteRequest[] {
  const seen = new Set<string>();
  return requests.filter(req => {
    const key = req.DeleteRequest?.Key;
    if (!key) return false;
    // DynamoDB AttributeValue objects — stringify for dedup
    const id = JSON.stringify(key);
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/**
 * Batch-delete DynamoDB records in chunks of 25 (BatchWriteItem limit).
 */
async function batchDeleteDynamoItems(requests: WriteRequest[]): Promise<void> {
  const CHUNK = 25;
  for (let i = 0; i < requests.length; i += CHUNK) {
    const chunk = requests.slice(i, i + CHUNK);
    let unprocessed = chunk;

    // Retry unprocessed items (ProvisionedThroughputExceededException, etc.)
    let attempts = 0;
    while (unprocessed.length > 0 && attempts < 5) {
      const result = await dynamo.send(new BatchWriteItemCommand({
        RequestItems: { [TABLE_NAME]: unprocessed },
      }));
      unprocessed = result.UnprocessedItems?.[TABLE_NAME] ?? [];
      if (unprocessed.length > 0) {
        attempts++;
        await delay(200 * attempts);
      }
    }

    if (unprocessed.length > 0) {
      console.warn(`${unprocessed.length} DynamoDB items could not be deleted after retries`);
    }
  }
}

// ── S3 helpers ────────────────────────────────────────────────────

const S3_PREFIXES = (sub: string) => [
  `proofs/${sub}/`,
  `exports/${sub}/`,
  `pdfs/${sub}/`,
];

/**
 * List all S3 objects under a prefix using paginated ListObjectsV2.
 */
async function listS3Objects(prefix: string): Promise<ObjectIdentifier[]> {
  const objects: ObjectIdentifier[] = [];
  let token: string | undefined;

  do {
    const result = await s3.send(new ListObjectsV2Command({
      Bucket: BUCKET,
      Prefix: prefix,
      ContinuationToken: token,
    }));

    for (const obj of result.Contents ?? []) {
      if (obj.Key) objects.push({ Key: obj.Key });
    }
    token = result.NextContinuationToken;
  } while (token);

  return objects;
}

/**
 * Delete S3 objects in chunks of 1 000 (DeleteObjects limit).
 */
async function deleteS3Objects(objects: ObjectIdentifier[]): Promise<void> {
  const CHUNK = 1000;
  for (let i = 0; i < objects.length; i += CHUNK) {
    const chunk = objects.slice(i, i + CHUNK);
    const result = await s3.send(new DeleteObjectsCommand({
      Bucket: BUCKET,
      Delete: { Objects: chunk, Quiet: true },
    }));

    if (result.Errors && result.Errors.length > 0) {
      console.warn(`S3 delete errors: ${JSON.stringify(result.Errors)}`);
    }
  }
}

// ── Utility ───────────────────────────────────────────────────────

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// ── Lambda handler ────────────────────────────────────────────────

export const handler = async (
  event: AccountDeletionEvent,
): Promise<AccountDeletionResult> => {
  // ownerId is provided in event.arguments (AppSync passes mutation arguments here)
  const ownerId = event.arguments?.ownerId ?? event.identity?.sub;

  if (!ownerId) {
    throw new Error('ownerId is required');
  }

  console.log(`Starting account deletion for sub=${ownerId}`);

  // ── 1 & 2: Collect all DynamoDB items ─────────────────────────
  const [pkItems, gsiItems] = await Promise.all([
    queryByPrimaryKey(ownerId),
    queryByOwnerGsi(ownerId),
  ]);

  const allItems = deduplicateWriteRequests([...pkItems, ...gsiItems]);
  console.log(`Found ${allItems.length} DynamoDB items to delete`);

  // ── 3: Batch delete DynamoDB records ──────────────────────────
  if (allItems.length > 0) {
    await batchDeleteDynamoItems(allItems);
    console.log('DynamoDB items deleted');
  }

  // ── 4: Delete S3 objects ───────────────────────────────────────
  const prefixes = S3_PREFIXES(ownerId);
  const allS3Objects: ObjectIdentifier[] = [];

  // List all prefixes in parallel
  const listResults = await Promise.all(prefixes.map(p => listS3Objects(p)));
  for (const objs of listResults) {
    allS3Objects.push(...objs);
  }

  console.log(`Found ${allS3Objects.length} S3 objects to delete`);

  if (allS3Objects.length > 0) {
    await deleteS3Objects(allS3Objects);
    console.log('S3 objects deleted');
  }

  // ── 5: Delete Cognito user ─────────────────────────────────────
  if (!USER_POOL_ID) {
    console.warn('USER_POOL_ID not set — skipping Cognito user deletion');
  } else {
    await cognito.send(new AdminDeleteUserCommand({
      UserPoolId: USER_POOL_ID,
      Username: ownerId, // Cognito accepts sub as the username
    }));
    console.log('Cognito user deleted');
  }

  console.log(`Account deletion complete for sub=${ownerId}`);
  return { success: true };
};
