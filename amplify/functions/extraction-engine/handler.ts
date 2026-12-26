import { DynamoDBClient, BatchWriteItemCommand } from "@aws-sdk/client-dynamodb";
import { marshall } from "@aws-sdk/util-dynamodb";
import { nanoid } from "nanoid";

const dynamo = new DynamoDBClient({ region: process.env.AWS_REGION ?? "eu-central-1" });

// Dictionary loading (same logic as browser mirror but sync for Lambda)
const TECH_DICT: Record<string, { canonical: string }> = require("../../../src/lib/keywords/technology.json");
const SKILL_DICT: Record<string, { canonical: string }> = require("../../../src/lib/keywords/skill.json");

const DATE_REGEX = /\b(jan(?:v(?:ier)?)?|f[eé]v(?:rier)?|mars?|avr(?:il)?|mai|juin|juil(?:let)?|ao[uû]t|sep(?:t(?:embre)?)?|oct(?:obre)?|nov(?:embre)?|d[eé]c(?:embre)?|january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}|\b\d{4}-\d{2}-\d{2}\b/gi;
const AMOUNT_REGEX = /\b\d[\d\s,]*(?:[€$£]|USD|EUR|GBP|XOF|k\b|M\b|%)\b/gi;

interface ExtractionEvent {
  proofId: string;
  text: string;
  ownerId: string;
  tableName?: string;
}

export const handler = async (event: ExtractionEvent) => {
  const { proofId, text, ownerId, tableName = process.env.TABLE_NAME ?? "SiraMain" } = event;
  if (!text || text.length === 0) return { itemsCreated: 0, proofId };

  const normalized = text.normalize("NFC").replace(/\r\n/g, "\n");
  const tokens = normalized.split(/[\s,;:()\[\]{}<>"'\`\/\\]+/).filter(t => t.length > 1);

  const entities: { type: string; value: string; confidence: number; excerpt: string }[] = [];

  for (const token of tokens) {
    const key = token.toLowerCase();
    if (TECH_DICT[key]) entities.push({ type: "Technology", value: TECH_DICT[key].canonical, confidence: 0.95, excerpt: token });
    if (SKILL_DICT[key]) entities.push({ type: "Skill", value: SKILL_DICT[key].canonical, confidence: 0.90, excerpt: token });
  }

  let m;
  DATE_REGEX.lastIndex = 0;
  while ((m = DATE_REGEX.exec(normalized)) !== null) {
    entities.push({ type: "Date_Range", value: m[0].trim(), confidence: 0.80, excerpt: normalized.slice(Math.max(0, m.index - 30), m.index + 80) });
  }
  AMOUNT_REGEX.lastIndex = 0;
  while ((m = AMOUNT_REGEX.exec(normalized)) !== null) {
    entities.push({ type: "Amount", value: m[0].trim(), confidence: 0.80, excerpt: normalized.slice(Math.max(0, m.index - 30), m.index + 60) });
  }

  // Dedup
  const seen = new Map<string, { type: string; value: string; confidence: number; excerpt: string }>();
  for (const e of entities) {
    const k = `${e.type}:${e.value.toLowerCase()}`;
    if (!seen.has(k) || seen.get(k)!.confidence < e.confidence) seen.set(k, e);
  }

  const items = Array.from(seen.values());
  if (items.length === 0) return { itemsCreated: 0, proofId };

  // Batch write to DynamoDB in chunks of 25
  const now = new Date().toISOString();
  const chunks: typeof items[] = [];
  for (let i = 0; i < items.length; i += 25) chunks.push(items.slice(i, i + 25));

  for (const chunk of chunks) {
    await dynamo.send(new BatchWriteItemCommand({
      RequestItems: {
        [tableName]: chunk.map(item => ({
          PutRequest: {
            Item: marshall({
              pk: `USER#${ownerId}`,
              sk: `VQ#${nanoid()}`,
              entityType: item.type,
              value: item.value,
              confidence: item.confidence,
              sourceProofId: proofId,
              sourceExcerpt: item.excerpt,
              status: "pending",
              ownerId,
              createdAt: now,
            }),
          },
        })),
      },
    }));
  }

  return { itemsCreated: items.length, proofId };
};