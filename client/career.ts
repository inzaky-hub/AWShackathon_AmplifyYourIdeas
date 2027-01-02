import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { parseJsonObject, type GraphNodeType } from './lib/amplifyClient'

export type Kind = 'Expérience' | 'Projet' | 'Compétence' | 'Réalisation'
export type Entry = {
  id: string
  kind: Kind
  title: string
  context: string
  description: string
  evidence: string
  date: number
  sourceProofId?: string | null
  confirmedAt?: string | null
}

export const kinds: Kind[] = ['Expérience', 'Projet', 'Compétence', 'Réalisation']
export const sections: Kind[] = ['Expérience', 'Projet', 'Compétence', 'Réalisation']

const kindToNodeType: Record<Kind, GraphNodeType> = {
  Expérience: 'Experience',
  Projet: 'Project',
  Compétence: 'Skill',
  Réalisation: 'ProofRef',
}

const nodeTypeToKind = (type: string | null | undefined, props: Record<string, unknown>): Kind | null => {
  if (props.kind && kinds.includes(props.kind as Kind)) return props.kind as Kind
  switch (type) {
    case 'Experience':
      return 'Expérience'
    case 'Project':
      return 'Projet'
    case 'Skill':
      return 'Compétence'
    case 'ProofRef':
    case 'Training':
    case 'Technology':
    case 'Client':
      return 'Réalisation'
    default:
      return null
  }
}

// Keep nodeTypeToKind usage for future hydration from GraphNode shapes
void nodeTypeToKind
void kindToNodeType

type Career = {
  entries: Entry[]
  loading: boolean
  error: string
  dark: boolean
  name: string
  email: string
  userId: string
  target: string
  order: Kind[]
  hydrate: () => void
  save: (entry: Entry) => void
  remove: (id: string) => void
  configure: (value: Partial<Pick<Career, 'name' | 'email' | 'userId' | 'target' | 'dark' | 'order'>>) => void
  reset: () => void
  setUser: (userId: string) => void
}

function writeCareer(state: Career): void {
  if (!state.userId) return
  try {
    const json = JSON.stringify({ entries: state.entries })
    localStorage.setItem('sira-career-' + state.userId, json)
  } catch {
    // ignore write errors (e.g. quota exceeded)
  }
}

export const useCareer = create<Career>()(
  persist(
    (set, get) => ({
      entries: [],
      loading: false,
      error: '',
      dark: false,
      name: '',
      email: '',
      userId: '',
      target: '',
      order: sections,

      hydrate: () => {
        set({ loading: false, error: '' })
      },

      setUser: (userId: string) => {
        let entries: Entry[] = []
        try {
          const raw = localStorage.getItem('sira-career-' + userId)
          if (raw) {
            const parsed = JSON.parse(raw) as { entries?: unknown }
            if (Array.isArray(parsed?.entries)) {
              entries = parsed.entries as Entry[]
            }
          }
        } catch {
          // parse error — start with empty state
        }
        set({ userId, entries })
      },

      save: (entry: Entry) => {
        const exists = get().entries.some((item) => item.id === entry.id)
        if (exists) {
          set(({ entries }) => ({
            entries: entries.map((e) => (e.id === entry.id ? entry : e)),
          }))
        } else {
          set(({ entries }) => ({ entries: [entry, ...entries] }))
        }
        writeCareer(get())
      },

      remove: (id: string) => {
        set(({ entries }) => ({ entries: entries.filter((e) => e.id !== id) }))
        writeCareer(get())
      },

      configure: (value) => set(value),

      reset: () => set({ entries: [], loading: false, error: '', name: '', email: '', userId: '' }),
    }),
    {
      name: 'sira-ui-prefs-v2',
      partialize: ({ dark, target, order, name }) => ({ dark, target, order, name }),
    },
  ),
)

// Re-export parseJsonObject so existing consumers that import from career.ts keep working
export { parseJsonObject }
