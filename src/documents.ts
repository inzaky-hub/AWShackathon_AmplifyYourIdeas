import { create } from 'zustand'
import { persist, type PersistStorage } from 'zustand/middleware'
import { kinds, seed, useCareer, type Kind } from './career'

export const templates = [
  { id: 'essentiel', name: 'Essentiel', description: 'Une colonne · simple à lire' },
  { id: 'editorial', name: 'Éditorial', description: 'En-tête centré · style magazine' },
  { id: 'atelier', name: 'Atelier', description: 'Deux colonnes · repères visuels' },
  { id: 'ligne', name: 'Ligne claire', description: 'En-tête contrasté · compact' },
  { id: 'folio', name: 'Folio', description: 'Style classique · sections mixtes et compactes' },
] as const
export const accents = [
  { name: 'Charbon', value: '#282923' }, { name: 'Olive', value: '#48573b' }, { name: 'Ardoise', value: '#34546b' }, { name: 'Terre cuite', value: '#8b4937' }, { name: 'Pétrole', value: '#28616a' }, { name: 'Prune', value: '#67415c' },
]
export type Template = typeof templates[number]['id']
export type DocType = 'resume' | 'letter'
export type Style = { template: Template; accent: string; font: 'sans' | 'serif' | 'mono'; density: 'normal' | 'compact'; paper: 'A4' | 'letter' }
export type SectionId = Kind | 'profil' | 'formation' | 'certifications' | 'langues' | 'references' | 'engagement' | 'extra' | `custom-${string}`
export const cvSections = [
  ['profil', 'Profil', 'Profile'], ['Expérience', 'Expériences', 'Experience'], ['formation', 'Formation', 'Education'],
  ['Compétence', 'Compétences', 'Skills'], ['Projet', 'Projets', 'Projects'], ['certifications', 'Certifications', 'Certifications'],
  ['langues', 'Langues', 'Languages'], ['Réalisation', 'Réalisations', 'Achievements'], ['engagement', 'Engagement', 'Volunteering'], ['references', 'Références', 'References'],
] as const
export type Font = Style['font'] | 'classic'
export type AccentPart = 'name' | 'role' | 'headings' | 'rules' | 'contact' | 'dates' | 'entry' | 'subtitle' | 'links' | 'marks'
export type SectionSettings = { title?: string; hidden?: boolean; lane?: 'left' | 'right' | 'full'; breakBefore?: boolean; list?: 'default' | 'plain' | 'bullets' }
export type CvDesign = {
  layout: 'one' | 'two' | 'mixed'; header: 'top' | 'left' | 'right'; width: number; date: 'long' | 'dmy' | 'mdy' | 'ymd';
  size: number; nameSize: number; roleSize: number; headingSize: number; entrySize: number; spacing: number; leading: number; marginX: number; marginY: number;
  nameFont: Font | 'same'; bodyFont: Font; entryLayout: 'block' | 'columns'; entryDate: 'left' | 'right' | 'split'; subtitle: 'inline' | 'below';
  heading: 'line' | 'box' | 'short' | 'double' | 'side' | 'plain' | 'shade' | 'dotted'; uppercase: boolean; icons: 'none' | 'outline' | 'filled';
  colorMode: 'single' | 'multi' | 'image'; colorArea: 'none' | 'page' | 'header' | 'border'; secondary: string; accentParts: AccentPart[];
  align: 'left' | 'center'; details: 'stack' | 'inline' | 'columns'; separator: 'icons' | 'dot' | 'bar'; iconStyle: 'plain' | 'circle' | 'square';
  photoShow: boolean; photoGray: boolean; photoPlace: 'left' | 'top' | 'right'; photoSize: string; photoShape: 'circle' | 'square' | 'rounded' | 'portrait' | 'softPortrait';
  underline: boolean; linkColor: 'inherit' | 'blue' | 'accent'; linkIcon: 'none' | 'chain' | 'external';
  footerPage: boolean; footerEmail: boolean; footerName: boolean;
}
export const defaultDesign: CvDesign = {
  layout: 'one', header: 'top', width: 57, date: 'long', size: 14, nameSize: 32, roleSize: 15, headingSize: 15, entrySize: 14,
  spacing: 15, leading: 1.4, marginX: 13, marginY: 13, nameFont: 'same', bodyFont: 'sans',
  entryLayout: 'columns', entryDate: 'right', subtitle: 'below', heading: 'line', uppercase: false, icons: 'none',
  colorMode: 'single', colorArea: 'none', secondary: '#e9eadf', accentParts: ['role', 'headings', 'rules', 'marks'],
  align: 'left', details: 'inline', separator: 'dot', iconStyle: 'plain', photoShow: true, photoGray: false, photoPlace: 'right', photoSize: 'M', photoShape: 'circle',
  underline: false, linkColor: 'inherit', linkIcon: 'none', footerPage: false, footerEmail: false, footerName: false,
}
export const templateDesign = (template: Template): Partial<CvDesign> => template === 'folio' ? ({
  layout: 'mixed', header: 'top', width: 50, bodyFont: 'classic', size: 14,
  nameSize: 32, roleSize: 17, headingSize: 14, entrySize: 14, leading: 1.15, spacing: 11,
  marginX: 10, marginY: 10, heading: 'double', uppercase: true, icons: 'outline',
  separator: 'icons', entryLayout: 'columns', subtitle: 'inline', linkColor: 'accent',
  accentParts: ['rules', 'contact', 'marks'], photoSize: 'XL',
}) : ({
  layout: template === 'atelier' ? 'mixed' : 'one', header: 'top', align: template === 'editorial' ? 'center' : 'left',
  heading: template === 'editorial' ? 'double' : 'line', bodyFont: template === 'editorial' ? 'serif' : 'sans',
  colorArea: template === 'ligne' ? 'header' : 'none', spacing: template === 'ligne' ? 10 : 15,
})
export const designOf = (doc: DocumentRecord): CvDesign => ({ ...defaultDesign, bodyFont: doc.style.font, ...templateDesign(doc.style.template), ...doc.design })
export type Item = { id: string; title: string; context: string; period: string; text: string; proof: boolean; visible: boolean; kind: SectionId; place?: string; from?: string; to?: string; current?: boolean; url?: string }
export type DocumentRecord = {
  id: string; type: DocType; title: string; updated: number; name: string; role: string; email: string; phone: string; location: string; website: string; summary: string
  items: Item[]; order: SectionId[]; proofOnly: boolean; extraTitle: string; language: 'fr' | 'en'; style: Style
  design?: Partial<CvDesign>; sectionSettings?: Partial<Record<SectionId, SectionSettings>>; photo?: string; backgroundImage?: string; links?: { id: string; label: string; url: string }[]
  company: string; recipient: string; subject: string; date: string; greeting: string; body: string; closing: string
}

