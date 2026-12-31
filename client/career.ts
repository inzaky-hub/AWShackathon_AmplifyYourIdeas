import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { client, DATA_NOT_CONFIGURED_MESSAGE, formatAmplifyError, isDataConfigured, parseJsonObject, type GraphNodeRecord, type GraphNodeType } from './lib/amplifyClient'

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

function nodeToEntry(node: GraphNodeRecord): Entry | null {
  const props = parseJsonObject(node.properties)
  const kind = nodeTypeToKind(node.type, props)
  if (!kind) return null
  const rawDate = node.updatedAt ?? node.createdAt ?? node.confirmedAt ?? ''
  return {
    id: node.id,
    kind,
    title: node.label,
    context: typeof props.context === 'string' ? props.context : '',
    description: typeof props.description === 'string' ? props.description : '',
    evidence: typeof props.evidence === 'string' ? props.evidence : (node.sourceProofId ?? ''),
    date: Date.parse(rawDate) || Date.now(),
    sourceProofId: node.sourceProofId,
    confirmedAt: node.confirmedAt,
  }
}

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
  hydrate: () => Promise<void>
  save: (entry: Entry) => Promise<void>
  remove: (id: string) => Promise<void>
  configure: (value: Partial<Pick<Career, 'name' | 'email' | 'userId' | 'target' | 'dark' | 'order'>>) => void
  reset: () => void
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
      hydrate: async () => {
        if (!isDataConfigured) {
          set({ loading: false, error: DATA_NOT_CONFIGURED_MESSAGE })
          return
        }
        set({ loading: true, error: '' })
        try {
          const { data, errors } = await client.models.GraphNode.list({ limit: 500 })
          if (errors?.length) throw new Error(errors[0].message)
          const entries = (data ?? [])
            .map(nodeToEntry)
            .filter((item): item is Entry => item !== null)
            .sort((a, b) => b.date - a.date)
          set({ entries, loading: false, error: '' })
        } catch (err) {
          set({ loading: false, error: formatAmplifyError(err, 'Impossible de charger les éléments de carrière.') })
        }
      },
      save: async (entry) => {
        if (!isDataConfigured) {
          set({ error: DATA_NOT_CONFIGURED_MESSAGE })
          return
        }
        set({ error: '' })
        const exists = get().entries.some((item) => item.id === entry.id)
        const properties = JSON.stringify({
          kind: entry.kind,
          context: entry.context,
          description: entry.description,
          evidence: entry.evidence,
        })
        const nodeType = kindToNodeType[entry.kind]
        try {
          if (exists) {
            const { data, errors } = await client.models.GraphNode.update({
              id: entry.id,
              type: nodeType,
              label: entry.title,
              properties,
              sourceProofId: entry.sourceProofId ?? undefined,
              confirmedAt: entry.confirmedAt ?? undefined,
            })
            if (errors?.length) throw new Error(errors[0].message)
            const mapped = data ? nodeToEntry(data) : entry
            if (mapped) {
              set(({ entries }) => ({ entries: [mapped, ...entries.filter(({ id }) => id !== mapped.id)] }))
            }
          } else {
            const { data, errors } = await client.models.GraphNode.create({
              type: nodeType,
              label: entry.title,
              properties,
              sourceProofId: entry.sourceProofId ?? undefined,
              confirmedAt: entry.confirmedAt ?? (entry.evidence ? new Date().toISOString() : undefined),
            })
            if (errors?.length) throw new Error(errors[0].message)
            const mapped = data ? nodeToEntry(data) : null
            if (mapped) {
              set(({ entries }) => ({ entries: [mapped, ...entries.filter(({ id }) => id !== mapped.id)] }))
            }
          }
        } catch (err) {
          set({ error: formatAmplifyError(err, 'Impossible d’enregistrer cet élément.') })
        }
      },
      remove: async (id) => {
        if (!isDataConfigured) {
          set({ error: DATA_NOT_CONFIGURED_MESSAGE })
          return
        }
        set({ error: '' })
        try {
          const { errors } = await client.models.GraphNode.delete({ id })
          if (errors?.length) throw new Error(errors[0].message)
          set(({ entries }) => ({ entries: entries.filter((entry) => entry.id !== id) }))
        } catch (err) {
          set({ error: formatAmplifyError(err, 'Impossible de supprimer cet élément.') })
        }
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
