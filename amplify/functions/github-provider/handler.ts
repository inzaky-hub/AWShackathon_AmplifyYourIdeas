import { DynamoDBClient, PutItemCommand, DeleteItemCommand, BatchWriteItemCommand } from '@aws-sdk/client-dynamodb';
import { marshall } from '@aws-sdk/util-dynamodb';
import { KMSClient, EncryptCommand, DecryptCommand } from '@aws-sdk/client-kms';
import { randomUUID } from 'crypto';
import type { AppSyncResolverEvent } from 'aws-lambda';

const dynamo = new DynamoDBClient({ region: process.env.AWS_REGION ?? 'eu-central-1' });
const kmsClient = new KMSClient({ region: process.env.AWS_REGION ?? 'eu-central-1' });
const TABLE_NAME = process.env.TABLE_NAME ?? 'SiraMain';
const GITHUB_CLIENT_ID = process.env.GITHUB_CLIENT_ID ?? '';
const GITHUB_CLIENT_SECRET = process.env.GITHUB_CLIENT_SECRET ?? '';
const CMK_ARN = process.env.CMK_ARN ?? '';

// Encrypt a plaintext token with KMS — returns base64 ciphertext
async function encryptToken(plaintext: string): Promise<string> {
  const { CiphertextBlob } = await kmsClient.send(new EncryptCommand({
    KeyId: CMK_ARN,
    Plaintext: Buffer.from(plaintext),
  }));
  return Buffer.from(CiphertextBlob!).toString('base64');
}

// Decrypt a base64 ciphertext back to plaintext — keep result in memory only, never log
async function decryptToken(encryptedToken: string): Promise<string> {
  const { Plaintext } = await kmsClient.send(new DecryptCommand({
    CiphertextBlob: Buffer.from(encryptedToken, 'base64'),
  }));
  return Buffer.from(Plaintext!).toString('utf-8');
}

interface ConnectGitHubArgs {
  code: string;
  csrfState?: string;
}

interface DisconnectGitHubArgs {
  unused?: boolean;
}

// Exchange OAuth code for access token
async function exchangeCode(code: string): Promise<string> {
  const response = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: GITHUB_CLIENT_ID,
      client_secret: GITHUB_CLIENT_SECRET,
      code,
    }),
  });
  const data = await response.json() as { access_token?: string; error?: string };
  if (!data.access_token) throw new Error(data.error ?? 'GitHub OAuth exchange failed');
  return data.access_token;
}

// Fetch paginated GitHub API
async function fetchGitHub<T>(url: string, token: string): Promise<T> {
  const response = await fetch(url, {
    headers: {
      'Authorization': `token ${token}`,
      'Accept': 'application/vnd.github.v3+json',
    },
  });
  if (!response.ok) throw new Error(`GitHub API error: ${response.status} ${url}`);
  return response.json() as Promise<T>;
}

interface GitHubRepo {
  name: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  updated_at: string;
}

interface VQItem {
  entityType: string;
  value: string;
  confidence: number;
  sourceExcerpt: string;
}

async function fetchAndNormalize(token: string): Promise<VQItem[]> {
  const user = await fetchGitHub<{ login: string; name: string }>('https://api.github.com/user', token);

  // Fetch up to 100 public repos
  const repos = await fetchGitHub<GitHubRepo[]>(
    'https://api.github.com/user/repos?type=public&sort=updated&per_page=100',
    token,
  );

  const vqItems: VQItem[] = [];
  const seenLanguages = new Set<string>();

  for (const repo of repos.slice(0, 50)) {
    // Add repo as a Technology entity
    vqItems.push({
      entityType: 'Technology',
      value: repo.name,
      confidence: 0.85,
      sourceExcerpt: `GitHub repo: ${repo.name}${repo.description ? ` — ${repo.description}` : ''}`,
    });

    // Add primary language as a Technology entity (deduplicated)
    if (repo.language && !seenLanguages.has(repo.language.toLowerCase())) {
      seenLanguages.add(repo.language.toLowerCase());
      vqItems.push({
        entityType: 'Technology',
        value: repo.language,
        confidence: 0.90,
        sourceExcerpt: `Used in GitHub repo: ${repo.name}`,
      });
    }
  }

  console.log(`[github-provider] user=${user.login} repos=${repos.length} vqItems=${vqItems.length}`);
  return vqItems;
}

export const connectHandler = async (event: AppSyncResolverEvent<ConnectGitHubArgs, Record<string, unknown>>): Promise<boolean> => {
  const { code } = event.arguments;
  const ownerId = (event.identity as { sub?: string })?.sub;
  if (!ownerId) throw new Error('Unauthorized');

  // 1. Exchange code for token
  const accessToken = await exchangeCode(code);

  const now = new Date().toISOString();

  // 2. Encrypt token with KMS before persisting — plaintext never written to storage
  const encryptedToken = await encryptToken(accessToken);

  // 3. Store encrypted token in DynamoDB
  await dynamo.send(new PutItemCommand({
    TableName: TABLE_NAME,
    Item: marshall({
      pk: `USER#${ownerId}`,
      sk: 'PROVIDER#github#TOKEN',
      encryptedToken,
      providerId: 'github',
      createdAt: now,
      updatedAt: now,
    }),
  }));

  // 4. Fetch and normalize GitHub data — use in-memory plaintext only
  const vqItems = await fetchAndNormalize(accessToken);

  // 5. Create Proof record for the GitHub import
  const proofId = randomUUID();
  await dynamo.send(new PutItemCommand({
    TableName: TABLE_NAME,
    Item: marshall({
      pk: `USER#${ownerId}`,
      sk: `PROOF#${proofId}`,
      id: proofId,
      type: 'github',
      title: 'Import GitHub',
      status: 'extracted',
      ownerId,
      createdAt: now,
      updatedAt: now,
    }),
  }));

  // 6. Batch write VQ items (DynamoDB batch limit: 25 per request)
  if (vqItems.length > 0) {
    const chunks: VQItem[][] = [];
    for (let i = 0; i < vqItems.length; i += 25) chunks.push(vqItems.slice(i, i + 25));

    for (const chunk of chunks) {
      await dynamo.send(new BatchWriteItemCommand({
        RequestItems: {
          [TABLE_NAME]: chunk.map(item => ({
            PutRequest: {
              Item: marshall({
                pk: `USER#${ownerId}`,
                sk: `VQ#${randomUUID()}`,
                entityType: item.entityType,
                value: item.value,
                confidence: item.confidence,
                sourceProofId: proofId,
                sourceExcerpt: item.sourceExcerpt,
                status: 'pending',
                ownerId,
                createdAt: now,
              }),
            },
          })),
        },
      }));
    }
  }

  return true;
};

export const disconnectHandler = async (event: AppSyncResolverEvent<DisconnectGitHubArgs, Record<string, unknown>>): Promise<boolean> => {
  const ownerId = (event.identity as { sub?: string })?.sub;
  if (!ownerId) throw new Error('Unauthorized');

  await dynamo.send(new DeleteItemCommand({
    TableName: TABLE_NAME,
    Key: marshall({ pk: `USER#${ownerId}`, sk: 'PROVIDER#github#TOKEN' }),
  }));

  return true;
};

// Amplify Gen 2 single-handler pattern — route by AppSync field name
export const handler = async (
  event: AppSyncResolverEvent<ConnectGitHubArgs & DisconnectGitHubArgs, Record<string, unknown>>,
): Promise<boolean> => {
  const fieldName = event.info?.fieldName ?? '';
  if (fieldName === 'disconnectGitHub') {
    return disconnectHandler(event);
  }
  return connectHandler(event);
};
