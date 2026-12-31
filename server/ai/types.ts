import type { AIProviderId } from '../../core/ai'

export type { AIProviderConfig, AIProviderId } from '../../core/ai'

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

export interface AIGenerateResult {
  text: string
  provider: AIProviderId
  usedFallback: boolean
}

export const DEFAULT_OPENAI_COMPATIBLE_MODEL = 'gpt-4o-mini'
export const DEFAULT_TIMEOUT_MS = 15_000
