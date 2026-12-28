export type AIProviderId = 'bedrock' | 'openai-compatible' | 'anthropic' | 'none'

export interface AIGenerateOptions {
  /** Modèle cible (prioritaire sur le modèle par défaut de l'adaptateur). */
  model?: string
  /** Instruction système optionnelle. */
  systemPrompt?: string
  /** Nombre maximal de jetons générés. */
  maxTokens?: number
  /** Température de génération (0 = déterministe). */
  temperature?: number
  /** Délai maximal en millisecondes. */
  timeoutMs?: number
}

export interface AIProviderAdapter {
  readonly id: Exclude<AIProviderId, 'none'>
  generate(prompt: string, options?: AIGenerateOptions): Promise<string>
}

export interface AIProviderConfig {
  providerId: AIProviderId
  enabled: boolean
  model?: string
  baseUrl?: string
  /** Clé API en mémoire uniquement (jamais persistée en clair côté client ou dans le repo). */
  apiKey?: string
  /** Référence opaque vers la clé chiffrée KMS dans DynamoDB (ex. "kms:ai:anthropic"). */
  apiKeyRef?: string
  /** Région AWS pour Bedrock (ex. "eu-central-1"). */
  region?: string
}

export interface AIGenerateResult {
  text: string
  provider: AIProviderId
  usedFallback: boolean
}

export interface OpenAICompatiblePreset {
  id: 'openai' | 'groq' | 'google' | 'openrouter' | 'ollama' | 'lmstudio'
  label: string
  baseUrl: string
  defaultModel: string
  requiresApiKey: boolean
}

/**
 * Préréglages d'URL pour tout endpoint compatible OpenAI (/chat/completions).
 * Aucune clé API n'est stockée ici.
 */
export const OPENAI_COMPATIBLE_PRESETS: readonly OpenAICompatiblePreset[] = [
  { id: 'openai', label: 'OpenAI', baseUrl: 'https://api.openai.com/v1', defaultModel: 'gpt-4o-mini', requiresApiKey: true },
  { id: 'groq', label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', defaultModel: 'llama-3.3-70b-versatile', requiresApiKey: true },
  { id: 'google', label: 'Google AI Studio', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', defaultModel: 'gemini-2.0-flash', requiresApiKey: true },
  { id: 'openrouter', label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api/v1', defaultModel: 'meta-llama/llama-3.3-70b-instruct', requiresApiKey: true },
  { id: 'ollama', label: 'Ollama (local)', baseUrl: 'http://localhost:11434/v1', defaultModel: 'llama3.2', requiresApiKey: false },
  { id: 'lmstudio', label: 'LM Studio (local)', baseUrl: 'http://localhost:1234/v1', defaultModel: 'local-model', requiresApiKey: false },
] as const

export const DEFAULT_BEDROCK_MODEL = 'anthropic.claude-3-5-sonnet-20240620-v2:0'
export const DEFAULT_ANTHROPIC_MODEL = 'claude-3-5-sonnet-20241022'
export const DEFAULT_OPENAI_COMPATIBLE_MODEL = 'gpt-4o-mini'
export const DEFAULT_TIMEOUT_MS = 15_000
