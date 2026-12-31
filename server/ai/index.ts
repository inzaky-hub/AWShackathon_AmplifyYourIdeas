import { createAnthropicAdapter } from './adapters/anthropic'
import { createBedrockAdapter } from './adapters/bedrock'
import { createOpenAICompatibleAdapter } from './adapters/openaiCompatible'
import type { AIProviderConfig } from '../../core/ai'
import type { AIGenerateOptions, AIGenerateResult, AIProviderAdapter } from './types'

export * from './types'
export { createBedrockAdapter } from './adapters/bedrock'
export { createOpenAICompatibleAdapter } from './adapters/openaiCompatible'
export { createAnthropicAdapter } from './adapters/anthropic'

/**
 * Construit un adaptateur AI à partir d'une configuration utilisateur.
 * Retourne null si aucun provider actif ou si la configuration requise est absente.
 */
export function createAIProvider(config: AIProviderConfig | null | undefined): AIProviderAdapter | null {
  if (!config || !config.enabled || config.providerId === 'none') return null

  if (config.providerId === 'bedrock') {
    return createBedrockAdapter({ region: config.region, defaultModel: config.model })
  }

  if (config.providerId === 'openai-compatible') {
    if (!config.baseUrl?.trim()) return null
    return createOpenAICompatibleAdapter({
      baseUrl: config.baseUrl,
      apiKey: config.apiKey,
      defaultModel: config.model,
    })
  }

  if (config.providerId === 'anthropic') {
    if (!config.apiKey?.trim()) return null
    return createAnthropicAdapter({
      apiKey: config.apiKey,
      defaultModel: config.model,
    })
  }

  return null
}

/**
 * Appelle le provider configuré avec fallback déterministe garanti si :
 * - aucun provider n'est configuré/activé
 * - l'adaptateur échoue (timeout, quota, erreur réseau, modèle indisponible)
 */
export async function generateWithFallback(
  prompt: string,
  options: AIGenerateOptions,
  config: AIProviderConfig | null | undefined,
  fallback: () => string | Promise<string>,
): Promise<AIGenerateResult> {
  const adapter = createAIProvider(config)
  if (!adapter) {
    return { text: await fallback(), provider: 'none', usedFallback: true }
  }

  try {
    const text = await adapter.generate(prompt, options)
    return { text, provider: adapter.id, usedFallback: false }
  } catch (err) {
    console.warn(`[ai] Provider "${adapter.id}" indisponible, utilisation du fallback déterministe:`, err instanceof Error ? err.message : 'unknown')
    return { text: await fallback(), provider: adapter.id, usedFallback: true }
  }
}

/**
 * Extrait un objet ou tableau JSON depuis une réponse LLM (supporte les blocs ```json).
 */
export function extractJsonFromAIResponse<T>(raw: string): T | null {
  const trimmed = raw.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenced ? fenced[1].trim() : trimmed
  try {
    return JSON.parse(candidate) as T
  } catch {
    const objStart = candidate.indexOf('{')
    const arrStart = candidate.indexOf('[')
    const start = objStart >= 0 && (arrStart < 0 || objStart < arrStart) ? objStart : arrStart
    if (start < 0) return null
    const endChar = candidate[start] === '{' ? '}' : ']'
    const end = candidate.lastIndexOf(endChar)
    if (end <= start) return null
    try {
      return JSON.parse(candidate.slice(start, end + 1)) as T
    } catch {
      return null
    }
  }
}
