import { defaultDesign, designOf, docBase, newId, templates, type CvDesign, type CvPreset, type DocumentRecord, type SectionId } from '@client/documents'

const headingLabels: Record<string, SectionId> = {
  profil: 'profil', profile: 'profil', summary: 'profil', 'resume professionnel': 'profil', 'professional summary': 'profil', 'a propos': 'profil',
  experience: 'Expérience', experiences: 'Expérience', 'experience professionnelle': 'Expérience', 'experiences professionnelles': 'Expérience', 'work experience': 'Expérience', 'professional experience': 'Expérience', employment: 'Expérience',
  formation: 'formation', formations: 'formation', education: 'formation', diplomes: 'formation', competences: 'Compétence', skills: 'Compétence', 'technical skills': 'Compétence',
  projets: 'Projet', projects: 'Projet', certifications: 'certifications', langues: 'langues', languages: 'langues', realisations: 'Réalisation', achievements: 'Réalisation', references: 'references', engagement: 'engagement', volunteering: 'engagement',
}
const normalize = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[:\s]+$/, '').trim()

export async function readResume(file: File) {
  if (file.size > 12_000_000) throw new Error('Le fichier doit faire moins de 12 Mo.')
  const kind = file.name.split('.').at(-1)?.toLowerCase()
  if (kind === 'txt') return file.text()
  if (kind === 'docx') {
    const mammoth = await import('mammoth')
    return (await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })).value
  }
  if (kind === 'pdf') {
    const [{ getDocument, GlobalWorkerOptions }, { default: worker }] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
    GlobalWorkerOptions.workerSrc = worker
    const task = getDocument({ data: await file.arrayBuffer() })
    try {
      const pdf = await task.promise
      if (pdf.numPages > 30) throw new Error('Importez un PDF de 30 pages maximum.')
      const pages = []
      for (let i = 1; i <= pdf.numPages; i++) {
        const { items } = await (await pdf.getPage(i)).getTextContent()
        let previous: number | undefined
        pages.push(items.flatMap((item) => {
          if (!('str' in item)) return []
          const y = item.transform[5]
          const before = previous !== undefined && Math.abs(previous - y) > 2 ? '\n' : ''
          previous = item.hasEOL ? undefined : y
          return `${before}${item.str}${item.hasEOL ? '\n' : ' '}`
        }).join(''))
      }
      return pages.join('\n\n')
    } finally { await task.destroy() }
  }
  throw new Error('Formats acceptés : PDF, Word (.docx) et texte (.txt).')
}

export function draftFromText(fileName: string, input: string) {
  const text = input.replace(/\r\n?/g, '\n').trim()
  if (!text) throw new Error('Aucun texte détecté. Pour un PDF scanné, utilise une version avec du texte sélectionnable ou un fichier Word.')
  if (text.length > 140_000) throw new Error('Ce document contient trop de texte pour un CV. Importe une version plus courte.')
  const doc = { ...docBase('resume', ''), title: fileName.replace(/\.[^.]+$/, '').trim().slice(0, 120) || 'CV importé', order: [] as SectionId[] }
  const groups = new Map<SectionId, string[]>()
  let section: SectionId = 'extra'
  for (const row of text.split('\n')) {
    const line = row.trim()
    const heading = line.length <= 60 ? headingLabels[normalize(line)] : undefined
    if (typeof heading === 'string') { section = heading; continue }
    if (!groups.has(section)) groups.set(section, [])
    groups.get(section)!.push(line)
  }
  doc.email = text.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0] ?? ''
  for (const [id, lines] of groups) {
    let content = lines.join('\n').trim()
    if (!content) continue
    if (id === 'extra') {
      const first = lines.find((line) => !!line)
      if (first && /^[\p{L}][\p{L} .’'-]{2,65}$/u.test(first) && first.trim().split(/\s+/).length >= 2 && first.trim().split(/\s+/).length <= 5) {
        doc.name = first
        content = content.slice(first.length).trim()
      }
      doc.extraTitle = 'Texte importé'
    }
    if (id === 'profil') doc.summary = content
    else if (content) for (const block of content.split(/\n\s*\n/).filter(Boolean)) doc.items.push({ id: newId(), kind: id, title: '', text: block, context: '', period: '', proof: false, visible: true })
    if (content) doc.order.push(id)
  }
  if (!doc.order.includes('profil')) doc.order.unshift('profil')
  return doc
}

