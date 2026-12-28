import { TextractClient, StartDocumentTextDetectionCommand, GetDocumentTextDetectionCommand } from "@aws-sdk/client-textract";
import { DynamoDBClient, UpdateItemCommand, GetItemCommand } from "@aws-sdk/client-dynamodb";
import { marshall, unmarshall } from "@aws-sdk/util-dynamodb";
import { LambdaClient, InvokeCommand } from "@aws-sdk/client-lambda";
import type { S3Event } from "aws-lambda";

const textract = new TextractClient({ region: process.env.AWS_REGION ?? "eu-central-1" });
const dynamo = new DynamoDBClient({ region: process.env.AWS_REGION ?? "eu-central-1" });
const lambda = new LambdaClient({ region: process.env.AWS_REGION ?? "eu-central-1" });

const TABLE_NAME = process.env.TABLE_NAME ?? "SiraMain";
const OCR_QUOTA = 100;

function extractOwnerFromKey(key: string): string {
  // key format: proofs/{userId}/{filename}
  return key.split("/")[1] ?? "unknown";
}

function extractProofIdFromKey(key: string): string {
  const filename = key.split("/").pop() ?? "";
  return filename.split(".")[0];
}

async function getOcrUsage(ownerId: string): Promise<number> {
  const result = await dynamo.send(new GetItemCommand({
    TableName: TABLE_NAME,
    Key: marshall({ pk: `USER#${ownerId}`, sk: "PROFILE" }),
  }));
  if (!result.Item) return 0;
  const item = unmarshall(result.Item);
  const now = new Date();
  const resetDate = item.ocrResetDate ? new Date(item.ocrResetDate) : null;
  if (!resetDate || now.getMonth() !== resetDate.getMonth() || now.getFullYear() !== resetDate.getFullYear()) {
    return 0; // New month, reset
  }
  return item.ocrPagesUsed ?? 0;
}

async function incrementOcrUsage(ownerId: string, pages: number): Promise<void> {
  const now = new Date().toISOString();
  await dynamo.send(new UpdateItemCommand({
    TableName: TABLE_NAME,
    Key: marshall({ pk: `USER#${ownerId}`, sk: "PROFILE" }),
    UpdateExpression: "SET ocrPagesUsed = if_not_exists(ocrPagesUsed, :zero) + :inc, ocrResetDate = if_not_exists(ocrResetDate, :now)",
    ExpressionAttributeValues: marshall({ ":inc": pages, ":zero": 0, ":now": now }),
  }));
}

async function updateProofStatus(ownerId: string, proofId: string, status: string, text?: string): Promise<void> {
  const expr = text
    ? "SET #status = :status, extractedText = :text, updatedAt = :now"
    : "SET #status = :status, updatedAt = :now";
  const vals: Record<string, unknown> = { ":status": status, ":now": new Date().toISOString() };
  if (text) vals[":text"] = text;

  await dynamo.send(new UpdateItemCommand({
    TableName: TABLE_NAME,
    Key: marshall({ pk: `USER#${ownerId}`, sk: `PROOF#${proofId}` }),
    UpdateExpression: expr,
    ExpressionAttributeNames: { "#status": "status" },
    ExpressionAttributeValues: marshall(vals),
  }));
}

async function pollTextract(jobId: string): Promise<string> {
  const MAX_POLLS = 20;
  for (let i = 0; i < MAX_POLLS; i++) {
    await new Promise(r => setTimeout(r, 3000));
    const result = await textract.send(new GetDocumentTextDetectionCommand({ JobId: jobId }));
    if (result.JobStatus === "SUCCEEDED") {
      const lines = (result.Blocks ?? [])
        .filter((b): b is NonNullable<typeof b> & { BlockType: string; Text: string } => b.BlockType === "LINE" && !!b.Text)
        .map(b => b.Text)
        .join("\n");
      return lines;
    }
    if (result.JobStatus === "FAILED") throw new Error("Textract job failed");
  }
  throw new Error("Textract timeout");
}

export const handler = async (event: S3Event) => {
  for (const record of event.Records) {
    const bucket = record.s3.bucket.name;
    const key = decodeURIComponent(record.s3.object.key.replace(/\+/g, " "));

    if (!key.startsWith("proofs/")) continue;

    const ownerId = extractOwnerFromKey(key);
    const proofId = extractProofIdFromKey(key);

    // Check quota
    const usage = await getOcrUsage(ownerId);
    if (usage >= OCR_QUOTA) {
      await updateProofStatus(ownerId, proofId, "ocr_failed");
      console.warn(`OCR quota exceeded for user ${ownerId}`);
      continue;
    }

    // Start Textract
    await updateProofStatus(ownerId, proofId, "extracting");
    try {
      const startResult = await textract.send(new StartDocumentTextDetectionCommand({
        DocumentLocation: { S3Object: { Bucket: bucket, Name: key } },
      }));
      const jobId = startResult.JobId!;
      const extractedText = await pollTextract(jobId);

      if (!extractedText || extractedText.trim().length === 0) {
        await updateProofStatus(ownerId, proofId, "ocr_empty");
        continue;
      }

      // Count pages (approximate: 1 page per 3000 chars)
      const pages = Math.max(1, Math.ceil(extractedText.length / 3000));
      await updateProofStatus(ownerId, proofId, "extracted", extractedText);
      await incrementOcrUsage(ownerId, pages);

      // Trigger extraction engine
      await lambda.send(new InvokeCommand({
        FunctionName: process.env.EXTRACTION_ENGINE_FUNCTION ?? "extraction-engine",
        InvocationType: "Event",
        Payload: Buffer.from(JSON.stringify({ proofId, text: extractedText, ownerId })),
      }));
    } catch (err) {
      console.error("OCR processing failed:", err);
      await updateProofStatus(ownerId, proofId, "ocr_failed");
    }
  }
};