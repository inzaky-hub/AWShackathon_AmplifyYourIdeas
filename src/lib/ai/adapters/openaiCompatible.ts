import { DEFAULT_OPENAI_COMPATIBLE_MODEL, DEFAULT_TIMEOUT_MS, type AIGenerateOptions, type AIProviderAdapter } from '../types'

export interface OpenAICompatibleAdapterConfig {
  baseUrl: string
  apiKey?: string
  defaultModel?: string
}

function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '')
  if (!/^https?:\/\//i.test(trimmed)) {
    throw new Error('baseUrl invalide : doit commencer par http:// ou https://')
  }
  return trimmed
}

/**
 * Adaptateur générique OpenAI-compatible (/chat/completions).
 * Couvre OpenAI, Groq, OpenRouter, Ollama et LM Studio via baseUrl + apiKey.
 */
export function createOpenAICompatibleAdapter(config: OpenAICompatibleAdapterConfig): AIProviderAdapter {
  const baseUrl = normalizeBaseUrl(config.baseUrl)
  const apiKey = config.apiKey?.trim() ?? ''
  const defaultModel = config.defaultModel || DEFAULT_OPENAI_COMPATIBLE_MODEL

  return {
    id: 'openai-compatible',
    async generate(prompt: string, options: AIGenerateOptions = {}): Promise<string> {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? DEFAULT_TIMEOUT_MS)

      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' }
        if (apiKey) headers.Authorization = `Bearer ${apiKey}`

        const messages: Array<{ role: 'system' | 'user'; content: string }> = []
        if (options.systemPrompt) messages.push({ role: 'system', content: options.systemPrompt })
        messages.push({ role: 'user', content: prompt })

        const res = await fetch(`${baseUrl}/chat/completions`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            model: options.model || defaultModel,
            messages,
            max_tokens: options.maxTokens ?? 1024,
            temperature: options.temperature ?? 0.2,
          }),
          signal: controller.signal,
        })

        if (!res.ok) {
          throw new Error(`Erreur provider OpenAI-compatible (HTTP ${res.status})`)
        }

        const data = (await res.json()) as {
          choices?: Array<{ message?: { content?: string | null } }>
        }
        const text = data.choices?.[0]?.message?.content?.trim() ?? ''
        if (!text) {
          throw new Error('Réponse vide retournée par le provider OpenAI-compatible.')
        }
        return text
      } finally {
        clearTimeout(timer)
      }
    },
  }
}
