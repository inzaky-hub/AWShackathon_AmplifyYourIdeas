import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type Kind = 'Expérience' | 'Projet' | 'Compétence' | 'Réalisation'
export type Entry = {
  id: string
  kind: Kind
  title: string
  context: string
  description: string
  evidence: string
  date: number
}

export const kinds: Kind[] = ['Expérience', 'Projet', 'Compétence', 'Réalisation']
export const sections: Kind[] = ['Expérience', 'Projet', 'Compétence', 'Réalisation']
export const seed: Entry[] = [
  ['Expérience', 'Senior Product Designer', 'Studio North', 'Pilotage de la stratégie design et accompagnement d’une équipe de quatre designers.', 'Attestation de mission'],
  ['Projet', 'Refonte du Design System', 'Studio North', 'Création d’une bibliothèque de composants utilisée par trois équipes produit.', 'Documentation du design system'],
  ['Compétence', 'Recherche utilisateur', 'Design & Recherche', 'Entretiens, tests d’utilisabilité et synthèse des enseignements.', 'Rapport de recherche'],
  ['Réalisation', '+24 % de conversion sur l’onboarding', 'Studio North', 'Amélioration du parcours de création de compte à partir de tests utilisateurs.', 'Bilan produit'],
  ['Expérience', 'Product Designer', 'Orbit Labs', 'Conception des parcours et prototypage pour une application B2B.', 'Référence professionnelle'],
  ['Compétence', 'Prototypage', 'Design & Recherche', 'Prototypage d’interactions et tests de concepts.', ''],
  ['Projet', 'Parcours d’activation B2B', 'Orbit Labs', 'Simplification des premières étapes de prise en main.', ''],
  ['Compétence', 'Design systems', 'Design & Recherche', 'Documentation et gouvernance des composants.', 'Bibliothèque de composants'],
  ['Expérience', 'UX Designer', 'Maison Pixel', 'Cartographie de parcours et animation d’ateliers.', ''],
  ['Compétence', 'Facilitation', 'Collaboration', 'Animation d’ateliers de co-conception.', ''],
  ['Projet', 'Portfolio interactif', 'Projet personnel', 'Conception et développement d’un portfolio.', ''],
  ['Compétence', 'Analyse produit', 'Stratégie', 'Suivi des indicateurs d’activation et de rétention.', ''],
].map(([kind, title, context, description, evidence], index) => ({
  id: `s${index}`, kind: kind as Kind, title, context, description, evidence, date: Date.now() - (index + 1) * 86_400_000,
}))

type Career = {
  entries: Entry[]
  dark: boolean
  name: string
  target: string
  order: Kind[]
  save: (entry: Entry) => void
  remove: (id: string) => void
  configure: (value: Partial<Pick<Career, 'name' | 'target' | 'dark' | 'order'>>) => void
}

export const useCareer = create<Career>()(persist((set) => ({
  entries: seed,
  dark: false,
  name: 'Camille Laurent',
  target: 'Senior Product Designer',
  order: sections,
  save: (entry) => set(({ entries }) => ({ entries: [entry, ...entries.filter(({ id }) => id !== entry.id)] })),
  remove: (id) => set(({ entries }) => ({ entries: entries.filter((entry) => entry.id !== id) })),
  configure: (value) => set(value),
}), { name: 'sira-career-v1' }))
