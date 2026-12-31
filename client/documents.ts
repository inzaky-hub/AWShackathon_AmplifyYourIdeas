import { create } from 'zustand'
import { kinds, useCareer, type Kind } from './career'
import { client, DATA_NOT_CONFIGURED_MESSAGE, formatAmplifyError, isDataConfigured, parseJsonObject, type CVTemplateId } from './lib/amplifyClient'

export const templates = [
  { id: 'essentiel', name: 'Essentiel', description: 'Une colonne · simple à lire' },
  { id: 'editorial', name: 'Éditorial', description: 'En-tête centré · style magazine' },
  { id: 'atelier', name: 'Atelier', description: 'Deux colonnes · repères visuels' },
  { id: 'ligne', name: 'Ligne claire', description: 'En-tête contrasté · compact' },
  { id: 'folio', name: 'Folio', description: 'Style classique · sections mixtes et compactes' },
] as const
export const accents = [
  { name: 'Charbon', value: '#282923' },
  { name: 'Olive', value: '#48573b' },
  { name: 'Ardoise', value: '#34546b' },
  { name: 'Terre cuite', value: '#8b4937' },
  { name: 'Pétrole', value: '#28616a' },
  { name: 'Prune', value: '#67415c' },
]
export type Template = typeof templates[number]['id']
export type DocType = 'resume' | 'letter'
export type Style = { template: Template; accent: string; font: 'sans' | 'serif' | 'mono'; density: 'normal' | 'compact'; paper: 'A4' | 'letter' }
export type SectionId = Kind | 'profil' | 'formation' | 'certifications' | 'langues' | 'references' | 'engagement' | 'extra' | `custom-${string}`
export const cvSections = [
  ['profil', 'Profil', 'Profile'],
  ['Expérience', 'Expériences', 'Experience'],
  ['formation', 'Formation', 'Education'],
  ['Compétence', 'Compétences', 'Skills'],
  ['Projet', 'Projets', 'Projects'],
  ['certifications', 'Certifications', 'Certifications'],
  ['langues', 'Langues', 'Languages'],
  ['Réalisation', 'Réalisations', 'Achievements'],
  ['engagement', 'Engagement', 'Volunteering'],
  ['references', 'Références', 'References'],
] as const
export type Font = Style['font'] | 'classic'
export type AccentPart = 'name' | 'role' | 'headings' | 'rules' | 'contact' | 'dates' | 'entry' | 'subtitle' | 'links' | 'marks'
export type SectionSettings = { title?: string; hidden?: boolean; lane?: 'left' | 'right' | 'full'; breakBefore?: boolean; list?: 'default' | 'plain' | 'bullets' }
export type CvDesign = {
  layout: 'one' | 'two' | 'mixed'; header: 'top' | 'left' | 'right'; width: number; date: 'long' | 'dmy' | 'mdy' | 'ymd'
  size: number; nameSize: number; roleSize: number; headingSize: number; entrySize: number; spacing: number; leading: number; marginX: number; marginY: number
  nameFont: Font | 'same'; bodyFont: Font; entryLayout: 'block' | 'columns'; entryDate: 'left' | 'right' | 'split'; subtitle: 'inline' | 'below'
  heading: 'line' | 'box' | 'short' | 'double' | 'side' | 'plain' | 'shade' | 'dotted'; uppercase: boolean; icons: 'none' | 'outline' | 'filled'
  colorMode: 'single' | 'multi' | 'image'; colorArea: 'none' | 'page' | 'header' | 'border'; secondary: string; accentParts: AccentPart[]
  align: 'left' | 'center'; details: 'stack' | 'inline' | 'columns'; separator: 'icons' | 'dot' | 'bar'; iconStyle: 'plain' | 'circle' | 'square'
  photoShow: boolean; photoGray: boolean; photoPlace: 'left' | 'top' | 'right'; photoSize: string; photoShape: 'circle' | 'square' | 'rounded' | 'portrait' | 'softPortrait'
  underline: boolean; linkColor: 'inherit' | 'blue' | 'accent'; linkIcon: 'none' | 'chain' | 'external'
  footerPage: boolean; footerEmail: boolean; footerName: boolean
}
export const defaultDesign: CvDesign = {
  layout: 'one', header: 'top', width: 57, date: 'long', size: 14, nameSize: 32, roleSize: 15, headingSize: 15, entrySize: 14,
  spacing: 15, leading: 1.4, marginX: 13, marginY: 13, nameFont: 'same', bodyFont: 'sans',
  entryLayout: 'columns', entryDate: 'right', subtitle: 'below', heading: 'line', uppercase: false, icons: 'none',
  colorMode: 'single', colorArea: 'none', secondary: '#e9eadf', accentParts: ['role', 'headings', 'rules', 'marks'],
  align: 'left', details: 'inline', separator: 'dot', iconStyle: 'plain', photoShow: true, photoGray: false, photoPlace: 'right', photoSize: 'M', photoShape: 'circle',
  underline: false, linkColor: 'inherit', linkIcon: 'none', footerPage: false, footerEmail: false, footerName: false,
}
export const templateDesign = (template: Template): Partial<CvDesign> =>
  template === 'folio'
    ? {
        layout: 'mixed',
        header: 'top',
        width: 50,
        bodyFont: 'classic',
        size: 14,
        nameSize: 32,
        roleSize: 17,
        headingSize: 14,
        entrySize: 14,
        leading: 1.15,
        spacing: 11,
        marginX: 10,
        marginY: 10,
        heading: 'double',
        uppercase: true,
        icons: 'outline',
        separator: 'icons',
        entryLayout: 'columns',
        subtitle: 'inline',
        linkColor: 'accent',
        accentParts: ['rules', 'contact', 'marks'],
        photoSize: 'XL',
      }
    : {
        layout: template === 'atelier' ? 'mixed' : 'one',
        header: 'top',
        align: template === 'editorial' ? 'center' : 'left',
        heading: template === 'editorial' ? 'double' : 'line',
        bodyFont: template === 'editorial' ? 'serif' : 'sans',
        colorArea: template === 'ligne' ? 'header' : 'none',
        spacing: template === 'ligne' ? 10 : 15,
      }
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
  id: newId(),
  type,
  title: type === 'resume' ? 'Nouveau CV' : 'Nouvelle lettre',
  updated: Date.now(),
  name,
  role: '',
  email: useCareer.getState().email || '',
  phone: '',
  location: '',
  website: '',
  summary: '',
  style: style ? { ...style } : { template: 'essentiel', accent: accents[0].value, font: 'sans', density: 'normal', paper: 'A4' },
  items: [],
  order: ['profil', ...kinds],
  proofOnly: false,
  extraTitle: 'Autres informations',
  language: 'fr',
  company: '',
  recipient: '',
  subject: '',
  date: todayISO(),
  greeting: 'Madame, Monsieur,',
  body: '',
  closing: 'Bien cordialement,',
})

