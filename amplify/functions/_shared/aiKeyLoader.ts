import { DynamoDBClient, GetItemCommand } from '@aws-sdk/client-dynamodb';
import { KMSClient, DecryptCommand } from '@aws-sdk/client-kms';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import type { AIProviderConfig, AIProviderId } from '../../../src/lib/ai';

const REGION = process.env.AWS_REGION ?? 'eu-central-1';
const TABLE_NAME = process.env.TABLE_NAME ?? 'SiraMain';
const CMK_ARN = process.env.CMK_ARN ?? '';

const dynamo = new DynamoDBClient({ region: REGION });
const kmsClient = new KMSClient({ region: REGION });

const ACTIVE_KEY_SK = 'PROVIDER#ai#ACTIVE';

export function buildAIKeySk(providerId: string): string {
  return `PROVIDER#ai#${providerId}#KEY`;
}

export function buildAIKeyRef(providerId: string): string {
  return `kms:${buildAIKeySk(providerId)}`;
}

async function decryptApiKey(encryptedApiKey: string): Promise<string> {
  if (!CMK_ARN) {
    throw new Error('CMK_ARN non configuré pour le déchiffrement KMS.');
  }
  const { Plaintext } = await kmsClient.send(
    new DecryptCommand({
      CiphertextBlob: Buffer.from(encryptedApiKey, 'base64'),
    }),
  );
  // Conservé uniquement en mémoire, jamais journalisé.
  return Buffer.from(Plaintext!).toString('utf-8');
}

/**
 * Charge la configuration IA d'un utilisateur depuis DynamoDB + KMS (pattern github-provider).
 * Si aucune clé utilisateur n'est enregistrée, retourne Bedrock par défaut si activé,
 * sinon null (ce qui déclenche le fallback déterministe).
 */
export async function loadUserAIConfig(
  ownerId: string | undefined,
  preferredProviderId?: AIProviderId,
): Promise<AIProviderConfig | null> {
  const defaultBedrock = (): AIProviderConfig | null =>
    process.env.BEDROCK_ENABLED === 'false'
      ? null
      : {
          providerId: 'bedrock',
          enabled: true,
          region: REGION,
          model: process.env.BEDROCK_MODEL_ID,
        };

  if (!ownerId) return defaultBedrock();

  try {
    let targetProviderId: string | undefined = preferredProviderId;
    if (!targetProviderId) {
      const activeRes = await dynamo.send(
        new GetItemCommand({
          TableName: TABLE_NAME,
          Key: marshall({ pk: `USER#${ownerId}`, sk: ACTIVE_KEY_SK }),
        }),
      );
      if (activeRes.Item) {
        const active = unmarshall(activeRes.Item) as { providerId?: string; enabled?: boolean };
        if (active.enabled === false || active.providerId === 'none') return null;
        targetProviderId = active.providerId;
      }
    }

    if (!targetProviderId || targetProviderId === 'bedrock') {
      return defaultBedrock();
    }

    if (targetProviderId !== 'openai-compatible' && targetProviderId !== 'anthropic') {
      return defaultBedrock();
    }

    const keyRes = await dynamo.send(
      new GetItemCommand({
        TableName: TABLE_NAME,
        Key: marshall({ pk: `USER#${ownerId}`, sk: buildAIKeySk(targetProviderId) }),
      }),
    );

    if (!keyRes.Item) {
      return defaultBedrock();
    }

    const item = unmarshall(keyRes.Item) as {
      providerId: AIProviderId;
      encryptedApiKey?: string;
      baseUrl?: string;
      model?: string;
      enabled?: boolean;
    };

    if (item.enabled === false) return null;

    const apiKey = item.encryptedApiKey ? await decryptApiKey(item.encryptedApiKey) : undefined;
    if (targetProviderId === 'anthropic' && !apiKey) {
      return defaultBedrock();
    }
    if (targetProviderId === 'openai-compatible' && !item.baseUrl) {
      return defaultBedrock();
    }

    return {
      providerId: targetProviderId,
      enabled: true,
      apiKey,
      apiKeyRef: buildAIKeyRef(targetProviderId),
      baseUrl: item.baseUrl,
      model: item.model,
      region: REGION,
    };
  } catch (err) {
    console.warn('[aiKeyLoader] Fallback Bedrock/déterministe:', err instanceof Error ? err.message : 'unknown');
    return defaultBedrock();
  }
}
