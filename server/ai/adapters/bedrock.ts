import { DEFAULT_BEDROCK_MODEL } from '../../../core/ai'
import { type AIGenerateOptions, type AIProviderAdapter } from '../types'

export interface BedrockAdapterConfig {
  region?: string
  defaultModel?: string
}

/**
 * Adaptateur Amazon Bedrock (ConverseCommand via @aws-sdk/client-bedrock-runtime).
 * Le SDK est chargé dynamiquement côté Node/Lambda afin de ne pas alourdir ni casser
 * le bundle navigateur Vite.
 */
export function createBedrockAdapter(config: BedrockAdapterConfig = {}): AIProviderAdapter {
  const region = config.region || 'eu-central-1'
  const defaultModel = config.defaultModel || DEFAULT_BEDROCK_MODEL

  return {
    id: 'bedrock',
    async generate(prompt: string, options: AIGenerateOptions = {}): Promise<string> {
      const modelId = options.model || defaultModel
      const { BedrockRuntimeClient, ConverseCommand } = await import('@aws-sdk/client-bedrock-runtime')
      const client = new BedrockRuntimeClient({ region })

      const response = await client.send(
        new ConverseCommand({
          modelId,
          messages: [
            {
              role: 'user',
              content: [{ text: prompt }],
            },
          ],
          ...(options.systemPrompt ? { system: [{ text: options.systemPrompt }] } : {}),
          inferenceConfig: {
            maxTokens: options.maxTokens ?? 1024,
            temperature: options.temperature ?? 0.2,
          },
        }),
      )

      const parts = response.output?.message?.content ?? []
      const text = parts
        .map((part) => ('text' in part && typeof part.text === 'string' ? part.text : ''))
        .join('')
        .trim()

      if (!text) {
        throw new Error('Réponse vide retournée par Amazon Bedrock.')
      }
      return text
    },
  }
}