export function importCareer() {
  return useCareer.getState().entries.map(({ id, title, context, description, kind, evidence }): Item => ({
    id,
    title,
    context,
    kind,
    period: '',
    text: description,
    proof: !!evidence,
    visible: true,
  }))
}

export const blankJob = (): Job => ({ id: newId(), company: '', role: '', status: statuses[0], url: '', date: '', note: '', resume: '', letter: '' })

export const getSectionTitle = (doc: DocumentRecord, id: SectionId) =>
  doc.sectionSettings?.[id]?.title?.trim() || cvSections.find(([key]) => key === id)?.[doc.language === 'fr' ? 1 : 2] || (id === 'extra' ? doc.extraTitle : 'Section personnalisée')
export const updateSection = (doc: DocumentRecord, id: SectionId, change: SectionSettings) => ({
  sectionSettings: { ...doc.sectionSettings, [id]: { ...doc.sectionSettings?.[id], ...change } },
})
export const visibleSections = (doc: DocumentRecord) =>
  doc.order
    .filter((id) => id !== 'profil' && !doc.sectionSettings?.[id]?.hidden)
    .map((id) => ({
      id,
      items: doc.items.filter(
        (item) => item.kind === id && item.visible && (item.title.trim() || item.context.trim() || item.text.trim()) && (!doc.proofOnly || item.proof || !kinds.includes(id as Kind)),
      ),
    }))
    .filter(({ items }) => items.length)
