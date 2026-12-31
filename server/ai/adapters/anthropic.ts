import { DEFAULT_ANTHROPIC_MODEL } from '../../../core/ai'
import { DEFAULT_TIMEOUT_MS, type AIGenerateOptions, type AIProviderAdapter } from '../types'

export interface AnthropicAdapterConfig {
  apiKey: string
  defaultModel?: string
}

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages'
const ANTHROPIC_VERSION = '2023-06-01'

/**
 * Adaptateur Anthropic Messages API via clé API utilisateur (jamais de login OAuth Claude).
 */
export function createAnthropicAdapter(config: AnthropicAdapterConfig): AIProviderAdapter {
  const apiKey = config.apiKey.trim()
  if (!apiKey) {
    throw new Error('Clé API Anthropic requise.')
  }
  const defaultModel = config.defaultModel || DEFAULT_ANTHROPIC_MODEL

  return {
    id: 'anthropic',
    async generate(prompt: string, options: AIGenerateOptions = {}): Promise<string> {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS)

      try {
        const res = await fetch(ANTHROPIC_API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': ANTHROPIC_VERSION,
          },
          body: JSON.stringify({
            model: options.model || defaultModel,
            max_tokens: options.maxTokens ?? 1024,
            temperature: options.temperature ?? 0.2,
            ...(options.systemPrompt ? { system: options.systemPrompt } : {}),
            messages: [{ role: 'user', content: prompt }],
          }),
          signal: controller.signal,
        })

        if (!res.ok) {
          throw new Error(`Erreur provider Anthropic (HTTP ${res.status})`)
        }

        const data = (await res.json()) as {
          content?: Array<{ type?: string; text?: string }>
        }
        const text = (data.content ?? [])
          .filter((block) => block.type === 'text' && typeof block.text === 'string')
          .map((block) => block.text ?? '')
          .join('')
          .trim()

        if (!text) {
          throw new Error('Réponse vide retournée par Anthropic.')
        }
        return text
      } finally {
        clearTimeout(timer)
      }
    },
  }
}
