import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import {
  parseJsonObject,
  type GraphEdgeRecord,
  type GraphNodeRecord,
  type ValidationQueueItemRecord,
} from './lib/amplifyClient'

export type Note = {
  id: string
  title: string
  group: 'simple' | 'experience' | 'project'
  folderId?: string
  context: string
  body: string
  proof: string
  url: string
  photo?: string
  s3Key?: string
  skills: string[]
  tags: string[]
  favorite: boolean
  state: 'active' | 'draft' | 'archive' | 'trash'
  updated: number
}
export type Folder = { id: string; name: string; parentId?: string }
export type Locale = 'fr' | 'en'
export type Review = 'confirmed' | 'ignored'
export type { GraphEdgeRecord, GraphNodeRecord }
export type ValidationItem = ValidationQueueItemRecord

export const slug = (value: string) =>
  value.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu, '').replace(/['']/g, ' ').replace(/\s+/g, ' ').trim()
export const noteGroups = { simple: 'Notes libres', experience: 'Expériences & preuves', project: 'Projets & compétences' }
export const newNote = (folderId?: string, group: Note['group'] = 'simple'): Note => ({
  id: '',
  title: '',
  group,
  folderId,
  context: '',
  body: '',
  proof: '',
  url: '',
  skills: [],
  tags: [],
  favorite: false,
  state: 'active',
  updated: Date.now(),
})



export const hasProof = (note: Note) => !!(note.proof.trim() || note.url || note.photo || note.s3Key)
export const wikiPattern = /\[\[([^[\]\n]+)\]\]/g
export function resolveNoteLink(title: string, note: Note, notes: Note[]) {
  const matches = notes.filter((other) => other.id !== note.id && other.state !== 'trash' && slug(other.title) === slug(title))
  const nearby = matches.filter((other) => other.folderId === note.folderId)
  return nearby.length === 1 ? nearby[0] : matches.length === 1 ? matches[0] : undefined
}
export function linkedNotes(note: Note, notes: Note[]) {
  const ids = new Set(Array.from(note.body.matchAll(wikiPattern), ([, title]) => resolveNoteLink(title, note, notes)?.id))
  return notes.filter(({ id }) => ids.has(id))
}
export function folderPath(folder: Folder, folders: Folder[]): Folder[] {
  const path = [folder]
  let parent = folders.find(({ id }) => id === folder.parentId)
  while (parent && !path.some(({ id }) => id === parent?.id)) {
    path.unshift(parent)
    const next = parent.parentId
    parent = folders.find(({ id }) => id === next)
  }
  return path
}

type MemoryStateSnapshot = {
  userId: string
  notes: Note[]
  folders: Folder[]
  reviews: Record<string, Review>
}

function writeMemory(state: MemoryStateSnapshot): void {
  if (!state.userId) return
  try {
    const json = JSON.stringify({ notes: state.notes, folders: state.folders, reviews: state.reviews })
    localStorage.setItem('sira-memory-' + state.userId, json)
  } catch {
    // Silently ignore write errors (e.g. QuotaExceededError).
  }
}

type MemoryState = {
  notes: Note[]
  graphNodes: GraphNodeRecord[]
  graphEdges: GraphEdgeRecord[]
  validationItems: ValidationItem[]
  folders: Folder[]
  locale: Locale
  reviews: Record<string, Review>
  email: string
  sources: { github: boolean; ai: boolean }
  privateMode: boolean
  loading: boolean
  error: string
  userId: string
  hydrate: () => void
  setUser: (userId: string) => void
  saveFolder: (folder: Folder) => void
  removeFolder: (id: string) => void
  setLocale: (locale: Locale) => void
  save: (note: Note) => Note
  remove: (id: string) => void
  review: (note: Note, skill: string, status: Review) => void
  confirmValidationItem: (item: ValidationItem, editedValue?: string) => Promise<void>
  rejectValidationItem: (item: ValidationItem) => Promise<void>
  setEmail: (email: string) => void
  setSource: (source: 'github' | 'ai', connected: boolean) => void
  setPrivate: (mode: boolean) => void
  reset: () => void
}

