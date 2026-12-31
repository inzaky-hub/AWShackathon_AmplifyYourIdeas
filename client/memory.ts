import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { uploadData } from 'aws-amplify/storage'
import { useCareer } from './career'
import {
  client,
  DATA_NOT_CONFIGURED_MESSAGE,
  formatAmplifyError,
  isDataConfigured,
  isStorageConfigured,
  parseJsonObject,
  type GraphEdgeRecord,
  type GraphNodeRecord,
  type ProofRecord,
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
  value.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu, '').replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim()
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

function proofToNote(proof: ProofRecord): Note {
  const meta = parseJsonObject(proof.extractedText)
  const isStructured = meta._siraNote === true
  const rawSkills = Array.isArray(meta.skills) ? meta.skills.filter((s): s is string => typeof s === 'string') : []
  const rawTags = Array.isArray(meta.tags) ? meta.tags.filter((s): s is string => typeof s === 'string') : []
  const group: Note['group'] =
    meta.group === 'experience' || meta.group === 'project' || meta.group === 'simple'
      ? meta.group
      : proof.type === 'photo' || proof.type === 'github' || proof.type === 'zip'
        ? 'project'
        : 'simple'
  const state: Note['state'] =
    meta.state === 'active' || meta.state === 'draft' || meta.state === 'archive' || meta.state === 'trash'
      ? meta.state
      : 'active'
  const rawDate = proof.updatedAt ?? proof.createdAt ?? ''
  return {
    id: proof.id,
    title: proof.title,
    group,
    folderId: typeof meta.folderId === 'string' && meta.folderId ? meta.folderId : undefined,
    context: typeof meta.context === 'string' ? meta.context : '',
    body: isStructured ? (typeof meta.body === 'string' ? meta.body : '') : (proof.extractedText ?? ''),
    proof: typeof meta.proof === 'string' ? meta.proof : (proof.s3Key ? proof.s3Key.split('/').pop() ?? '' : ''),
    url: typeof meta.url === 'string' ? meta.url : '',
    photo: typeof meta.photo === 'string' && meta.photo ? meta.photo : undefined,
    s3Key: proof.s3Key ?? undefined,
    skills: rawSkills,
    tags: rawTags,
    favorite: Boolean(meta.favorite),
    state,
    updated: Date.parse(rawDate) || Date.now(),
  }
}

function serializeNotePayload(note: Note): string {
  return JSON.stringify({
    _siraNote: true,
    group: note.group,
    folderId: note.folderId ?? '',
    context: note.context,
    body: note.body,
    proof: note.proof,
    url: note.url,
    // N'embarque pas une image base64 volumineuse si un objet S3 est déjà référencé.
    photo: note.s3Key ? '' : (note.photo ?? ''),
    skills: note.skills,
    tags: note.tags,
    favorite: note.favorite,
    state: note.state,
  })
}