const choices: Record<string, string[]> = {
  layout: ['one', 'two', 'mixed'], header: ['top', 'left', 'right'], date: ['long', 'dmy', 'mdy', 'ymd'],
  bodyFont: ['sans', 'serif', 'classic', 'mono'], nameFont: ['same', 'sans', 'serif', 'classic', 'mono'], entryLayout: ['block', 'columns'], entryDate: ['left', 'right', 'split'], subtitle: ['inline', 'below'],
  heading: ['line', 'box', 'short', 'double', 'side', 'plain', 'shade', 'dotted'], icons: ['none', 'outline', 'filled'], colorMode: ['single', 'multi', 'image'], colorArea: ['none', 'page', 'header', 'border'],
  align: ['left', 'center'], details: ['stack', 'inline', 'columns'], separator: ['icons', 'dot', 'bar'], iconStyle: ['plain', 'circle', 'square'],
  photoPlace: ['left', 'top', 'right'], photoSize: ['XS', 'S', 'M', 'L', 'XL'], photoShape: ['circle', 'square', 'rounded', 'portrait', 'softPortrait'], linkColor: ['inherit', 'blue', 'accent'], linkIcon: ['none', 'chain', 'external'],
}
const bounds: Record<string, [number, number]> = { width: [35, 65], size: [14, 20], nameSize: [22, 48], roleSize: [14, 25], headingSize: [14, 24], entrySize: [14, 22], spacing: [5, 30], leading: [1.1, 1.8], marginX: [6, 25], marginY: [6, 25] }
const hex = (value: unknown): value is string => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const imageData = (value: unknown) => typeof value === 'string' && value.length < 2_700_000 && /^data:image\/(?:png|jpeg|webp);base64,[\w+/]+=*$/i.test(value) ? value : undefined

export async function readPreset(file: File): Promise<CvPreset> {
  const invalid = new Error('Choisis un modèle JSON exporté depuis SIRA.')
  if (file.size > 3_000_000) throw new Error('Ce modèle dépasse la limite de 3 Mo.')
  let data: unknown
  try { data = JSON.parse(await file.text()) } catch { throw invalid }
  if (!isRecord(data) || data.format !== 'sira-cv-model' || data.version !== 1 || typeof data.name !== 'string' || !isRecord(data.style) || !isRecord(data.design)) throw invalid
  const { template, accent, font, density, paper } = data.style
  const base = templates.find(({ id }) => id === template)
  if (!base || !hex(accent) || !(font === 'sans' || font === 'serif' || font === 'mono') || !(density === 'normal' || density === 'compact') || !(paper === 'A4' || paper === 'letter')) throw invalid
  const design = Object.fromEntries(Object.entries(defaultDesign).flatMap<[string, unknown]>(([key, fallback]) => {
    const value = (data.design as Record<string, unknown>)[key]
    if (value === undefined) return []
    if (key === 'accentParts') return Array.isArray(value) ? [[key, value.filter((part) => ['name', 'role', 'headings', 'rules', 'contact', 'dates', 'entry', 'subtitle', 'links', 'marks'].includes(part))]] : []
    if (typeof fallback === 'boolean') return typeof value === 'boolean' ? [[key, value]] : []
    if (key === 'secondary') return hex(value) ? [[key, value]] : []
    if (typeof value === 'number' && bounds[key] && Number.isFinite(value)) return [[key, Math.max(bounds[key][0], Math.min(bounds[key][1], value))]]
    return typeof value === 'string' && choices[key]?.includes(value) ? [[key, value]] : []
  })) as Partial<CvDesign>
  return { id: newId(), name: data.name.trim().slice(0, 100) || 'Modèle importé', style: { template: base.id, accent, font, density, paper }, design, backgroundImage: imageData(data.backgroundImage) }
}

export function exportPreset(doc: DocumentRecord) {
  const content = { format: 'sira-cv-model', version: 1, name: doc.title || 'Modèle SIRA', style: doc.style, design: designOf(doc), backgroundImage: doc.backgroundImage }
  const url = URL.createObjectURL(new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' }))
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${doc.title.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'SIRA'}-modele.json`
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