export const statuses = ['À préparer', 'Envoyée', 'Entretien', 'Offre reçue', 'Clôturée'] as const
export type Job = { id: string; company: string; role: string; status: typeof statuses[number]; url: string; date: string; note: string; resume: string; letter: string }
export const todayISO = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
export const newId = () => crypto.randomUUID()
export const docBase = (type: DocType, name: string, style?: Style): DocumentRecord => ({
  id: newId(), type, title: type === 'resume' ? 'Nouveau CV' : 'Nouvelle lettre', updated: Date.now(),
  name, role: '', email: '', phone: '', location: '', website: '', summary: '',
  style: style ? { ...style } : { template: 'essentiel', accent: accents[0].value, font: 'sans', density: 'normal', paper: 'A4' },
  items: [], order: ['profil', ...kinds], proofOnly: false, extraTitle: 'Autres informations', language: 'fr',
  company: '', recipient: '', subject: '', date: todayISO(), greeting: 'Madame, Monsieur,', body: '', closing: 'Bien cordialement,',
})
export function importCareer() {
  return useCareer.getState().entries.map(({ id, title, context, description, kind, evidence }): Item => ({
    id, title, context, kind, period: '', text: description, proof: !!evidence, visible: true,
  }))
}
const sampleResume: DocumentRecord = {
  ...docBase('resume', 'Camille Laurent'), id: 'product-design', title: 'Product Design', role: 'Senior Product Designer',
  email: 'camille.laurent@example.com', location: 'Paris, France', website: 'portfolio.example.com',
  style: { template: 'folio', accent: '#28616a', font: 'serif', density: 'compact', paper: 'A4' },
  summary: 'Product designer spécialisée dans les parcours d’activation, la recherche utilisateur et les design systems. J’aide les équipes produit à transformer des besoins complexes en expériences simples.',
  order: ['profil', 'Expérience', 'Compétence', 'Projet', 'certifications', 'formation', 'langues', 'Réalisation'],
  items: [...seed.filter((_, i) => [0, 1, 2, 3, 4, 7].includes(i)).map((item): Item => ({
    id: item.id, title: item.title, context: item.context, text: item.description, visible: true, kind: item.kind, proof: !!item.evidence,
    period: item.id === 's0' ? '2022 – Présent' : item.id === 's4' ? '2019 – 2022' : '',
  })), ...([
    ['formation', 'Master en design numérique', 'École Horizon', '2017 – 2019', ''],
    ['certifications', 'Accessibilité des interfaces', 'Atelier Numérique', '2023', ''],
    ['langues', 'Français', 'Langue maternelle', '', ''],
    ['langues', 'Anglais', 'Professionnel · C1', '', ''],
  ] as const).map(([kind, title, context, period, text], index): Item => ({ id: `example-${index}`, kind, title, context, period, text, proof: false, visible: true }))],
}
const alternate: DocumentRecord = {
  ...sampleResume, id: 'design-system', title: 'Design Systems', role: 'Design Systems Designer',
  summary: 'Je conçois des composants réutilisables et j’accompagne les équipes dans leur adoption.',
  items: sampleResume.items.filter((item) => ['s0', 's1', 's7'].includes(item.id)),
  style: { ...sampleResume.style, template: 'atelier', accent: accents[1].value },
  design: { ...templateDesign('atelier') },
  updated: Date.now() - 86_400_000,
}
const sampleLetter: DocumentRecord = {
  ...docBase('letter', sampleResume.name), id: 'lettre-product', title: 'Candidature · Atelier Forma', role: 'Senior Product Designer',
  email: sampleResume.email, location: sampleResume.location, company: 'Atelier Forma', subject: 'Candidature au poste de Senior Product Designer',
  body: 'Je vous propose ma candidature au poste de Senior Product Designer. Votre approche du design produit rejoint mon intérêt pour les outils qui simplifient le quotidien des équipes.\n\nChez Studio North, j’ai piloté la refonte du design system et accompagné son adoption par trois équipes produit. J’aimerais mettre cette expérience au service de vos prochains projets.\n\nJe serais ravie d’échanger avec vous sur vos besoins et sur la manière dont je pourrais contribuer à votre équipe.',
}

