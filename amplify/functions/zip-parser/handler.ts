import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { DynamoDBClient, QueryCommand, UpdateItemCommand } from '@aws-sdk/client-dynamodb';
import { LambdaClient, InvokeCommand } from '@aws-sdk/client-lambda';
import { marshall } from '@aws-sdk/util-dynamodb';
import { Readable } from 'stream';
import * as zlib from 'zlib';
import type { S3Event } from 'aws-lambda';

const s3 = new S3Client({ region: process.env.AWS_REGION ?? 'eu-central-1' });
const dynamo = new DynamoDBClient({ region: process.env.AWS_REGION ?? 'eu-central-1' });
const lambda = new LambdaClient({ region: process.env.AWS_REGION ?? 'eu-central-1' });

const TABLE_NAME = process.env.TABLE_NAME ?? 'SiraMain';
const EXTRACTION_ENGINE_FN = process.env.EXTRACTION_ENGINE_FN ?? 'extraction-engine';

// ── Stream helpers ────────────────────────────────────────────────

async function streamToBuffer(stream: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as ArrayBuffer));
  }
  return Buffer.concat(chunks);
}

// ── Minimal ZIP parser (no external deps) ────────────────────────

interface ZipEntry {
  name: string;
  data: Buffer;
}

/**
 * Reads a ZIP archive from a Buffer using the Local File Header
 * format (signature 0x04034b50).  Supports stored (method 0) and
 * deflated (method 8) entries.  Corrupt or unsupported entries are
 * silently skipped.
 */
function parseZip(buf: Buffer): ZipEntry[] {
  const entries: ZipEntry[] = [];
  let offset = 0;

  while (offset <= buf.length - 30) {
    if (buf.readUInt32LE(offset) !== 0x04034b50) {
      offset++;
      continue;
    }

    const compressionMethod = buf.readUInt16LE(offset + 8);
    const compressedSize    = buf.readUInt32LE(offset + 18);
    const fileNameLength    = buf.readUInt16LE(offset + 26);
    const extraFieldLength  = buf.readUInt16LE(offset + 28);
    const fileName          = buf.slice(offset + 30, offset + 30 + fileNameLength).toString('utf8');
    const dataOffset        = offset + 30 + fileNameLength + extraFieldLength;
    const compressedData    = buf.slice(dataOffset, dataOffset + compressedSize);

    try {
      let data: Buffer;
      if (compressionMethod === 0) {
        data = compressedData;
      } else if (compressionMethod === 8) {
        data = zlib.inflateRawSync(compressedData);
      } else {
        offset = dataOffset + compressedSize;
        continue;
      }
      entries.push({ name: fileName, data });
    } catch {
      // Skip corrupt or undecompressable entry
    }

    offset = dataOffset + compressedSize;
  }

  return entries;
}

// ── Schema-specific parsers ───────────────────────────────────────

interface ConversationMessage {
  role?: string;
  author?: { role?: string };
  content: string | Array<{ type: string; text?: string }>;
}

function extractTextFromMessage(msg: ConversationMessage): string {
  const content = msg.content;
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .filter((c) => c.type === 'text' && c.text)
      .map((c) => c.text!)
      .join('\n');
  }
  return '';
}

/** Parse ChatGPT conversations.json (tree-shaped mapping). */
function parseChatGPTExport(json: unknown): string {
  if (!Array.isArray(json)) return '';
  const texts: string[] = [];

  for (const conv of json as Array<{ mapping?: Record<string, { message?: ConversationMessage }> }>) {
    if (!conv.mapping) continue;
    for (const node of Object.values(conv.mapping)) {
      const msg = node.message;
      if (!msg?.content) continue;
      const text = extractTextFromMessage(msg);
      if (text.trim()) texts.push(text);
    }
  }

  return texts.join('\n\n');
}

/** Parse Claude conversations — each file is an array of conversations. */
function parseClaudeExport(json: unknown): string {
  const convs: Array<{ chat_messages?: Array<{ sender?: string; text?: string }> }> = Array.isArray(json)
    ? json
    : [json as { chat_messages?: Array<{ sender?: string; text?: string }> }];

  const texts: string[] = [];
  for (const conv of convs) {
    if (!conv.chat_messages) continue;
    for (const msg of conv.chat_messages) {
      if (msg.text?.trim()) texts.push(msg.text);
    }
  }
  return texts.join('\n\n');
}

/** Detect export schema from ZIP entries and return extracted text. */
function detectAndParse(entries: ZipEntry[]): { text: string; schema: 'chatgpt' | 'claude' | null } {
  // ChatGPT: a conversations.json at root level (or nested once)
  const chatGPTEntry = entries.find(
    (e) => e.name === 'conversations.json' || /^[^/]+\/conversations\.json$/.test(e.name),
  );
  if (chatGPTEntry) {
    try {
      const json = JSON.parse(chatGPTEntry.data.toString('utf8'));
      const text = parseChatGPTExport(json);
      if (text) return { text, schema: 'chatgpt' };
    } catch { /* fall through */ }
  }

  // Claude: one or more JSON files under a conversations/ directory
  const claudeEntries = entries.filter((e) => /^conversations\/[^/]+\.json$/.test(e.name));
  if (claudeEntries.length > 0) {
    const parts: string[] = [];
    for (const entry of claudeEntries) {
      try {
        const json = JSON.parse(entry.data.toString('utf8'));
        const text = parseClaudeExport(json);
        if (text) parts.push(text);
      } catch { /* skip */ }
    }
    if (parts.length > 0) return { text: parts.join('\n\n'), schema: 'claude' };
  }

  return { text: '', schema: null };
}

