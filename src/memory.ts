import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useCareer } from './career'

export type Note = { id: string; title: string; group: 'simple' | 'experience' | 'project'; folderId?: string; context: string; body: string; proof: string; url: string; photo?: string; skills: string[]; tags: string[]; favorite: boolean; state: 'active' | 'draft' | 'archive' | 'trash'; updated: number }
export type Folder = { id: string; name: string; parentId?: string }
export type Locale = 'fr' | 'en'
export type Review = 'confirmed' | 'ignored'
export const slug = (value: string) => value.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu, '').replace(/[’']/g, ' ').replace(/\s+/g, ' ').trim()
export const noteGroups = { simple: 'Notes libres', experience: 'Expériences & preuves', project: 'Projets & compétences' }
export const newNote = (folderId?: string, group: Note['group'] = 'simple'): Note => ({ id: crypto.randomUUID(), title: '', group, folderId, context: '', body: '', proof: '', url: '', skills: [], tags: [], favorite: false, state: 'active', updated: Date.now() })
const examples: [string, Note['group'], string, string, string, string[], string[], Note['state']][] = [
  ['Refonte du parcours d’accueil', 'experience', 'Studio North', 'Pilotage des ateliers puis refonte du parcours. La conversion a progressé de 24 % après le lancement.', 'Bilan de conversion', ['Analyse produit', 'Facilitation'], ['Onboarding', 'Client : Studio North'], 'active'],
  ['Entretiens utilisateurs B2B', 'experience', 'Orbit Labs', 'Préparation du guide, conduite des entretiens et restitution des enseignements à l’équipe produit.', 'Synthèse des entretiens', ['Recherche utilisateur'], ['Recherche', 'Client : Orbit Labs'], 'active'],
  ['Bibliothèque de composants', 'project', 'Studio North', 'Documentation d’une bibliothèque commune pour trois équipes produit.', 'Documentation du design system', ['Design systems', 'Accessibilité'], ['Technologie : Figma'], 'active'],
  ['Prototype de l’espace client', 'project', 'Orbit Labs', 'Prototype testé pour valider une première version de l’espace client.', '', ['Prototypage'], ['Technologie : Figma'], 'active'],
  ['Atelier de priorisation', 'project', 'Projet personnel', 'Exercice de convergence autour de la feuille de route et des critères de décision.', '', ['Facilitation'], ['Formation : Design produit'], 'active'],
  ['Retour sur le dernier atelier', 'experience', '', 'Noter les décisions prises et les questions encore ouvertes.', '', [], [], 'draft'],
  ['Idées pour le portfolio', 'project', '', 'Sélectionner trois projets et préciser mon rôle pour chacun.', '', [], [], 'draft'],
  ['Notes de lecture · Accessibilité', 'project', '', 'Regrouper les ressources à tester sur le prochain projet.', '', [], [], 'draft'],
  ['Premiers tests de navigation', 'project', 'Studio North', 'Historique du premier lot de tests.', '', [], [], 'archive'],
  ['Ancienne liste de ressources', 'project', '', 'Ancien brouillon de références.', '', [], [], 'trash'],
]
const initial = examples.map(([title, group, context, body, proof, skills, tags, state], i): Note => ({ id: `note-${i}`, title, group, context, body, proof, skills, tags, state, url: '', favorite: [0, 2].includes(i), updated: Date.now() - i * 86_400_000 }))
export const hasProof = (note: Note) => !!(note.proof.trim() || note.url || note.photo)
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
export const useMemory = create<{
  notes: Note[]; folders: Folder[]; locale: Locale; reviews: Record<string, Review>; email: string; sources: { github: boolean; ai: boolean }; privateMode: boolean;
  saveFolder: (folder: Folder) => void; removeFolder: (id: string) => void; setLocale: (locale: Locale) => void;
  save: (note: Note) => void; remove: (id: string) => void; review: (note: Note, skill: string, status: Review) => void;
  setEmail: (email: string) => void; setSource: (source: 'github' | 'ai', connected: boolean) => void; setPrivate: (mode: boolean) => void;
}>()(persist((set) => ({
  notes: initial, folders: [], locale: 'fr', reviews: {}, email: '', sources: { github: false, ai: false }, privateMode: false,
  saveFolder: (folder) => set(({ folders }) => ({ folders: [...folders.filter(({ id }) => id !== folder.id), folder] })),
  removeFolder: (id) => set(({ folders, notes }) => {
    const folder = folders.find((item) => item.id === id)
    if (!folder) return {}
    return { folders: folders.filter((item) => item.id !== id).map((item) => item.parentId === id ? { ...item, parentId: folder.parentId } : item), notes: notes.map((note) => note.folderId === id ? { ...note, folderId: folder.parentId } : note) }
  }),
  setLocale: (locale) => set({ locale }),
  save: (note) => set(({ notes }) => ({ notes: [{ ...note, updated: Date.now() }, ...notes.filter(({ id }) => id !== note.id)] })),
  remove: (id) => set(({ notes }) => ({ notes: notes.filter((note) => note.id !== id) })),
  review: (note, skill, status) => {
    if (status === 'confirmed' && !hasProof(note)) return
    set(({ reviews }) => ({ reviews: { ...reviews, [`${note.id}:${slug(skill)}`]: status } }))
    if (status === 'confirmed') {
      const career = useCareer.getState()
      const entry = career.entries.find((entry) => entry.kind === 'Compétence' && slug(entry.title) === slug(skill))
      career.save({ id: entry?.id ?? `memory-${crypto.randomUUID()}`, kind: 'Compétence', title: skill, context: note.context || 'Notes & Mémoire', description: note.body, evidence: note.proof || note.url || `Photo · ${note.title}`, date: Date.now() })
    }
  },
  setEmail: (email) => set({ email }), setSource: (source, connected) => set(({ sources }) => ({ sources: { ...sources, [source]: connected } })), setPrivate: (privateMode) => set({ privateMode }),
}), { name: 'sira-memory-v1' }))

export function useCopy() {
  const locale = useMemory((state) => state.locale)
  return (fr: string, en: string) => locale === 'en' ? en : fr
}

export function skillRows(notes: Note[], reviews: Record<string, Review>) {
  const groups = new Map<string, { label: string; note: Note; status: 'confirmed' | 'pending' | 'suggested' }>()
  const weight = { confirmed: 2, pending: 1, suggested: 0 }
  for (const note of notes.filter(({ state }) => state === 'active' || state === 'archive')) for (const skill of note.skills) {
    const key = slug(skill), review = reviews[`${note.id}:${key}`]
    if (review === 'ignored') continue
    const status = hasProof(note) ? review === 'confirmed' ? 'confirmed' : 'pending' : 'suggested'
    const old = groups.get(key)
    if (!old || weight[status] > weight[old.status]) groups.set(key, { label: skill, note, status })
  }
  return [...groups.values()].sort((a, b) => weight[b.status] - weight[a.status] || a.label.localeCompare(b.label, 'fr'))
}
