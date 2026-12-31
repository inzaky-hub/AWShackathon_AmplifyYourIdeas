export type AIProviderId = 'bedrock' | 'openai-compatible' | 'anthropic' | 'none'

export interface AIProviderConfig {
  providerId: AIProviderId
  enabled: boolean
  model?: string
  baseUrl?: string
  apiKey?: string
  apiKeyRef?: string
  region?: string
}

export interface OpenAICompatiblePreset {
  id: 'openai' | 'groq' | 'google' | 'openrouter' | 'ollama' | 'lmstudio'
  label: string
  baseUrl: string
  defaultModel: string
  requiresApiKey: boolean
}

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