async function uploadPhotoIfPossible(photoDataUrl: string | undefined, noteTitle: string): Promise<string | undefined> {
  if (!photoDataUrl || !photoDataUrl.startsWith('data:image/') || !isStorageConfigured) return undefined
  try {
    const response = await fetch(photoDataUrl)
    const blob = await response.blob()
    const ext = blob.type.split('/')[1] || 'png'
    const safeName = slug(noteTitle || 'preuve').replace(/\s+/g, '-') || 'preuve'
    const key = `proofs/${crypto.randomUUID()}-${safeName}.${ext}`
    const result = await uploadData({
      path: ({ identityId }) => `proofs/${identityId}/${safeName}-${Date.now()}.${ext}`,
      data: blob,
      options: { contentType: blob.type },
    }).result
    return result.path || key
  } catch {
    return undefined
  }
}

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
  hydrate: () => Promise<void>
  saveFolder: (folder: Folder) => void
  removeFolder: (id: string) => void
  setLocale: (locale: Locale) => void
  save: (note: Note) => Promise<Note | null>
  remove: (id: string) => Promise<void>
  review: (note: Note, skill: string, status: Review) => Promise<void>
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
      hydrate: async () => {
        if (!isDataConfigured) {
          set({ loading: false, error: DATA_NOT_CONFIGURED_MESSAGE })
          return
        }
        set({ loading: true, error: '' })
        try {
          const [proofsRes, nodesRes, edgesRes, vqRes] = await Promise.all([
            client.models.Proof.list({ limit: 500 }),
            client.models.GraphNode.list({ limit: 500 }),
            client.models.GraphEdge.list({ limit: 500 }),
            client.models.ValidationQueueItem.list({ limit: 500 }),
          ])
          const firstError =
            proofsRes.errors?.[0]?.message ||
            nodesRes.errors?.[0]?.message ||
            edgesRes.errors?.[0]?.message ||
            vqRes.errors?.[0]?.message
          if (firstError) throw new Error(firstError)
          const notes = (proofsRes.data ?? []).map(proofToNote).sort((a, b) => b.updated - a.updated)
          const graphNodes = nodesRes.data ?? []
          const graphEdges = edgesRes.data ?? []
          const validationItems = vqRes.data ?? []

          // Reconstitue les statuts de validation à partir des GraphNode Skill et des ValidationQueueItem.
          const derivedReviews: Record<string, Review> = { ...get().reviews }
          for (const node of graphNodes) {
            if (node.type === 'Skill' && node.sourceProofId) {
              derivedReviews[`${node.sourceProofId}:${slug(node.label)}`] = 'confirmed'
            }
          }
          for (const item of validationItems) {
            if (item.status === 'confirmed') {
              derivedReviews[`${item.sourceProofId}:${slug(item.value)}`] = 'confirmed'
            } else if (item.status === 'rejected') {
              derivedReviews[`${item.sourceProofId}:${slug(item.value)}`] = 'ignored'
            }
          }

          set({ notes, graphNodes, graphEdges, validationItems, reviews: derivedReviews, loading: false, error: '' })
        } catch (err) {
          set({ loading: false, error: formatAmplifyError(err, 'Impossible de charger vos notes et preuves.') })
        }
      },
      saveFolder: (folder) => set(({ folders }) => ({ folders: [...folders.filter(({ id }) => id !== folder.id), folder] })),
      removeFolder: (id) =>
        set(({ folders, notes }) => {
          const folder = folders.find((item) => item.id === id)
          if (!folder) return {}
          return {
            folders: folders
              .filter((item) => item.id !== id)
              .map((item) => (item.parentId === id ? { ...item, parentId: folder.parentId } : item)),
            notes: notes.map((note) => (note.folderId === id ? { ...note, folderId: folder.parentId } : note)),
          }
        }),
      setLocale: (locale) => set({ locale }),
      save: async (note) => {
        if (!isDataConfigured) {
          set({ error: DATA_NOT_CONFIGURED_MESSAGE })
          return null
        }
        set({ error: '' })
        try {
          const uploadedKey =
            note.photo && note.photo.startsWith('data:image/')
              ? await uploadPhotoIfPossible(note.photo, note.title)
              : undefined
          const s3Key = uploadedKey ?? note.s3Key
          const payloadNote: Note = { ...note, s3Key }
          const extractedText = serializeNotePayload(payloadNote)
          const proofType = s3Key ? 'photo' : 'markdown'
          const exists = Boolean(note.id && get().notes.some(({ id }) => id === note.id))

          if (exists) {
            const { data, errors } = await client.models.Proof.update({
              id: note.id,
              title: note.title,
              type: proofType,
              status: 'extracted',
              extractedText,
              s3Key: s3Key ?? undefined,
            })
            if (errors?.length) throw new Error(errors[0].message)
            const saved = data ? proofToNote(data) : { ...payloadNote, updated: Date.now() }
            set(({ notes }) => ({ notes: [saved, ...notes.filter(({ id }) => id !== saved.id)] }))
            return saved
          } else {
            const { data, errors } = await client.models.Proof.create({
              title: note.title,
              type: proofType,
              status: 'extracted',
              extractedText,
              s3Key: s3Key ?? undefined,
            })
            if (errors?.length) throw new Error(errors[0].message)
            if (!data) return null
            const saved = proofToNote(data)
            set(({ notes }) => ({ notes: [saved, ...notes.filter(({ id }) => id !== saved.id)] }))
            return saved
          }
        } catch (err) {
          set({ error: formatAmplifyError(err, 'Impossible d’enregistrer la note.') })
          return null
        }
      },
      remove: async (id) => {
        if (!isDataConfigured) {
          set({ error: DATA_NOT_CONFIGURED_MESSAGE })
          return
        }
        set({ error: '' })
        try {
          const { errors } = await client.models.Proof.delete({ id })
          if (errors?.length) throw new Error(errors[0].message)
          set(({ notes }) => ({ notes: notes.filter((note) => note.id !== id) }))
        } catch (err) {
          set({ error: formatAmplifyError(err, 'Impossible de supprimer la note.') })
        }
      },
      review: async (note, skill, status) => {
        if (status === 'confirmed' && !hasProof(note)) return
        if (!isDataConfigured) {
          set({ error: DATA_NOT_CONFIGURED_MESSAGE })
          return
        }
        set({ error: '' })
        const key = `${note.id}:${slug(skill)}`
        const matchingVq = get().validationItems.find(
          (item) => item.status === 'pending' && item.sourceProofId === note.id && slug(item.value) === slug(skill),
        )
        try {
          if (status === 'confirmed') {
            let confirmedNode: GraphNodeRecord | null = null
            if (matchingVq) {
              const { data, errors } = await client.mutations.confirmEntity({ id: matchingVq.id })
              if (errors?.length) throw new Error(errors[0].message)
              confirmedNode = data ?? null
              set(({ validationItems }) => ({
                validationItems: validationItems.filter((item) => item.id !== matchingVq.id),
              }))
            } else {
              const { data, errors } = await client.models.GraphNode.create({
                type: 'Skill',
                label: skill,
                confirmedAt: new Date().toISOString(),
                sourceProofId: note.id,
                properties: JSON.stringify({
                  kind: 'Compétence',
                  context: note.context || 'Notes & Mémoire',
                  description: note.body,
                  evidence: note.proof || note.url || note.s3Key || `Photo · ${note.title}`,
                }),
              })
              if (errors?.length) throw new Error(errors[0].message)
              confirmedNode = data ?? null
            }

            if (confirmedNode) {
              const { data: edge } = await client.models.GraphEdge.create({
                sourceNodeId: note.id,
                targetNodeId: confirmedNode.id,
                label: 'proves',
              })
              set(({ graphNodes, graphEdges, reviews }) => ({
                graphNodes: [confirmedNode!, ...graphNodes.filter((n) => n.id !== confirmedNode!.id)],
                graphEdges: edge ? [edge, ...graphEdges] : graphEdges,
                reviews: { ...reviews, [key]: 'confirmed' },
              }))
              await useCareer.getState().hydrate()
            }
          } else {
            if (matchingVq) {
              const { errors } = await client.models.ValidationQueueItem.update({
                id: matchingVq.id,
                status: 'rejected',
              })
              if (errors?.length) throw new Error(errors[0].message)
              set(({ validationItems }) => ({
                validationItems: validationItems.map((item) =>
                  item.id === matchingVq.id ? { ...item, status: 'rejected' } : item,
                ),
              }))
            }
            set(({ reviews }) => ({ reviews: { ...reviews, [key]: 'ignored' } }))
          }
        } catch (err) {
          set({ error: formatAmplifyError(err, 'Impossible de mettre à jour la validation.') })
        }
      },
      confirmValidationItem: async (item, editedValue) => {
        if (!isDataConfigured) {
          set({ error: DATA_NOT_CONFIGURED_MESSAGE })
          return
        }
        set({ error: '' })
        try {
          const { data, errors } = await client.mutations.confirmEntity({
            id: item.id,
            editedValue,
          })
          if (errors?.length) throw new Error(errors[0].message)
          set(({ validationItems, graphNodes, reviews }) => ({
            validationItems: validationItems.filter((vq) => vq.id !== item.id),
            graphNodes: data ? [data, ...graphNodes] : graphNodes,
            reviews: { ...reviews, [`${item.sourceProofId}:${slug(editedValue ?? item.value)}`]: 'confirmed' },
          }))
          await useCareer.getState().hydrate()
        } catch (err) {
          set({ error: formatAmplifyError(err, 'Impossible de confirmer cette entité.') })
        }
      },
      rejectValidationItem: async (item) => {
        if (!isDataConfigured) {
          set({ error: DATA_NOT_CONFIGURED_MESSAGE })
          return
        }
        set({ error: '' })
        try {
          const { errors } = await client.models.ValidationQueueItem.update({
            id: item.id,
            status: 'rejected',
          })
          if (errors?.length) throw new Error(errors[0].message)
          set(({ validationItems, reviews }) => ({
            validationItems: validationItems.map((vq) => (vq.id === item.id ? { ...vq, status: 'rejected' } : vq)),
            reviews: { ...reviews, [`${item.sourceProofId}:${slug(item.value)}`]: 'ignored' },
          }))
        } catch (err) {
          set({ error: formatAmplifyError(err, 'Impossible de rejeter cette entité.') })
        }
      },
      setEmail: (email) => set({ email }),
      setSource: (source, connected) => set(({ sources }) => ({ sources: { ...sources, [source]: connected } })),
      setPrivate: (privateMode) => set({ privateMode }),
      reset: () => set({ notes: [], graphNodes: [], graphEdges: [], validationItems: [], reviews: {}, email: '', loading: false, error: '' }),
    }),
    {
      name: 'sira-memory-prefs-v2',
      partialize: ({ folders, locale, privateMode }) => ({ folders, locale, privateMode }),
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
