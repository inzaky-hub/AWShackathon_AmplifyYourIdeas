import { create } from 'zustand'

export const providers = [
  { id: 'linkedin', name: 'LinkedIn', group: 'social', color: '#245571' },
  { id: 'instagram', name: 'Instagram', group: 'social', color: '#86465e' },
  { id: 'facebook', name: 'Facebook', group: 'social', color: '#314d8e' },
  { id: 'youtube', name: 'YouTube', group: 'social', color: '#943e3b' },
  { id: 'x', name: 'X (Twitter)', group: 'social', color: '#484a4b' },
  { id: 'github', name: 'GitHub', group: 'work', color: '#444358' },
  { id: 'behance', name: 'Behance', group: 'work', color: '#355da0' },
  { id: 'notion', name: 'Notion', group: 'work', color: '#474742' },
  { id: 'chatgpt', name: 'ChatGPT', group: 'ai', color: '#37634f' },
  { id: 'claude', name: 'Claude', group: 'ai', color: '#95492e' },
  { id: 'gemini', name: 'Gemini', group: 'ai', color: '#3a558a' },
  { id: 'copilot', name: 'Microsoft Copilot', group: 'ai', color: '#465c80' },
  { id: 'perplexity', name: 'Perplexity', group: 'ai', color: '#326364' },
  { id: 'deepseek', name: 'DeepSeek', group: 'ai', color: '#415b9a' },
] as const
export type Provider = typeof providers[number]
export type ProviderId = Provider['id']
export type Policy = { enabled: boolean; mode: 'API' | 'Scraper'; health: 'Opérationnel' | 'Erreur' | 'Quota atteint' }
type Audit = { id: string; time: number; actor: string; action: string; target: string }
export type Conversation = { id: string; provider: ProviderId; title: string; content: string }
type Account = { id: string; name: string; email: string; role: 'Admin' | 'Membre'; status: 'Actif' | 'Suspendu'; joined: number; last: number; notes: number; skills: number; sources: ProviderId[] }
const ago = (days: number) => Date.now() - days * 86_400_000
const accounts: Account[] = [
  { id: 'a', name: 'Camille Laurent', email: 'camille@example.test', role: 'Admin', status: 'Actif', joined: ago(91), last: ago(0), notes: 26, skills: 9, sources: ['github', 'chatgpt'] },
  { id: 'b', name: 'Inès Martin', email: 'ines@example.test', role: 'Membre', status: 'Actif', joined: ago(64), last: ago(1), notes: 18, skills: 6, sources: ['linkedin', 'claude'] },
  { id: 'c', name: 'Noah Bernard', email: 'noah@example.test', role: 'Membre', status: 'Actif', joined: ago(35), last: ago(4), notes: 12, skills: 4, sources: ['github'] },
  { id: 'd', name: 'Lina Roussel', email: 'lina@example.test', role: 'Membre', status: 'Suspendu', joined: ago(19), last: ago(12), notes: 5, skills: 1, sources: [] },
]
const entry = (action: string, target: string): Audit => ({ id: crypto.randomUUID(), time: Date.now(), actor: 'Camille Laurent · démo', action, target })
export const useSourceVault = create<{
  policies: Record<ProviderId, Policy>; scraper: boolean; connections: Partial<Record<ProviderId, string>>;
  conversations: Conversation[]; accounts: Account[]; audit: Audit[];
  changePolicy: (id: ProviderId, patch: Partial<Pick<Policy, 'enabled' | 'mode'>>) => void;
  setScraper: (enabled: boolean) => void; connect: (id: ProviderId, label: string) => boolean; disconnect: (id: ProviderId) => void;
  importChats: (items: Conversation[]) => number; removeChat: (id: string) => void;
  updateAccount: (id: string, action: 'role' | 'status' | 'delete' | 'reset' | 'verify') => void;
}>((set, get) => ({
  policies: Object.fromEntries(providers.map(({ id }) => [id, { enabled: id !== 'x', mode: 'API', health: id === 'instagram' ? 'Quota atteint' : id === 'behance' ? 'Erreur' : 'Opérationnel' }])) as Record<ProviderId, Policy>,
  scraper: false, connections: {}, conversations: [], accounts,
  audit: [{ ...entry('Politique initiale : API uniquement', 'Catalogue des fournisseurs'), time: ago(1) }],
  changePolicy: (id, patch) => set(({ policies, audit }) => ({
    policies: { ...policies, [id]: { ...policies[id], ...patch } },
    audit: [entry(patch.enabled !== undefined ? patch.enabled ? 'Fournisseur activé' : 'Fournisseur désactivé' : `Mode configuré : ${patch.mode}`, providers.find((p) => p.id === id)!.name), ...audit].slice(0, 50),
  })),
  setScraper: (scraper) => set(({ audit }) => ({ scraper, audit: [entry(scraper ? 'Mode Scraper autorisé (simulation)' : 'Mode Scraper bloqué', 'Politique globale'), ...audit].slice(0, 50) })),
  connect: (id, label) => {
    const { policies, scraper } = get()
    if (!isAllowed(policies[id], scraper)) return false
    set(({ connections }) => ({ connections: { ...connections, [id]: label } }))
    return true
  },
  disconnect: (id) => set(({ connections }) => { const next = { ...connections }; delete next[id]; return { connections: next } }),
  importChats: (items) => {
    const previous = get().conversations
    const seen = new Set(previous.map(chatKey))
    const additions = items.filter((item) => { const key = chatKey(item); if (seen.has(key)) return false; seen.add(key); return true })
    if (previous.length + additions.length > 300) throw new Error('limit')
    set({ conversations: [...additions, ...previous] })
    return additions.length
  },
  removeChat: (id) => set(({ conversations }) => ({ conversations: conversations.filter((item) => item.id !== id) })),
  updateAccount: (id, action) => set(({ accounts: list, audit }) => {
    const account = list.find((item) => item.id === id)
    if (!account || id === 'a') return {}
    const role = account.role === 'Admin' ? 'Membre' : 'Admin'
    const status = account.status === 'Actif' ? 'Suspendu' : 'Actif'
    const labels = { role: `Rôle attribué : ${role}`, status: `Compte ${status === 'Actif' ? 'réactivé' : 'suspendu'}`, delete: 'Compte supprimé', reset: 'Réinitialisation demandée (simulation)', verify: 'Vérification demandée (simulation)' }
    return { accounts: action === 'delete' ? list.filter((item) => item.id !== id) : list.map((item) => item.id !== id ? item : action === 'role' ? { ...item, role } : action === 'status' ? { ...item, status } : item), audit: [entry(labels[action], account.email), ...audit].slice(0, 50) }
  }),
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

const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
const text = (value: unknown) => typeof value === 'string' ? value.trim() : ''

export async function readConversations(file: File, fallback: ProviderId): Promise<Conversation[]> {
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
    const content = (sira ? text(row.content) : '') || messages.map((message) => {
      const payload = record(message.content)
      const parts = Array.isArray(payload.parts) ? payload.parts : Array.isArray(message.content) ? message.content : []
      const body = text(message.text) || text(message.content) || parts.map((part) => text(part) || text(record(part).text)).filter(Boolean).join('\n')
      const role = text(record(message.author).role) || text(message.role) || text(message.sender)
      return body && (role === 'user' || role === 'human' || role === 'assistant' || !role) ? `${role || 'Message'} : ${body}` : ''
    }).filter(Boolean).join('\n\n')
    if (!content) throw new Error('format')
    const provider = sira ? providers.find((p) => p.id === row.provider && p.group === 'ai')?.id : undefined
    return build(text(row.title) || text(row.name) || `Conversation ${index + 1}`, content, provider)
  })
}
