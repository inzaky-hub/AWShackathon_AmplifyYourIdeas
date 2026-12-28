import { DynamoDBClient, PutItemCommand, DeleteItemCommand } from '@aws-sdk/client-dynamodb';
import { KMSClient, EncryptCommand } from '@aws-sdk/client-kms';
import { marshall } from '@aws-sdk/util-dynamodb';
import type { AppSyncResolverEvent } from 'aws-lambda';
import { buildAIKeyRef, buildAIKeySk } from '../_shared/aiKeyLoader';

const REGION = process.env.AWS_REGION ?? 'eu-central-1';
const TABLE_NAME = process.env.TABLE_NAME ?? 'SiraMain';
const CMK_ARN = process.env.CMK_ARN ?? '';

const dynamo = new DynamoDBClient({ region: REGION });
const kmsClient = new KMSClient({ region: REGION });

const ALLOWED_PROVIDERS = new Set(['bedrock', 'openai-compatible', 'anthropic', 'none']);
const ACTIVE_KEY_SK = 'PROVIDER#ai#ACTIVE';

interface SaveKeyArgs {
  providerId: string;
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  enabled?: boolean;
}

interface DeleteKeyArgs {
  providerId: string;
}

async function encryptApiKey(plaintext: string): Promise<string> {
  if (!CMK_ARN) {
    throw new Error('CMK_ARN non configuré.');
  }
  const { CiphertextBlob } = await kmsClient.send(
    new EncryptCommand({
      KeyId: CMK_ARN,
      Plaintext: Buffer.from(plaintext, 'utf-8'),
    }),
  );
  return Buffer.from(CiphertextBlob!).toString('base64');
}

/**
 * Gère le stockage chiffré (KMS + DynamoDB) des clés API IA fournies par l'utilisateur.
 * La clé en clair n'est jamais journalisée ni retournée au client.
 */
export const handler = async (
  event: AppSyncResolverEvent<SaveKeyArgs & DeleteKeyArgs, Record<string, unknown>>,
): Promise<string | boolean> => {
  const ownerId = (event.identity as { sub?: string } | null)?.sub;
  if (!ownerId) throw new Error('Unauthorized');

  const fieldName = event.info?.fieldName ?? '';
  const { providerId } = event.arguments;

  if (!ALLOWED_PROVIDERS.has(providerId)) {
    throw new Error(`Provider IA non supporté : ${providerId}`);
  }

  if (fieldName === 'deleteAIProviderKey') {
    await dynamo.send(
      new DeleteItemCommand({
        TableName: TABLE_NAME,
        Key: marshall({ pk: `USER#${ownerId}`, sk: buildAIKeySk(providerId) }),
      }),
    );
    await dynamo.send(
      new DeleteItemCommand({
        TableName: TABLE_NAME,
        Key: marshall({ pk: `USER#${ownerId}`, sk: ACTIVE_KEY_SK }),
      }),
    );
    return true;
  }

  const { apiKey, baseUrl, model, enabled = true } = event.arguments;
  const now = new Date().toISOString();

  if (providerId === 'openai-compatible' && baseUrl && !/^https?:\/\//i.test(baseUrl.trim())) {
    throw new Error('baseUrl invalide : doit commencer par http:// ou https://');
  }

  const apiKeyRef = apiKey?.trim() ? buildAIKeyRef(providerId) : '';
  const encryptedApiKey = apiKey?.trim() ? await encryptApiKey(apiKey.trim()) : undefined;

  if (providerId !== 'none') {
    await dynamo.send(
      new PutItemCommand({
        TableName: TABLE_NAME,
        Item: marshall(
          {
            pk: `USER#${ownerId}`,
            sk: buildAIKeySk(providerId),
            providerId,
            enabled,
            ...(encryptedApiKey ? { encryptedApiKey } : {}),
            ...(baseUrl?.trim() ? { baseUrl: baseUrl.trim() } : {}),
            ...(model?.trim() ? { model: model.trim() } : {}),
            updatedAt: now,
          },
          { removeUndefinedValues: true },
        ),
      }),
    );
  }

  // Enregistre le provider actif pour les Lambdas (offer-diagnostic, extraction-engine, cv-generator).
  await dynamo.send(
    new PutItemCommand({
      TableName: TABLE_NAME,
      Item: marshall({
        pk: `USER#${ownerId}`,
        sk: ACTIVE_KEY_SK,
        providerId,
        enabled: providerId !== 'none' && enabled,
        updatedAt: now,
      }),
    }),
  );

  // Retourne uniquement la référence opaque (jamais la clé API en clair).
  return apiKeyRef || `provider:${providerId}`;
};
