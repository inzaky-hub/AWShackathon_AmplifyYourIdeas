import { DynamoDBClient, BatchWriteItemCommand } from "@aws-sdk/client-dynamodb";
import { marshall } from "@aws-sdk/util-dynamodb";
import { nanoid } from "nanoid";
import TECH_DICT_RAW from "./keywords/technology.json";
import SKILL_DICT_RAW from "./keywords/skill.json";
import { extractJsonFromAIResponse, generateWithFallback } from "../../../src/lib/ai";
import { loadUserAIConfig } from "../_shared/aiKeyLoader";

const TECH_DICT = TECH_DICT_RAW as Record<string, { canonical: string }>;
const SKILL_DICT = SKILL_DICT_RAW as Record<string, { canonical: string }>;

const dynamo = new DynamoDBClient({ region: process.env.AWS_REGION ?? "eu-central-1" });

const DATE_REGEX = /\b(jan(?:v(?:ier)?)?|f[eé]v(?:rier)?|mars?|avr(?:il)?|mai|juin|juil(?:let)?|ao[uû]t|sep(?:t(?:embre)?)?|oct(?:obre)?|nov(?:embre)?|d[eé]c(?:embre)?|january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}|\b\d{4}-\d{2}-\d{2}\b/gi;
const AMOUNT_REGEX = /\b\d[\d\s,]*(?:[€$£]|USD|EUR|GBP|XOF|k\b|M\b|%)\b/gi;

interface ExtractionEvent {
  proofId: string;
  text: string;
  ownerId: string;
  tableName?: string;
}

interface ExtractedEntity {
  type: string;
  value: string;
  confidence: number;
  excerpt: string;
}

async function extractAIEntities(text: string, ownerId: string): Promise<ExtractedEntity[]> {
  const aiConfig = await loadUserAIConfig(ownerId);
  if (!aiConfig) return [];

  const prompt = [
    "Extrais les entités de carrière (Technology, Skill, Client) présentes dans ce texte.",
    "Réponds STRICTEMENT en JSON : tableau d'objets {\"type\":\"Technology|Skill|Client\",\"value\":\"...\",\"excerpt\":\"...\"}.",
    "",
    text.slice(0, 6000),
  ].join("\n");

  const result = await generateWithFallback(
    prompt,
    { maxTokens: 768, temperature: 0 },
    aiConfig,
    () => "[]",
  );

  if (result.usedFallback) return [];
  const parsed = extractJsonFromAIResponse<unknown>(result.text);
  if (!Array.isArray(parsed)) return [];

  return parsed
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === "object"))
    .map(entry => ({
      type: typeof entry.type === "string" && ["Technology", "Skill", "Client"].includes(entry.type) ? entry.type : "Skill",
      value: typeof entry.value === "string" ? entry.value.trim() : "",
      confidence: 0.75,
      excerpt: typeof entry.excerpt === "string" ? entry.excerpt.slice(0, 120) : "",
    }))
    .filter(entry => entry.value.length > 1 && entry.value.length <= 80);
}

export const handler = async (event: ExtractionEvent) => {
  const { proofId, text, ownerId, tableName = process.env.TABLE_NAME ?? "SiraMain" } = event;
  if (!text || text.length === 0) return { itemsCreated: 0, proofId };

  const normalized = text.normalize("NFC").replace(/\r\n/g, "\n");
  const tokens = normalized.split(/[\s,;:()\[\]{}<>"'\`\/\\]+/).filter(t => t.length > 1);

  const entities: ExtractedEntity[] = [];

  for (const token of tokens) {
    const key = token.toLowerCase();
    if (TECH_DICT[key]) entities.push({ type: "Technology", value: TECH_DICT[key].canonical, confidence: 0.95, excerpt: token });
    if (SKILL_DICT[key]) entities.push({ type: "Skill", value: SKILL_DICT[key].canonical, confidence: 0.90, excerpt: token });
  }

  for (let i = 0; i < tokens.length - 1; i++) {
    const bigram = `${tokens[i]} ${tokens[i + 1]}`.toLowerCase();
    if (TECH_DICT[bigram]) entities.push({ type: "Technology", value: TECH_DICT[bigram].canonical, confidence: 0.95, excerpt: bigram });
    if (SKILL_DICT[bigram]) entities.push({ type: "Skill", value: SKILL_DICT[bigram].canonical, confidence: 0.90, excerpt: bigram });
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

  // Enrichissement optionnel via le provider IA configuré (fallback silencieux vers l'extraction déterministe).
  const aiEntities = await extractAIEntities(normalized, ownerId);
  entities.push(...aiEntities);

  const seen = new Map<string, ExtractedEntity>();
  for (const e of entities) {
    const k = `${e.type}:${e.value.toLowerCase()}`;
    if (!seen.has(k) || seen.get(k)!.confidence < e.confidence) seen.set(k, e);
  }

  const items = Array.from(seen.values());
  if (items.length === 0) return { itemsCreated: 0, proofId };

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
