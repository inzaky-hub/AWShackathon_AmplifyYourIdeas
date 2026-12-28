import { create } from 'zustand'
import { client, DATA_NOT_CONFIGURED_MESSAGE, formatAmplifyError, isDataConfigured } from './lib/amplifyClient'
import { isSocialStub } from './lib/socialStubs'
import type { AIProviderId } from './lib/ai'

export const providers = [
  { id: 'bedrock', name: 'Amazon Bedrock', group: 'ai-runtime', color: '#232f3e' },
  { id: 'openai-compatible', name: 'OpenAI-compatible (API Key)', group: 'ai-runtime', color: '#37634f' },
  { id: 'anthropic', name: 'Anthropic (API Key)', group: 'ai-runtime', color: '#95492e' },
  { id: 'github', name: 'GitHub', group: 'work', color: '#444358' },
  { id: 'behance', name: 'Behance', group: 'work', color: '#355da0' },
  { id: 'notion', name: 'Notion', group: 'work', color: '#474742' },
  { id: 'linkedin', name: 'LinkedIn', group: 'social', color: '#245571' },
  { id: 'instagram', name: 'Instagram', group: 'social', color: '#86465e' },
  { id: 'facebook', name: 'Facebook', group: 'social', color: '#314d8e' },
  { id: 'youtube', name: 'YouTube', group: 'social', color: '#943e3b' },
  { id: 'x', name: 'X (Twitter)', group: 'social', color: '#484a4b' },
  { id: 'chatgpt', name: 'ChatGPT (import ZIP/JSON)', group: 'ai', color: '#37634f' },
  { id: 'claude', name: 'Claude (import ZIP/JSON)', group: 'ai', color: '#95492e' },
  { id: 'linkedin-import', name: 'LinkedIn (export ZIP officiel)', group: 'ai', color: '#245571' },
  { id: 'gemini', name: 'Gemini (import ZIP/JSON)', group: 'ai', color: '#3a558a' },
  { id: 'copilot', name: 'Microsoft Copilot (import)', group: 'ai', color: '#465c80' },
  { id: 'perplexity', name: 'Perplexity (import)', group: 'ai', color: '#326364' },
  { id: 'deepseek', name: 'DeepSeek (import)', group: 'ai', color: '#415b9a' },
] as const
export type Provider = typeof providers[number]
export type ProviderId = Provider['id']
export type Policy = {
  recordId?: string
  enabled: boolean
  mode: 'API' | 'Scraper'
  apiKeyRef?: string
  baseUrl?: string
  model?: string
  health: 'Opérationnel' | 'Erreur' | 'Quota atteint' | 'non implémenté'
}
type Audit = { id: string; time: number; actor: string; action: string; target: string }
export type Conversation = { id: string; provider: ProviderId; title: string; content: string }

const defaultPolicies = (): Record<ProviderId, Policy> =>
  Object.fromEntries(
    providers.map(({ id }) => {
      if (isSocialStub(id)) {
        // LinkedIn, Facebook, Instagram : stubs strictement désactivés, aucun scraping actif.
        return [id, { enabled: false, mode: 'API', health: 'non implémenté' }]
      }
      if (id === 'github') {
        return [id, { enabled: true, mode: 'API', health: 'Opérationnel' }]
      }
      if (id === 'bedrock') {
        return [id, { enabled: true, mode: 'API', health: 'Opérationnel' }]
      }
      if (id === 'openai-compatible' || id === 'anthropic' || id === 'x') {
        return [id, { enabled: false, mode: 'API', health: 'Opérationnel' }]
      }
      return [id, { enabled: true, mode: 'API', health: 'Opérationnel' }]
    }),
  ) as Record<ProviderId, Policy>