export const blankJob = (): Job => ({ id: newId(), company: '', role: '', status: statuses[0], url: '', date: '', note: '', resume: '', letter: '' })

export const getSectionTitle = (doc: DocumentRecord, id: SectionId) => doc.sectionSettings?.[id]?.title?.trim() || cvSections.find(([key]) => key === id)?.[doc.language === 'fr' ? 1 : 2] || (id === 'extra' ? doc.extraTitle : 'Section personnalisée')
export const updateSection = (doc: DocumentRecord, id: SectionId, change: SectionSettings) => ({ sectionSettings: { ...doc.sectionSettings, [id]: { ...doc.sectionSettings?.[id], ...change } } })
export const visibleSections = (doc: DocumentRecord) => doc.order.filter((id) => id !== 'profil' && !doc.sectionSettings?.[id]?.hidden).map((id) => ({
  id, items: doc.items.filter((item) => item.kind === id && item.visible && (item.title.trim() || item.context.trim() || item.text.trim()) && (!doc.proofOnly || item.proof || !kinds.includes(id as Kind))),
})).filter(({ items }) => items.length)
export const safeLink = (value: string) => {
  const trimmed = value.trim()
  if (!trimmed || (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:\/\//i.test(trimmed))) return ''
  try { const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`); return url.href } catch { return '' }
}
export const documentDate = (value: string, doc: DocumentRecord) => {
  if (!value) return ''
  const date = new Date(`${value}T12:00:00`)
  if (Number.isNaN(date.getTime())) return ''
  const [y, m, d] = value.split('-')
  const fmt = designOf(doc).date
  return fmt === 'dmy' ? `${d}/${m}/${y}` : fmt === 'mdy' ? `${m}/${d}/${y}` : fmt === 'ymd' ? value : new Intl.DateTimeFormat(doc.language === 'fr' ? 'fr-FR' : 'en-GB', { dateStyle: 'long' }).format(date)
}
export const itemPeriod = (item: Item, doc: DocumentRecord) => item.from || item.to || item.current ? [documentDate(item.from ?? '', doc), item.current ? (doc.language === 'fr' ? 'Présent' : 'Present') : documentDate(item.to ?? '', doc)].filter(Boolean).join(' – ') : item.period

type History = { past: DocumentRecord[]; next: DocumentRecord[] }
export type CvPreset = { id: string; name: string; style: Style; design: Partial<CvDesign>; backgroundImage?: string }
type SavedDocuments = { docs: DocumentRecord[]; jobs: Job[]; presets: CvPreset[] }
export const useDocumentStorage = create<{ error: boolean }>(() => ({ error: false }))
const storage: PersistStorage<SavedDocuments> = {
  getItem: (key) => {
    try { return JSON.parse(localStorage.getItem(key) ?? 'null') } catch { useDocumentStorage.setState({ error: true }); return null }
  },
  setItem: (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); if (useDocumentStorage.getState().error) useDocumentStorage.setState({ error: false }) } catch { useDocumentStorage.setState({ error: true }) }
  },
  removeItem: (key) => localStorage.removeItem(key),
}
export const useDocuments = create<{
  docs: DocumentRecord[]; jobs: Job[];
  history: Record<string, History>; presets: CvPreset[]; addPreset: (preset: CvPreset) => void;
  undo: (id: string) => void; redo: (id: string) => void; savePreset: (doc: DocumentRecord, name: string) => void;
  save: (doc: DocumentRecord) => void; update: (id: string, patch: Partial<DocumentRecord>) => void; remove: (id: string) => void;
  saveJob: (job: Job) => void; removeJob: (id: string) => void;
}>()(persist((set) => ({
  docs: [sampleResume, alternate, sampleLetter],
  history: {}, presets: [],
  jobs: [{ ...blankJob(), company: 'Atelier Forma', role: 'Senior Product Designer', status: 'À préparer', resume: sampleResume.id, letter: sampleLetter.id, note: 'Relire le CV et la lettre avant l’envoi.' }],
  save: (doc) => set(({ docs }) => ({ docs: [...docs.filter((item) => item.id !== doc.id), doc] })),
  update: (id, patch) => set(({ docs, history }) => {
    const current = docs.find((doc) => doc.id === id)
    if (!current || !Object.entries(patch).some(([key, value]) => current[key as keyof DocumentRecord] !== value)) return {}
    return { docs: docs.map((doc) => doc.id === id ? { ...doc, ...patch, updated: Date.now() } : doc), history: { ...history, [id]: { past: [...(history[id]?.past ?? []).slice(-59), current], next: [] } } }
  }),
  undo: (id) => set(({ docs, history }) => {
    const state = history[id], current = docs.find((doc) => doc.id === id), previous = state?.past.at(-1)
    if (!previous || !current) return {}
    return { docs: docs.map((doc) => doc.id === id ? previous : doc), history: { ...history, [id]: { past: state.past.slice(0, -1), next: [current, ...state.next] } } }
  }),
  redo: (id) => set(({ docs, history }) => {
    const state = history[id], current = docs.find((doc) => doc.id === id), next = state?.next[0]
    if (!next || !current) return {}
    return { docs: docs.map((doc) => doc.id === id ? next : doc), history: { ...history, [id]: { past: [...state.past, current], next: state.next.slice(1) } } }
  }),
  savePreset: (doc, name) => set(({ presets }) => ({ presets: [...presets, { id: newId(), name, style: doc.style, design: designOf(doc), backgroundImage: doc.backgroundImage }] })),
  addPreset: (preset) => set(({ presets }) => ({ presets: [...presets, preset] })),
  remove: (id) => set(({ docs, jobs }) => ({ docs: docs.filter((doc) => doc.id !== id), jobs: jobs.map((job) => ({ ...job, resume: job.resume === id ? '' : job.resume, letter: job.letter === id ? '' : job.letter })) })),
  saveJob: (job) => set(({ jobs }) => ({ jobs: jobs.some((item) => item.id === job.id) ? jobs.map((item) => item.id === job.id ? job : item) : [job, ...jobs] })),
  removeJob: (id) => set(({ jobs }) => ({ jobs: jobs.filter((job) => job.id !== id) })),
}), { name: 'sira-documents-v1', storage, partialize: ({ docs, jobs, presets }) => ({ docs, jobs, presets }) }))
