import { DynamoDBClient, QueryCommand, PutItemCommand } from "@aws-sdk/client-dynamodb";
import { marshall, unmarshall } from "@aws-sdk/util-dynamodb";
import { nanoid } from "nanoid";
import TECH_DICT_RAW from "./keywords/technology.json";
import SKILL_DICT_RAW from "./keywords/skill.json";
import { extractJsonFromAIResponse, generateWithFallback } from "../../../src/lib/ai";
import { loadUserAIConfig } from "../_shared/aiKeyLoader";

const dynamo = new DynamoDBClient({ region: process.env.AWS_REGION ?? "eu-central-1" });
const TABLE_NAME = process.env.TABLE_NAME ?? "SiraMain";

type DiagnosticStatus = "proven" | "to_confirm" | "missing";

const TECH_DICT = TECH_DICT_RAW as Record<string, { canonical: string }>;
const SKILL_DICT = SKILL_DICT_RAW as Record<string, { canonical: string }>;

function extractKeywordsDeterministic(text: string): string[] {
  const tokens = text.normalize("NFC").split(/[\s,;:()\[\]{}<>"'\`\/\\]+/).filter(t => t.length > 1);
  const keywords: string[] = [];
  for (const token of tokens) {
    const key = token.toLowerCase();
    if (TECH_DICT[key]) keywords.push(TECH_DICT[key].canonical);
    if (SKILL_DICT[key]) keywords.push(SKILL_DICT[key].canonical);
  }
  // Bigrams
  for (let i = 0; i < tokens.length - 1; i++) {
    const bigram = `${tokens[i]} ${tokens[i + 1]}`.toLowerCase();
    if (TECH_DICT[bigram]) keywords.push(TECH_DICT[bigram].canonical);
    if (SKILL_DICT[bigram]) keywords.push(SKILL_DICT[bigram].canonical);
  }
  return [...new Set(keywords)];
}

async function extractKeywordsWithAI(offerText: string, ownerId?: string): Promise<string[]> {
  const deterministic = extractKeywordsDeterministic(offerText);
  const aiConfig = await loadUserAIConfig(ownerId);
  if (!aiConfig) return deterministic;

  const prompt = [
    "Extrais uniquement les compétences techniques, outils et savoir-faire clés de cette offre d'emploi.",
    "Réponds STRICTEMENT avec un tableau JSON de chaînes courtes (ex: [\"React\",\"SQL\"]), sans texte autour.",
    "",
    offerText.slice(0, 4000),
  ].join("\n");

  const result = await generateWithFallback(
    prompt,
    { maxTokens: 512, temperature: 0 },
    aiConfig,
    () => JSON.stringify(deterministic),
  );

  const parsed = extractJsonFromAIResponse<unknown>(result.text);
  if (!Array.isArray(parsed)) return deterministic;

  const aiKeywords = parsed
    .filter((item): item is string => typeof item === "string")
    .map(item => item.trim())
    .filter(item => item.length > 1 && item.length <= 48);

  return [...new Set([...deterministic, ...aiKeywords])];
}

interface DiagnosticEvent {
  offerText?: string;
  ownerId?: string;
  arguments?: { offerText?: string };
  identity?: { sub?: string };
}

export const handler = async (event: DiagnosticEvent) => {
  const offerText = event.arguments?.offerText ?? event.offerText ?? "";
  const ownerId = event.identity?.sub ?? event.ownerId ?? "";

  if (!offerText || offerText.length < 1 || offerText.length > 5000) {
    return { error: "Job offer text must be between 1 and 5000 characters." };
  }

  // Extract keywords via pluggable AI provider with deterministic dictionary fallback
  const keywords = await extractKeywordsWithAI(offerText, ownerId);
  if (keywords.length === 0) {
    return { keywords: [], id: nanoid(), offerText, ownerId, createdAt: new Date().toISOString() };
  }

  // Query user's Knowledge Graph nodes
  const nodesResult = await dynamo.send(new QueryCommand({
    TableName: TABLE_NAME,
    KeyConditionExpression: "pk = :pk AND begins_with(sk, :prefix)",
    ExpressionAttributeValues: marshall({ ":pk": `USER#${ownerId}`, ":prefix": "NODE#" }),
  }));

  const userNodes = (nodesResult.Items ?? []).map(item => unmarshall(item));

  // Query proof edges
  const proofResult = await dynamo.send(new QueryCommand({
    TableName: TABLE_NAME,
    KeyConditionExpression: "pk = :pk AND begins_with(sk, :prefix)",
    ExpressionAttributeValues: marshall({ ":pk": `USER#${ownerId}`, ":prefix": "EDGE#proves#" }),
  }));

  const proofEdges = (proofResult.Items ?? []).map(item => unmarshall(item));
  const nodesWithProofs = new Set(proofEdges.map(e => e.targetNodeId as string));

  // Classify each keyword
  const results = keywords.map(keyword => {
    const matchingNode = userNodes.find(n =>
      (n.label as string).toLowerCase() === keyword.toLowerCase()
    );

    let status: DiagnosticStatus;
    const supportingProofTitles: string[] = [];

    if (!matchingNode) {
      status = "missing";
    } else if (nodesWithProofs.has(matchingNode.id as string)) {
      status = "proven";
      supportingProofTitles.push("Preuve disponible");
    } else {
      status = "to_confirm";
    }

    return { keyword, status, supportingProofTitles };
  });

  // Save result
  const id = nanoid();
  const now = new Date().toISOString();
  await dynamo.send(new PutItemCommand({
    TableName: TABLE_NAME,
    Item: marshall({
      pk: `USER#${ownerId}`,
      sk: `DIAGNOSTIC#${id}`,
      id,
      ownerId,
      offerText: offerText.slice(0, 500),
      keywords: results,
      createdAt: now,
    }),
  }));

  return { id, ownerId, offerText, keywords: results, createdAt: now };
};