export const useSourceVault = create<{
  policies: Record<ProviderId, Policy>
  activeAIProvider: AIProviderId
  scraper: boolean
  connections: Partial<Record<ProviderId, string>>
  conversations: Conversation[]
  audit: Audit[]
  loading: boolean
  error: string
  hydrate: () => Promise<void>
  changePolicy: (
    id: ProviderId,
    patch: Partial<Pick<Policy, 'enabled' | 'mode' | 'apiKeyRef' | 'baseUrl' | 'model'>>,
    actor?: string,
  ) => Promise<void>
  saveAIConfig: (input: { providerId: AIProviderId; apiKey?: string; baseUrl?: string; model?: string; enabled: boolean }, actor?: string) => Promise<string>
  deleteAIKey: (providerId: Exclude<AIProviderId, 'none'>, actor?: string) => Promise<void>
  setScraper: (enabled: boolean, actor?: string) => void
  connect: (id: ProviderId, label: string) => boolean
  disconnect: (id: ProviderId) => Promise<void>
  importChats: (items: Conversation[]) => number
  removeChat: (id: string) => void
}>((set, get) => ({
  policies: defaultPolicies(),
  activeAIProvider: 'bedrock',
  scraper: false,
  connections: {},
  conversations: [],
  audit: [],
  loading: false,
  error: '',
  hydrate: async () => {
    if (!isDataConfigured) {
      set({ loading: false, error: DATA_NOT_CONFIGURED_MESSAGE })
      return
    }
    set({ loading: true, error: '' })
    try {
      const { data, errors } = await client.models.ProviderConfig.list({ limit: 100 })
      if (errors?.length) throw new Error(errors[0].message)
      const next = defaultPolicies()
      let activeAI: AIProviderId = 'bedrock'
      for (const row of data ?? []) {
        const provider = providers.find((p) => p.id === row.providerId)
        if (!provider) continue
        const enabled = typeof row.enabled === 'boolean' ? row.enabled : row.state === 'active'
        next[provider.id] = {
          recordId: row.id,
          enabled: isSocialStub(provider.id) ? false : enabled,
          mode: row.mode === 'scraper' ? 'Scraper' : 'API',
          apiKeyRef: row.apiKeyRef ?? undefined,
          baseUrl: row.baseUrl ?? undefined,
          model: row.model ?? undefined,
          health: isSocialStub(provider.id) ? 'non implémenté' : 'Opérationnel',
        }
        if (
          (provider.id === 'bedrock' || provider.id === 'openai-compatible' || provider.id === 'anthropic') &&
          enabled &&
          (row.apiKeyRef || provider.id === 'bedrock')
        ) {
          activeAI = provider.id
        }
      }
      set({ policies: next, activeAIProvider: activeAI, loading: false, error: '' })
    } catch (err) {
      set({ loading: false, error: formatAmplifyError(err, 'Impossible de charger la configuration des fournisseurs.') })
    }
  },
  changePolicy: async (id, patch, actor = 'Utilisateur connecté') => {
    const provider = providers.find((p) => p.id === id)
    if (!provider) return
    const current = get().policies[id]
    const next: Policy = {
      ...current,
      ...patch,
      ...(isSocialStub(id) ? { health: 'non implémenté' as const } : {}),
    }
    const actionLabel =
      patch.enabled !== undefined
        ? patch.enabled
          ? 'Fournisseur activé'
          : 'Fournisseur désactivé'
        : patch.mode
          ? `Mode configuré : ${patch.mode}`
          : 'Configuration mise à jour'
    set(({ policies, audit }) => ({
      policies: { ...policies, [id]: next },
      audit: [
        {
          id: crypto.randomUUID(),
          time: Date.now(),
          actor,
          action: isSocialStub(id) ? `${actionLabel} (stub · non implémenté)` : actionLabel,
          target: provider.name,
        },
        ...audit,
      ].slice(0, 50),
    }))

    if (!isDataConfigured) {
      set({ error: DATA_NOT_CONFIGURED_MESSAGE })
      return
    }
    try {
      const state = next.enabled ? 'active' : 'inactive'
      const mode = next.mode === 'Scraper' ? 'scraper' : 'api'
      if (current.recordId) {
        const { errors } = await client.models.ProviderConfig.update({
          id: current.recordId,
          state,
          enabled: next.enabled,
          mode,
          apiKeyRef: next.apiKeyRef,
          baseUrl: next.baseUrl,
          model: next.model,
        })
        if (errors?.length) throw new Error(errors[0].message)
      } else {
        const { data, errors } = await client.models.ProviderConfig.create({
          providerId: id,
          displayName: provider.name,
          state,
          enabled: next.enabled,
          mode,
          apiKeyRef: next.apiKeyRef,
          baseUrl: next.baseUrl,
          model: next.model,
        })
        if (errors?.length) throw new Error(errors[0].message)
        if (data?.id) {
          set(({ policies }) => ({ policies: { ...policies, [id]: { ...policies[id], recordId: data.id } } }))
        }
      }
      set({ error: '' })
    } catch (err) {
      set({ error: formatAmplifyError(err, 'Impossible de sauvegarder cette politique fournisseur.') })
    }
  },
  saveAIConfig: async ({ providerId, apiKey, baseUrl, model, enabled }, actor = 'Utilisateur connecté') => {
    if (!isDataConfigured) {
      set({ error: DATA_NOT_CONFIGURED_MESSAGE })
      return ''
    }
    set({ error: '' })
    const { data, errors } = await client.mutations.saveAIProviderKey({
      providerId,
      apiKey: apiKey?.trim() || undefined,
      baseUrl: baseUrl?.trim() || undefined,
      model: model?.trim() || undefined,
      enabled,
    })
    if (errors?.length) {
      const message = errors[0].message
      set({ error: message })
      throw new Error(message)
    }
    const apiKeyRef = data ?? (providerId === 'none' ? '' : `provider:${providerId}`)
    if (providerId !== 'none') {
      await get().changePolicy(
        providerId,
        {
          enabled,
          mode: 'API',
          apiKeyRef: apiKeyRef || undefined,
          baseUrl: baseUrl?.trim() || undefined,
          model: model?.trim() || undefined,
        },
        actor,
      )
    }
    set({ activeAIProvider: enabled ? providerId : 'none' })
    return apiKeyRef
  },
  deleteAIKey: async (providerId, actor = 'Utilisateur connecté') => {
    if (!isDataConfigured) {
      set({ error: DATA_NOT_CONFIGURED_MESSAGE })
      return
    }
    const { errors } = await client.mutations.deleteAIProviderKey({ providerId })
    if (errors?.length) {
      const message = errors[0].message
      set({ error: message })
      throw new Error(message)
    }
    await get().changePolicy(providerId, { enabled: false, apiKeyRef: undefined }, actor)
    if (get().activeAIProvider === providerId) {
      set({ activeAIProvider: 'none' })
    }
  },
  setScraper: (scraper, actor = 'Utilisateur connecté') =>
    set(({ audit }) => ({
      scraper,
      audit: [
        {
          id: crypto.randomUUID(),
          time: Date.now(),
          actor,
          action: scraper ? 'Mode Scraper autorisé (stubs uniquement)' : 'Mode Scraper bloqué',
          target: 'Politique globale',
        },
        ...audit,
      ].slice(0, 50),
    })),
  connect: (id, label) => {
    if (isSocialStub(id)) return false
    const { policies, scraper } = get()
    if (!isAllowed(policies[id], scraper)) return false
    set(({ connections }) => ({ connections: { ...connections, [id]: label } }))
    return true
  },
  disconnect: async (id) => {
    if (id === 'github' && isDataConfigured) {
      try {
        await client.mutations.disconnectGitHub({ unused: false })
      } catch (err) {
        set({ error: formatAmplifyError(err, 'Impossible de déconnecter GitHub.') })
      }
    }
    set(({ connections }) => {
      const next = { ...connections }
      delete next[id]
      return { connections: next }
    })
  },
  importChats: (items) => {
    const previous = get().conversations
    const seen = new Set(previous.map(chatKey))
    const additions = items.filter((item) => {
      const key = chatKey(item)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    if (previous.length + additions.length > 300) throw new Error('limit')
    set({ conversations: [...additions, ...previous] })
    return additions.length
  },
  removeChat: (id) => set(({ conversations }) => ({ conversations: conversations.filter((item) => item.id !== id) })),
}))

const chatKey = ({ provider, title, content }: Conversation) => JSON.stringify([provider, title, content])
export const isAllowed = (policy: Policy, scraper: boolean) => policy.enabled && (policy.mode === 'API' || scraper)

export function downloadJson(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const record = (value: unknown): Record<string, unknown> => (value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {})
const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

export async function readConversations(file: File, fallback: ProviderId): Promise<Conversation[]> {
  if (/\.zip$/i.test(file.name)) {
    if (file.size > 25_000_000) throw new Error('size')
    if (fallback !== 'linkedin-import') throw new Error('format')
    const { default: JSZip } = await import('jszip')
    const zip = await JSZip.loadAsync(await file.arrayBuffer())
    const csvNames = [
      'Profile.csv',
      'Positions.csv',
      'Skills.csv',
      'Education.csv',
      'Projects.csv',
      'Honors.csv',
      'Certifications.csv',
      'Languages.csv',
      'Messages.csv',
      'Connections.csv',
    ]
    const sections: string[] = []
    for (const name of csvNames) {
      const entry = Object.values(zip.files).find((item) =>
        !item.dir && (
          item.name.toLowerCase() === name.toLowerCase()
          || item.name.toLowerCase().endsWith(`/${name.toLowerCase()}`)
        ),
      )
      if (!entry) continue
      const text = await entry.async('string')
      if (!text.trim()) continue
      sections.push(`${name.replace(/\.csv$/i, '')}\n${text.trim().slice(0, 500_000)}`)
    }
    if (!sections.length) throw new Error('format')
    const build = (title: string, content: string, provider: ProviderId = fallback): Conversation => ({
      id: crypto.randomUUID(),
      provider,
      title,
      content,
    })
    return [build('Export LinkedIn officiel', sections.join('\n\n'), 'linkedin-import')]
  }

  if (file.size > 10_000_000) throw new Error('size')
  const raw = (await file.text()).replace(/^\uFEFF/, '').trim()
  const build = (title: string, content: string, provider = fallback): Conversation => ({ id: crypto.randomUUID(), provider, title: title.slice(0, 160), content })
  if (/\.(txt|md)$/i.test(file.name) && raw) return [build(file.name.replace(/\.[^.]+$/, ''), raw)]
  if (!/\.json$/i.test(file.name)) throw new Error('format')
  const data: unknown = JSON.parse(raw)
  const sira = record(data).format === 'sira-conversations-v1'
  const items = Array.isArray(data) ? data : sira ? record(data).conversations : [data]
  if (!Array.isArray(items) || !items.length) throw new Error('format')
  if (items.length > 300) throw new Error('limit')
  return items.map((item, index) => {
    const row = record(item)
    const mapping = record(row.mapping)
    const messages: Record<string, unknown>[] = []
    if (Object.keys(mapping).length) {
      const seen = new Set<string>()
      let cursor = text(row.current_node)
      while (cursor && !seen.has(cursor) && Object.hasOwn(mapping, cursor)) {
        seen.add(cursor)
        const node = record(mapping[cursor])
        messages.unshift(record(node.message))
        cursor = text(node.parent)
      }
      if (!messages.length) messages.push(...Object.values(mapping).map((node) => record(record(node).message)))
    } else {
      const list = Array.isArray(row.chat_messages) ? row.chat_messages : row.messages
      if (Array.isArray(list)) messages.push(...list.map(record))
    }
    const content =
      (sira ? text(row.content) : '') ||
      messages
        .map((message) => {
          const payload = record(message.content)
          const parts = Array.isArray(payload.parts) ? payload.parts : Array.isArray(message.content) ? message.content : []
          const body =
            text(message.text) ||
            text(message.content) ||
            parts.map((part) => text(part) || text(record(part).text)).filter(Boolean).join('\n')
          const role = text(record(message.author).role) || text(message.role) || text(message.sender)
          return body && (role === 'user' || role === 'human' || role === 'assistant' || !role) ? `${role || 'Message'} : ${body}` : ''
        })
        .filter(Boolean)
        .join('\n\n')
    if (!content) throw new Error('format')
    const provider = sira ? providers.find((p) => p.id === row.provider && p.group === 'ai')?.id : undefined
    return build(text(row.title) || text(row.name) || `Conversation ${index + 1}`, content, provider)
  })
}