export const useMemory = create<MemoryState>()(
  persist(
    (set, get) => ({
      notes: [],
      graphNodes: [],
      graphEdges: [],
      validationItems: [],
      folders: [],
      locale: 'fr',
      reviews: {},
      email: '',
      sources: { github: false, ai: false },
      privateMode: false,
      loading: false,
      error: '',
      userId: '',
      hydrate: () => {
        set({ loading: false, error: '' })
      },
      setUser: (userId: string) => {
        let parsed: { notes?: unknown; folders?: unknown; reviews?: unknown } = {}
        try {
          const raw = localStorage.getItem('sira-memory-' + userId)
          if (raw) {
            const candidate: unknown = JSON.parse(raw)
            if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
              parsed = candidate as { notes?: unknown; folders?: unknown; reviews?: unknown }
            }
          }
        } catch {
          parsed = {}
        }
        const notes = Array.isArray(parsed.notes) ? (parsed.notes as Note[]) : []
        const folders = Array.isArray(parsed.folders) ? (parsed.folders as Folder[]) : []
        const reviews =
          parsed.reviews && typeof parsed.reviews === 'object' && !Array.isArray(parsed.reviews)
            ? (parsed.reviews as Record<string, Review>)
            : {}
        set({ userId, notes, folders, reviews })
      },
      saveFolder: (folder) => {
        set(({ folders }) => ({ folders: [...folders.filter(({ id }) => id !== folder.id), folder] }))
        writeMemory(get())
      },
      removeFolder: (id) => {
        set(({ folders, notes }) => {
          const folder = folders.find((item) => item.id === id)
          if (!folder) return {}
          return {
            folders: folders
              .filter((item) => item.id !== id)
              .map((item) => (item.parentId === id ? { ...item, parentId: folder.parentId } : item)),
            notes: notes.map((note) => (note.folderId === id ? { ...note, folderId: folder.parentId } : note)),
          }
        })
        writeMemory(get())
      },
      setLocale: (locale) => set({ locale }),
      save: (note) => {
        const id = note.id || crypto.randomUUID()
        const saved: Note = { ...note, id, updated: Date.now() }
        set(({ notes }) => ({
          notes: [saved, ...notes.filter((n) => n.id !== id)],
          error: '',
        }))
        writeMemory(get())
        return saved
      },
      remove: (id) => {
        set(({ notes }) => ({ notes: notes.filter((note) => note.id !== id), error: '' }))
        writeMemory(get())
      },
      review: (note, skill, status) => {
        const key = `${note.id}:${slug(skill)}`
        set(({ reviews }) => ({ reviews: { ...reviews, [key]: status }, error: '' }))
        writeMemory(get())
      },
      confirmValidationItem: async (_item, _editedValue) => {
        set({ error: '' })
      },
      rejectValidationItem: async (_item) => {
        set({ error: '' })
      },
      setEmail: (email) => set({ email }),
      setSource: (source, connected) => set(({ sources }) => ({ sources: { ...sources, [source]: connected } })),
      setPrivate: (privateMode) => set({ privateMode }),
      reset: () => set({ notes: [], graphNodes: [], graphEdges: [], validationItems: [], reviews: {}, email: '', loading: false, error: '', userId: '' }),
    }),
    {
      name: 'sira-memory-prefs-v2',
      partialize: ({ locale, email, sources, privateMode }) => ({ locale, email, sources, privateMode }),
    },
  ),
)

export function useCopy() {
  const locale = useMemory((state) => state.locale)
  return (fr: string, en: string) => (locale === 'en' ? en : fr)
}

export function skillRows(notes: Note[], reviews: Record<string, Review>, graphNodes: GraphNodeRecord[] = []) {
  const groups = new Map<string, { label: string; note?: Note; status: 'confirmed' | 'pending' | 'suggested'; context: string }>()
  const weight = { confirmed: 2, pending: 1, suggested: 0 }

  // Compétences confirmées directement dans GraphNode (source de vérité Amplify).
  for (const node of graphNodes) {
    if (node.type !== 'Skill') continue
    const key = slug(node.label)
    const linked = notes.find((n) => n.id === node.sourceProofId)
    const props = parseJsonObject(node.properties)
    groups.set(key, {
      label: node.label,
      note: linked,
      status: 'confirmed',
      context: linked?.context || (typeof props.context === 'string' ? props.context : '') || 'Graphe vérifié',
    })
  }

  for (const note of notes.filter(({ state }) => state === 'active' || state === 'archive')) {
    for (const skill of note.skills) {
      const key = slug(skill)
      const review = reviews[`${note.id}:${key}`]
      if (review === 'ignored') continue
      const status = hasProof(note) ? (review === 'confirmed' ? 'confirmed' : 'pending') : 'suggested'
      const old = groups.get(key)
      if (!old || weight[status] > weight[old.status]) {
        groups.set(key, { label: skill, note, status, context: note.context || 'Sans catégorie' })
      }
    }
  }

  return [...groups.values()].sort((a, b) => weight[b.status] - weight[a.status] || a.label.localeCompare(b.label, 'fr'))
}