// ── DynamoDB helpers ──────────────────────────────────────────────

/**
 * Find the Proof record whose s3Key matches the uploaded object key.
 * Returns the Proof's `id` attribute, or null if not found.
 */
async function findProofByS3Key(s3Key: string, ownerId: string): Promise<string | null> {
  const result = await dynamo.send(
    new QueryCommand({
      TableName: TABLE_NAME,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      FilterExpression: 's3Key = :key',
      ExpressionAttributeValues: marshall({
        ':pk':     `USER#${ownerId}`,
        ':prefix': 'PROOF#',
        ':key':    s3Key,
      }),
    }),
  );
  const item = result.Items?.[0];
  return item ? (item.id?.S ?? null) : null;
}

async function updateProofStatus(
  ownerId: string,
  proofId: string,
  status: string,
  extractedText?: string,
): Promise<void> {
  const hasText = extractedText !== undefined;
  const updateExpr = hasText
    ? 'SET #status = :s, extractedText = :t, updatedAt = :ts'
    : 'SET #status = :s, updatedAt = :ts';

  const exprValues: Record<string, unknown> = {
    ':s':  status,
    ':ts': new Date().toISOString(),
  };
  if (hasText) exprValues[':t'] = extractedText!.slice(0, 50_000);

  await dynamo.send(
    new UpdateItemCommand({
      TableName: TABLE_NAME,
      Key: marshall({ pk: `USER#${ownerId}`, sk: `PROOF#${proofId}` }),
      UpdateExpression: updateExpr,
      ExpressionAttributeNames: { '#status': 'status' },
      ExpressionAttributeValues: marshall(exprValues),
    }),
  );
}

// ── Lambda handler ────────────────────────────────────────────────

export const handler = async (event: S3Event): Promise<void> => {
  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key    = decodeURIComponent(record.s3.object.key.replace(/\+/g, ' '));

    // S3 key format: exports/{identityId}/{timestamp}_{filename}.zip
    const pathParts = key.split('/');
    const ownerId   = pathParts[1] ?? 'unknown';

    console.log(`[zip-parser] Processing s3://${bucket}/${key} owner=${ownerId}`);

    try {
      // 1. Download the ZIP
      const s3Response = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      const zipBuffer  = await streamToBuffer(s3Response.Body as Readable);

      // 2. Parse entries
      const entries = parseZip(zipBuffer);
      if (entries.length === 0) {
        console.warn('[zip-parser] No parseable entries in ZIP:', key);
        const proofId = await findProofByS3Key(key, ownerId);
        if (proofId) await updateProofStatus(ownerId, proofId, 'extraction_failed');
        continue;
      }

      // 3. Detect schema and extract text
      const { text, schema } = detectAndParse(entries);

      if (!schema || !text) {
        console.warn('[zip-parser] Unrecognized export format:', key);
        const proofId = await findProofByS3Key(key, ownerId);
        if (proofId) await updateProofStatus(ownerId, proofId, 'extraction_failed');
        continue;
      }

      console.log(`[zip-parser] schema=${schema} textLength=${text.length}`);

      // 4. Find the Proof record
      const proofId = await findProofByS3Key(key, ownerId);
      if (!proofId) {
        console.warn('[zip-parser] No Proof record found for key:', key);
        continue;
      }

      // 5. Mark as extracting and store raw text (capped at 50 k chars)
      await updateProofStatus(ownerId, proofId, 'extracting', text);

      // 6. Invoke extraction engine asynchronously
      await lambda.send(
        new InvokeCommand({
          FunctionName:   EXTRACTION_ENGINE_FN,
          InvocationType: 'Event', // fire-and-forget
          Payload:        Buffer.from(
            JSON.stringify({
              proofId,
              text:      text.slice(0, 50_000),
              ownerId,
              tableName: TABLE_NAME,
            }),
          ),
        }),
      );

      // 7. Mark as extracted (the extraction engine writes VQ items asynchronously)
      await updateProofStatus(ownerId, proofId, 'extracted');

      console.log(`[zip-parser] Done proofId=${proofId}`);
    } catch (err) {
      console.error('[zip-parser] Error processing record:', err);
      // Best-effort status update
      try {
        const proofId = await findProofByS3Key(key, ownerId);
        if (proofId) await updateProofStatus(ownerId, proofId, 'extraction_failed');
      } catch { /* ignore secondary error */ }
    }
  }
};