export const safeLink = (value: string) => {
  const trimmed = value.trim()
  if (!trimmed || (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:\/\//i.test(trimmed))) return ''
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`)
    return url.href
  } catch {
    return ''
  }
}
export const documentDate = (value: string, doc: DocumentRecord) => {
  if (!value) return ''
  const date = new Date(`${value}T12:00:00`)
  if (Number.isNaN(date.getTime())) return ''
  const [y, m, d] = value.split('-')
  const fmt = designOf(doc).date
  return fmt === 'dmy'
    ? `${d}/${m}/${y}`
    : fmt === 'mdy'
      ? `${m}/${d}/${y}`
      : fmt === 'ymd'
        ? value
        : new Intl.DateTimeFormat(doc.language === 'fr' ? 'fr-FR' : 'en-GB', { dateStyle: 'long' }).format(date)
}
export const itemPeriod = (item: Item, doc: DocumentRecord) =>
  item.from || item.to || item.current
    ? [documentDate(item.from ?? '', doc), item.current ? (doc.language === 'fr' ? 'Présent' : 'Present') : documentDate(item.to ?? '', doc)].filter(Boolean).join(' – ')
    : item.period

type History = { past: DocumentRecord[]; next: DocumentRecord[] }
export type CvPreset = { id: string; name: string; style: Style; design: Partial<CvDesign>; backgroundImage?: string }

const NOTE_RESUME = 'sira:resume'
const NOTE_LETTER = 'sira:letter'
const NOTE_JOB = 'sira:application'
const NOTE_PRESET = 'sira:preset'

const templateToAmplify = (template: Template): CVTemplateId => {
  if (template === 'ligne') return 'compact'
  if (template === 'atelier' || template === 'editorial') return 'modern'
  return 'minimal'
}

export const useDocumentStorage = create<{ error: boolean; message: string }>(() => ({ error: false, message: '' }))

const saveTimers = new Map<string, number>()

export const useDocuments = create<{
  docs: DocumentRecord[]
  jobs: Job[]
  history: Record<string, History>
  presets: CvPreset[]
  cvDocumentId: string | null
  loading: boolean
  hydrate: () => Promise<void>
  addPreset: (preset: CvPreset) => Promise<void>
  undo: (id: string) => void
  redo: (id: string) => void
  savePreset: (doc: DocumentRecord, name: string) => Promise<void>
  save: (doc: DocumentRecord) => Promise<void>
  update: (id: string, patch: Partial<DocumentRecord>) => void
  remove: (id: string) => Promise<void>
  saveJob: (job: Job) => Promise<void>
  removeJob: (id: string) => Promise<void>
  reset: () => void
}>((set, get) => ({
  docs: [],
  history: {},
  presets: [],
  jobs: [],
  cvDocumentId: null,
  loading: false,
  hydrate: async () => {
    if (!isDataConfigured) {
      useDocumentStorage.setState({ error: true, message: DATA_NOT_CONFIGURED_MESSAGE })
      return
    }
    set({ loading: true })
    try {
      const [versionsRes, docsRes] = await Promise.all([
        client.models.CVVersion.list({ limit: 200 }),
        client.models.CVDocument.list({ limit: 10 }),
      ])
      const firstError = versionsRes.errors?.[0]?.message || docsRes.errors?.[0]?.message
      if (firstError) throw new Error(firstError)

      const docs: DocumentRecord[] = []
      const jobs: Job[] = []
      const presets: CvPreset[] = []

      for (const version of versionsRes.data ?? []) {
        const snapshot = parseJsonObject(version.snapshot)
        if (version.notes === NOTE_JOB) {
          jobs.push({ ...(snapshot as unknown as Job), id: version.id })
        } else if (version.notes === NOTE_PRESET) {
          presets.push({ ...(snapshot as unknown as CvPreset), id: version.id, name: version.name })
        } else if (version.notes === NOTE_LETTER || snapshot.type === 'letter') {
          docs.push({ ...(snapshot as unknown as DocumentRecord), id: version.id, type: 'letter', title: version.name })
        } else {
          docs.push({ ...(snapshot as unknown as DocumentRecord), id: version.id, type: 'resume', title: version.name })
        }
      }

      docs.sort((a, b) => b.updated - a.updated)
      useDocumentStorage.setState({ error: false, message: '' })
      set({ docs, jobs, presets, cvDocumentId: docsRes.data?.[0]?.id ?? null, loading: false })
    } catch (err) {
      useDocumentStorage.setState({ error: true, message: formatAmplifyError(err, 'Impossible de charger les documents.') })
      set({ loading: false })
    }
  },
  save: async (doc) => {
    if (!isDataConfigured) {
      useDocumentStorage.setState({ error: true, message: DATA_NOT_CONFIGURED_MESSAGE })
      return
    }
    const existing = get().docs.some((item) => item.id === doc.id)
    const noteKind = doc.type === 'letter' ? NOTE_LETTER : NOTE_RESUME
    const snapshot = JSON.stringify({ ...doc, updated: Date.now() })
    try {
      if (existing) {
        const { data, errors } = await client.models.CVVersion.update({
          id: doc.id,
          name: doc.title || (doc.type === 'resume' ? 'CV sans titre' : 'Lettre sans titre'),
          notes: noteKind,
          snapshot,
        })
        if (errors?.length) throw new Error(errors[0].message)
        const updated = { ...doc, id: data?.id ?? doc.id, updated: Date.now() }
        set(({ docs }) => ({ docs: [...docs.filter((item) => item.id !== doc.id), updated] }))
      } else {
        const { data, errors } = await client.models.CVVersion.create({
          id: doc.id,
          name: doc.title || (doc.type === 'resume' ? 'CV sans titre' : 'Lettre sans titre'),
          notes: noteKind,
          snapshot,
        })
        if (errors?.length) throw new Error(errors[0].message)
        const created = { ...doc, id: data?.id ?? doc.id, updated: Date.now() }
        set(({ docs }) => ({ docs: [created, ...docs.filter((item) => item.id !== created.id)] }))
      }

      // Synchronise aussi le CVDocument actif pour la compatibilité avec le générateur PDF serveur.
      if (doc.type === 'resume') {
        const cvPayload = {
          templateId: templateToAmplify(doc.style.template),
          sections: JSON.stringify({ order: doc.order, items: doc.items, summary: doc.summary }),
          typography: JSON.stringify({ font: doc.style.font, density: doc.style.density, paper: doc.style.paper }),
          accentColor: doc.style.accent,
          atsMode: false,
        }
        const cvId = get().cvDocumentId
        if (cvId) {
          await client.models.CVDocument.update({ id: cvId, ...cvPayload })
        } else {
          const { data } = await client.models.CVDocument.create(cvPayload)
          if (data?.id) set({ cvDocumentId: data.id })
        }
      }
      useDocumentStorage.setState({ error: false, message: '' })
    } catch (err) {
      useDocumentStorage.setState({ error: true, message: formatAmplifyError(err, 'Échec de la sauvegarde du document.') })
    }
  },
  update: (id, patch) => {
    const current = get().docs.find((doc) => doc.id === id)
    if (!current || !Object.entries(patch).some(([key, value]) => current[key as keyof DocumentRecord] !== value)) return
    const next: DocumentRecord = { ...current, ...patch, updated: Date.now() }
    set(({ docs, history }) => ({
      docs: docs.map((doc) => (doc.id === id ? next : doc)),
      history: { ...history, [id]: { past: [...(history[id]?.past ?? []).slice(-59), current], next: [] } },
    }))
    // Sauvegarde automatique débouncée dans Amplify Data.
    const previousTimer = saveTimers.get(id)
    if (previousTimer) window.clearTimeout(previousTimer)
    saveTimers.set(
      id,
      window.setTimeout(() => {
        saveTimers.delete(id)
        const latest = get().docs.find((doc) => doc.id === id)
        if (latest) void get().save(latest)
      }, 600),
    )
  },
  undo: (id) =>
    set(({ docs, history }) => {
      const state = history[id]
      const current = docs.find((doc) => doc.id === id)
      const previous = state?.past.at(-1)
      if (!previous || !current) return {}
      void get().save(previous)
      return {
        docs: docs.map((doc) => (doc.id === id ? previous : doc)),
        history: { ...history, [id]: { past: state.past.slice(0, -1), next: [current, ...state.next] } },
      }
    }),
  redo: (id) =>
    set(({ docs, history }) => {
      const state = history[id]
      const current = docs.find((doc) => doc.id === id)
      const next = state?.next[0]
      if (!next || !current) return {}
      void get().save(next)
      return {
        docs: docs.map((doc) => (doc.id === id ? next : doc)),
        history: { ...history, [id]: { past: [...state.past, current], next: state.next.slice(1) } },
      }
    }),
  savePreset: async (doc, name) => {
    const preset: CvPreset = { id: newId(), name, style: doc.style, design: designOf(doc), backgroundImage: doc.backgroundImage }
    await get().addPreset(preset)
  },
  addPreset: async (preset) => {
    if (!isDataConfigured) {
      useDocumentStorage.setState({ error: true, message: DATA_NOT_CONFIGURED_MESSAGE })
      return
    }
    try {
      const { data, errors } = await client.models.CVVersion.create({
        name: preset.name,
        notes: NOTE_PRESET,
        snapshot: JSON.stringify(preset),
      })
      if (errors?.length) throw new Error(errors[0].message)
      set(({ presets }) => ({ presets: [...presets, { ...preset, id: data?.id ?? preset.id }] }))
    } catch (err) {
      useDocumentStorage.setState({ error: true, message: formatAmplifyError(err, 'Impossible d’enregistrer le modèle.') })
    }
  },
  remove: async (id) => {
    if (!isDataConfigured) {
      useDocumentStorage.setState({ error: true, message: DATA_NOT_CONFIGURED_MESSAGE })
      return
    }
    try {
      const { errors } = await client.models.CVVersion.delete({ id })
      if (errors?.length) throw new Error(errors[0].message)
      set(({ docs, jobs }) => ({
        docs: docs.filter((doc) => doc.id !== id),
        jobs: jobs.map((job) => ({ ...job, resume: job.resume === id ? '' : job.resume, letter: job.letter === id ? '' : job.letter })),
      }))
    } catch (err) {
      useDocumentStorage.setState({ error: true, message: formatAmplifyError(err, 'Impossible de supprimer le document.') })
    }
  },
  saveJob: async (job) => {
    if (!isDataConfigured) {
      useDocumentStorage.setState({ error: true, message: DATA_NOT_CONFIGURED_MESSAGE })
      return
    }
    const existing = get().jobs.some((item) => item.id === job.id)
    try {
      if (existing) {
        const { errors } = await client.models.CVVersion.update({
          id: job.id,
          name: `${job.company} · ${job.role}`,
          notes: NOTE_JOB,
          snapshot: JSON.stringify(job),
        })
        if (errors?.length) throw new Error(errors[0].message)
        set(({ jobs }) => ({ jobs: jobs.map((item) => (item.id === job.id ? job : item)) }))
      } else {
        const { data, errors } = await client.models.CVVersion.create({
          id: job.id,
          name: `${job.company} · ${job.role}`,
          notes: NOTE_JOB,
          snapshot: JSON.stringify(job),
        })
        if (errors?.length) throw new Error(errors[0].message)
        const saved = { ...job, id: data?.id ?? job.id }
        set(({ jobs }) => ({ jobs: [saved, ...jobs] }))
      }
    } catch (err) {
      useDocumentStorage.setState({ error: true, message: formatAmplifyError(err, 'Impossible d’enregistrer la candidature.') })
    }
  },
  removeJob: async (id) => {
    if (!isDataConfigured) {
      useDocumentStorage.setState({ error: true, message: DATA_NOT_CONFIGURED_MESSAGE })
      return
    }
    try {
      const { errors } = await client.models.CVVersion.delete({ id })
      if (errors?.length) throw new Error(errors[0].message)
      set(({ jobs }) => ({ jobs: jobs.filter((job) => job.id !== id) }))
    } catch (err) {
      useDocumentStorage.setState({ error: true, message: formatAmplifyError(err, 'Impossible de supprimer la candidature.') })
    }
  },
  reset: () => set({ docs: [], jobs: [], presets: [], history: {}, cvDocumentId: null, loading: false }),
}))
