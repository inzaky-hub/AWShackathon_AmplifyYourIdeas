import type { EntityType, ValidationQueueItem } from '../types/domain'

// Lazy-loaded dictionaries (cached after first load)
let TECH_DICT: Record<string, { canonical: string; category: string }> | null = null
let SKILL_DICT: Record<string, { canonical: string }> | null = null

async function getTechDict() {
  if (!TECH_DICT) {
    const mod = await import('./keywords/technology.json')
    TECH_DICT = mod.default as Record<string, { canonical: string; category: string }>
  }
  return TECH_DICT
}

async function getSkillDict() {
  if (!SKILL_DICT) {
    const mod = await import('./keywords/skill.json')
    SKILL_DICT = mod.default as Record<string, { canonical: string }>
  }
  return SKILL_DICT
}

export interface ExtractedEntity {
  type: EntityType
  value: string
  confidence: number
  startOffset: number
  sourceExcerpt: string
}

// Date range regex: "Jan 2024", "janvier 2024", "2024-01-15", "2024"
const DATE_REGEX = /\b(jan(?:v(?:ier)?)?|f[eé]v(?:rier)?|mars?|avr(?:il)?|mai|juin|juil(?:let)?|ao[uû]t|sep(?:t(?:embre)?)?|oct(?:obre)?|nov(?:embre)?|d[eé]c(?:embre)?|january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{4}|\b\d{4}-\d{2}-\d{2}\b|\b\d{4}\b(?!\s*[-\/]\s*\d)(?=\s*[-–]\s*(?:\d{4}|present|aujourd|actuel|now|current))/gi

// Amount regex: numbers with currency or unit
const AMOUNT_REGEX = /\b\d[\d\s,]*(?:[€$£]|USD|EUR|GBP|XOF|k\b|M\b|%|K\b)\b|\b(?:[€$£])\s*\d[\d\s,]*/gi

function getExcerpt(text: string, offset: number): string {
  const start = Math.max(0, offset - 50)
  const end = Math.min(text.length, offset + 150)
  return text.slice(start, end).trim()
}

/**
 * Extract entities from text using deterministic rules (no LLM).
 * Implements the 9-step algorithm from design.md.
 */
export async function extractEntities(text: string, proofId: string): Promise<Omit<ValidationQueueItem, 'id' | 'ownerId' | 'status' | 'createdAt'>[]> {
  if (!text || text.length === 0) return []

  // Step 1 — Normalize
  const normalized = text.normalize('NFC').replace(/\r\n/g, '\n')

  // Step 2 — Tokenize
  const tokens = normalized.split(/[\s,;:()\[\]{}<>"'`\/\\]+/).filter(t => t.length > 1)

  const entities: ExtractedEntity[] = []
  const techDict = await getTechDict()
  const skillDict = await getSkillDict()

  // Step 3 — Technology extraction
  for (const token of tokens) {
    const key = token.toLowerCase()
    if (techDict[key]) {
      const offset = normalized.indexOf(token)
      entities.push({
        type: 'Technology',
        value: techDict[key].canonical,
        confidence: 0.95,
        startOffset: offset,
        sourceExcerpt: getExcerpt(normalized, offset),
      })
    }
  }

  // Also check bigrams (2-word phrases) for multi-word technologies
  for (let i = 0; i < tokens.length - 1; i++) {
    const bigram = `${tokens[i]} ${tokens[i+1]}`.toLowerCase()
    if (techDict[bigram]) {
      const offset = normalized.indexOf(tokens[i])
      entities.push({
        type: 'Technology',
        value: techDict[bigram].canonical,
        confidence: 0.95,
        startOffset: offset,
        sourceExcerpt: getExcerpt(normalized, offset),
      })
    }
  }

  // Step 4 — Skill extraction
  for (const token of tokens) {
    const key = token.toLowerCase()
    if (skillDict[key]) {
      const offset = normalized.indexOf(token)
      entities.push({
        type: 'Skill',
        value: skillDict[key].canonical,
        confidence: 0.90,
        startOffset: offset,
        sourceExcerpt: getExcerpt(normalized, offset),
      })
    }
  }

  // Also check bigrams for multi-word skills
  for (let i = 0; i < tokens.length - 1; i++) {
    const bigram = `${tokens[i]} ${tokens[i+1]}`.toLowerCase()
    if (skillDict[bigram]) {
      const offset = normalized.indexOf(tokens[i])
      entities.push({
        type: 'Skill',
        value: skillDict[bigram].canonical,
        confidence: 0.90,
        startOffset: offset,
        sourceExcerpt: getExcerpt(normalized, offset),
      })
    }
  }

  // Step 5 — Date range extraction
  let match
  DATE_REGEX.lastIndex = 0
  while ((match = DATE_REGEX.exec(normalized)) !== null) {
    entities.push({
      type: 'Date_Range',
      value: match[0].trim(),
      confidence: 0.80,
      startOffset: match.index,
      sourceExcerpt: getExcerpt(normalized, match.index),
    })
  }

  // Step 6 — Amount extraction
  AMOUNT_REGEX.lastIndex = 0
  while ((match = AMOUNT_REGEX.exec(normalized)) !== null) {
    entities.push({
      type: 'Amount',
      value: match[0].trim(),
      confidence: 0.80,
      startOffset: match.index,
      sourceExcerpt: getExcerpt(normalized, match.index),
    })
  }

  // Step 7 — Client heuristic (title-case sequences not in dicts)
  const titleCasePattern = /\b([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,}){0,3})\b/g
  const stopWords = new Set(['Dans', 'Pour', 'Avec', 'Lors', 'Chez', 'Cette', 'Notre', 'Votre', 'Leur', 'Mon', 'Avec', 'The', 'This', 'That', 'From', 'With', 'Your', 'Our'])

  while ((match = titleCasePattern.exec(normalized)) !== null) {
    const phrase = match[1]
    const words = phrase.split(' ')
    if (words.some(w => stopWords.has(w))) continue
    if (techDict[phrase.toLowerCase()] || skillDict[phrase.toLowerCase()]) continue
    if (phrase.length < 4) continue
    entities.push({
      type: 'Client',
      value: phrase,
      confidence: 0.60,
      startOffset: match.index,
      sourceExcerpt: getExcerpt(normalized, match.index),
    })
  }

  // Step 8 — Deduplication by (type, lowercase value), keep highest confidence
  const seen = new Map<string, ExtractedEntity>()
  for (const entity of entities) {
    const key = `${entity.type}:${entity.value.toLowerCase()}`
    const existing = seen.get(key)
    if (!existing || entity.confidence > existing.confidence) {
      seen.set(key, entity)
    }
  }

  // Step 9 — Annotate and return as ValidationQueueItem shape
  return Array.from(seen.values()).map(entity => ({
    entityType: entity.type,
    value: entity.value,
    confidence: entity.confidence,
    sourceProofId: proofId,
    sourceExcerpt: entity.sourceExcerpt,
  }))
}