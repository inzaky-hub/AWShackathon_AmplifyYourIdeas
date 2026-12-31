import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuthenticator } from '@aws-amplify/ui-react'
import { Archive, ArrowRight, ArrowUpRight, Check, ChevronRight, ClipboardList, FileText, FolderOpen, FolderPlus, GitBranch, Grid2X2, ImagePlus, Layers3, List, Lock, LogOut, Maximize, Minus, Network, Plus, Search, Share2, ShieldCheck, Star, Trash2, X } from 'lucide-react'
import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation } from 'd3'
import Button from './Button'
import SourceSettings from './SourceSettings'
import { useSourceVault } from '@client/sourceVault'
import { useCareer } from '@client/career'
import { LocalImageInput } from './CvDesign'
import { readResume } from '@core/documentImport'
import { safeLink } from '@client/documents'
import { client, DATA_NOT_CONFIGURED_MESSAGE, formatAmplifyError, isDataConfigured, parseJsonObject } from '@client/lib/amplifyClient'
import { folderPath, hasProof, linkedNotes, newNote, noteGroups, resolveNoteLink, skillRows, slug, useCopy, useMemory, wikiPattern, type Folder, type Note } from '@client/memory'

const card = 'rounded-xl border border-line bg-panel'
const lift = 'transition-[transform,box-shadow,border-color] duration-300 ease-out hover:border-brand/40 motion-safe:hover:-translate-y-0.5 hover:shadow-[0_8px_26px_-18px_var(--muted)]'
const input = 'min-h-11 w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink'
const dateLabel = (value: number, locale = 'fr') => new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' }).format(value)
const statusLabel = { confirmed: 'Prouvée', pending: 'À confirmer', suggested: 'Suggérée', missing: 'Manquante' }
type Status = keyof typeof statusLabel
const pill = (status: Status) => `inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${status === 'confirmed' ? 'bg-tint text-brand' : status === 'pending' || status === 'missing' ? 'bg-clay-soft text-clay' : 'bg-soft text-muted'}`
function Page({ label, title, text, actions }: { label: string; title: string; text: string; actions?: ReactNode }) {
  return <div className="mb-7 flex flex-wrap items-end justify-between gap-4 motion-safe:animate-sira-arrive"><div className="min-w-0"><p className="mb-3 flex items-center gap-2 text-sm font-semibold text-clay"><span className="size-1.5 rounded-full bg-clay" />{label}</p><h1 className="font-display text-[clamp(2.6rem,5vw,4.5rem)] leading-none tracking-tight">{title}</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-muted">{text}</p></div>{actions}</div>
}
function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-line bg-soft px-5 py-8 text-center"><p className="font-display text-2xl">{title}</p>{children && <div className="mt-3 text-sm text-muted">{children}</div>}</div>
}
function Toast({ text }: { text: string }) { return text && <p role="status" className="mt-3 rounded-lg border border-line bg-tint px-3 py-2 text-sm text-brand">{text}</p> }
function Dialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const t = useCopy()
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close() }, [])
  return <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); close() }} onClick={(e) => { if (e.target === e.currentTarget) close() }} className={`${card} m-auto max-h-[90dvh] w-[min(94vw,590px)] overflow-auto text-ink shadow-xl backdrop:bg-black/35`}><div className="p-5"><div className="mb-4 flex items-center justify-between gap-2"><h2 className="font-display text-3xl">{title}</h2><Button variant="ghost" className="w-11 px-0" aria-label={t('Fermer', 'Close')} onClick={close}><X size={18} /></Button></div>{children}</div></dialog>
}
function Field({ label, defaultValue, name, area, required }: { label: string; name: string; defaultValue?: string; area?: boolean; required?: boolean }) {
  return <label className="block text-sm font-medium">{label}{area ? <textarea name={name} rows={4} defaultValue={defaultValue} className={`${input} mt-1`} /> : <input name={name} required={required} defaultValue={defaultValue} className={`${input} mt-1`} />}</label>
}
function NoteEditor({ note, close, done }: { note: Note; close: () => void; done: (savedId?: string) => void }) {
  const { save, folders } = useMemory()
  const t = useCopy()
  const [structured, setStructured] = useState(note.group !== 'simple' || hasProof(note) || !!note.context || !!note.skills.length || !!note.tags.length)
  const [photo, setPhoto] = useState(note.photo)
  const [saving, setSaving] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget), value = (k: string) => String(data.get(k) ?? '').trim()
    if (!value('title')) return
    const list = (k: string) => [...new Set(value(k).split(/[,;\n]/).map((value) => value.trim()).filter(Boolean))]
    const group = value('group') as Note['group']
    setSaving(true)
    const saved = await save({ ...note, title: value('title'), folderId: value('folder') || undefined, body: value('body'), ...(structured ? { context: value('context'), proof: value('proof'), url: safeLink(value('url')), skills: list('skills'), tags: list('tags'), group, photo } : {}), state: (e.nativeEvent as SubmitEvent).submitter?.getAttribute('value') === 'draft' ? 'draft' : note.state === 'archive' ? 'archive' : 'active' })
    setSaving(false)
    done(saved?.id)
  }
  return <Dialog title={note.title ? t('Modifier la note', 'Edit note') : t('Nouvelle note', 'New note')} close={close}><form className="space-y-4" onSubmit={submit}>
    <label className="block text-sm font-medium">{t('Titre', 'Title')}<input name="title" autoFocus required pattern=".*\S.*" defaultValue={note.title} className={`${input} mt-1`} /></label>
    <label className="block text-sm font-medium">{t('Texte', 'Text')}<textarea name="body" rows={6} defaultValue={note.body} placeholder={t('Écrivez librement…', 'Start writing…')} className={`${input} mt-1`} /></label>
    <p className="text-sm text-muted">{t('Reliez une autre note avec', 'Link another note with')} <code className="text-brand">{t('[[Titre de la note]]', '[[Note title]]')}</code>.</p>
    {folders.length > 0 && <label className="block text-sm font-medium">{t('Dossier (facultatif)', 'Folder (optional)')}<select name="folder" className={`${input} mt-1`} defaultValue={note.folderId ?? ''}><option value="">{t('Sans dossier', 'No folder')}</option>{folders.map((folder) => <option key={folder.id} value={folder.id}>{folderPath(folder, folders).map(({ name }) => name).join(' / ')}</option>)}</select></label>}
    {!structured && <Button type="button" variant="outline" onClick={() => setStructured(true)}><ShieldCheck size={17} /> {t('Ajouter un contexte ou des preuves', 'Add context or evidence')}</Button>}
    {structured && <details open className="rounded-lg border border-line bg-soft p-3"><summary className="min-h-11 cursor-pointer text-sm leading-[44px] font-semibold text-brand">{t('Contexte, preuves et compétences', 'Context, evidence and skills')}</summary><div className="space-y-3">
      <label className="block text-sm font-medium">{t('Type de note', 'Note type')}<select name="group" className={`${input} mt-1`} defaultValue={note.group === 'simple' && !note.title ? 'experience' : note.group}><option value="simple">{t('Note libre', 'Quick note')}</option><option value="experience">{t('Expériences & preuves', 'Experience & evidence')}</option><option value="project">{t('Projets & compétences', 'Projects & skills')}</option></select></label>
      <Field name="context" label={t('Organisation ou contexte', 'Organization or context')} defaultValue={note.context} />
      <Field name="proof" label={t('Nom de la preuve', 'Evidence name')} defaultValue={note.proof} /><Field name="url" label={t('Lien vers la preuve (https://…)', 'Evidence link (https://…)')} defaultValue={note.url} />
      <LocalImageInput label={t('Photo de preuve', 'Evidence photo')} value={photo} change={setPhoto} />
      <Field name="skills" label={t('Compétences (séparées par des virgules)', 'Skills (comma-separated)')} defaultValue={note.skills.join(', ')} /><Field name="tags" label={t('Repères (ex. Technologie : Figma)', 'Tags (e.g. Technologie : Figma)')} defaultValue={note.tags.join(', ')} />
    </div></details>}
    <div className="flex flex-wrap justify-end gap-2"><Button type="submit" value="draft" variant="outline" disabled={saving}>{t('Garder en brouillon', 'Save as draft')}</Button><Button type="submit" disabled={saving}>{saving ? t('Enregistrement…', 'Saving…') : t('Enregistrer la note', 'Save note')}</Button></div>
  </form></Dialog>
}

function Evidence({ note }: { note: Note }) {
  const href = safeLink(note.url)
  const [broken, setBroken] = useState(false)
  const t = useCopy()
  return <div className="rounded-lg bg-soft p-3 text-sm"><p className="mb-1 font-semibold">{t('Preuve liée', 'Linked evidence')}</p>{href ? <a href={href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 text-brand underline">{note.proof || t('Consulter la source', 'View source')} <ArrowUpRight size={14} /></a> : <p className="text-muted">{note.proof || (note.photo ? t('Photo jointe', 'Photo attached') : t('Aucune preuve pour le moment.', 'No evidence yet.'))}</p>}{note.photo && (broken ? <p className="text-muted">{t('Photo indisponible.', 'Photo unavailable.')}</p> : <img src={note.photo} alt={t('Preuve jointe à la note', 'Evidence attached to note')} onError={() => setBroken(true)} className="mt-2 max-h-52 w-full rounded-md object-contain" />)}</div>
}
const viewTitles: Record<string, string> = { favorites: 'Favoris', archive: 'Archives', trash: 'Corbeille', review: 'À valider' }
const viewTitlesEn: Record<string, string> = { favorites: 'Favorites', archive: 'Archive', trash: 'Trash', review: 'To review' }
const groupTitlesEn: Record<Note['group'], string> = { simple: 'Quick notes', experience: 'Experience & evidence', project: 'Projects & skills' }
function FolderEditor({ folder, close, done }: { folder: Folder; close: () => void; done: (id?: string) => void }) {
  const { folders, saveFolder, removeFolder } = useMemory()
  const t = useCopy()
  const [error, setError] = useState('')
  return <Dialog title={folder.name ? t('Gérer le dossier', 'Manage folder') : t('Nouveau dossier', 'New folder')} close={close}>
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault()
      const name = String(new FormData(e.currentTarget).get('name') ?? '').trim()
      if (!name || folders.some((item) => item.id !== folder.id && item.parentId === folder.parentId && slug(item.name) === slug(name))) {
        setError(t('Saisissez un nom unique à cet emplacement.', 'Enter a unique name in this location.'))
        return
      }
      saveFolder({ ...folder, name }); done(folder.id)
    }}>
      <label className="block text-sm font-medium">{t('Nom du dossier', 'Folder name')}<input autoFocus name="name" required maxLength={80} defaultValue={folder.name} className={`${input} mt-1`} /></label>
      {error && <p role="alert" className="text-sm text-clay">{error}</p>}
      <div className="flex flex-wrap justify-between gap-2">
        {folder.name && <Button type="button" variant="outline" onClick={() => {
          if (window.confirm(t('Supprimer ce dossier ? Ses notes et sous-dossiers seront déplacés au niveau supérieur.', 'Delete this folder? Its notes and subfolders will move one level up.'))) {
            removeFolder(folder.id); done(folder.parentId)
          }
        }}><Trash2 size={16} /> {t('Supprimer le dossier', 'Delete folder')}</Button>}
        <Button type="submit" className="ml-auto">{t('Enregistrer', 'Save')}</Button>
      </div>
    </form>
  </Dialog>
}
function NoteLinks({ note, notes, open }: { note: Note; notes: Note[]; open: (id: string) => void }) {
  const t = useCopy()
  const outbound = linkedNotes(note, notes)
  const inbound = notes.filter((other) => other.state !== 'trash' && linkedNotes(other, notes).some(({ id }) => id === note.id))
  const neighbors = [...new Map([...outbound, ...inbound].map((item) => [item.id, item])).values()]
  return <section className="mt-5 rounded-xl border border-line bg-soft p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-display text-2xl">{t('Connexions de la note', 'Note connections')}</h3><Button asChild variant="ghost"><Link to="/graphe?mode=notes"><Network size={16} /> {t('Ouvrir le graphe', 'Open graph')}</Link></Button></div>
    {!!neighbors.length && <svg viewBox="0 0 280 130" aria-hidden="true" className="mx-auto h-32 w-full max-w-xs">
      {neighbors.slice(0, 12).map(({ id }, index, items) => {
        const angle = index / items.length * Math.PI * 2
        const x = 140 + 102 * Math.cos(angle), y = 65 + 46 * Math.sin(angle)
        return <g key={id}><line x1="140" y1="65" x2={x} y2={y} stroke="var(--brand)" strokeOpacity=".45" /><circle cx={x} cy={y} r="5" fill="var(--clay)" /></g>
      })}<circle cx="140" cy="65" r="9" fill="var(--brand)" />
    </svg>}
    {[{ label: t('Liens sortants', 'Outgoing links'), items: outbound }, { label: t('Liens entrants', 'Backlinks'), items: inbound }].map(({ label, items }) => <div key={label} className="mt-2 border-t border-line pt-2"><h4 className="text-sm font-semibold">{label}</h4>{items.length ? items.map((item) => <button key={item.id} onClick={() => open(item.id)} className="flex min-h-11 w-full items-center justify-between gap-2 text-left text-sm text-brand hover:underline"><span className="min-w-0 break-words">{item.title}</span><ArrowRight size={15} className="shrink-0" /></button>) : <p className="mt-1 text-sm text-muted">{t('Aucun lien pour le moment.', 'No links yet.')}</p>}</div>)}
  </section>
}
function MemoryArtwork({ count }: { count: number }) {
  const t = useCopy()
  return <div className="relative min-h-[186px] overflow-hidden border-t border-line bg-tint/55 md:min-h-0 md:border-t-0 md:border-l">
    <svg aria-hidden="true" viewBox="0 0 440 290" preserveAspectRatio="xMidYMid slice" className="pointer-events-none absolute inset-0 size-full">
      <defs>
        <pattern id="sira-paper-grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" stroke="var(--brand)" strokeOpacity=".15" /></pattern>
        <linearGradient id="sira-orbit-paper" x1="0" y1="0" x2="1" y2="1"><stop stopColor="var(--panel)" /><stop offset="1" stopColor="var(--tint)" /></linearGradient>
        <linearGradient id="sira-orbit-clay" x1="0" y1="0" x2="1" y2="1"><stop stopColor="var(--clay-soft)" /><stop offset="1" stopColor="var(--clay)" stopOpacity=".35" /></linearGradient>
      </defs>
      <rect width="440" height="290" fill="url(#sira-paper-grid)" />
      <g transform="translate(225 140) rotate(-28)">
        <ellipse rx="176" ry="67" fill="none" stroke="var(--brand)" strokeOpacity=".28" />
        <ellipse rx="142" ry="54" fill="none" stroke="var(--brand)" strokeOpacity=".28" strokeDasharray="3 5" />
        <ellipse rx="103" ry="48" fill="url(#sira-orbit-paper)" stroke="var(--brand)" strokeOpacity=".65" />
        <ellipse cy="-22" rx="76" ry="37" fill="url(#sira-orbit-clay)" stroke="var(--clay)" strokeOpacity=".60" />
        <ellipse cy="-44" rx="47" ry="23" fill="url(#sira-orbit-paper)" stroke="var(--brand)" strokeOpacity=".65" />
        <circle cx="175" cy="0" r="5" fill="var(--clay)" /><circle cx="-127" cy="40" r="4" fill="var(--brand)" />
      </g>
      <path d="M44 53h20m-10-10v20m312 151h18m-9-9v18" stroke="var(--brand)" strokeOpacity=".5" />
    </svg>
    <div className="absolute top-4 left-4 flex items-center gap-2 rounded-full border border-line bg-panel/85 px-3 py-1.5 text-xs font-semibold text-brand shadow-sm backdrop-blur-md sm:top-5 sm:left-5"><Network size={14} /> {t('Notes liées', 'Linked notes')}</div>
    <Link to="/?view=review" aria-label={t(`Voir les compétences à valider : ${count}`, `Review skills: ${count}`)} className="absolute right-4 bottom-4 flex min-h-11 items-center gap-3 rounded-2xl border border-line bg-panel px-3 py-2 text-ink shadow-[0_8px_30px_-12px_var(--muted)] transition-colors hover:border-brand hover:bg-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:right-6 sm:bottom-5">
      <span className="grid size-9 place-items-center rounded-xl bg-clay-soft text-clay"><ShieldCheck size={18} /></span><div><p className="text-sm font-semibold">{count} {t('à valider', 'to review')}</p><p className="text-sm text-muted">{t('Compétences', 'Skills')}</p></div><ArrowRight size={17} className="text-brand" />
    </Link>
  </div>
}

export function MemoryPage() {
  const [params, setParams] = useSearchParams()
  const { notes, graphNodes, folders, reviews, save, remove, review, locale, loading, error } = useMemory()
  const t = useCopy()
  const privateMode = useMemory((state) => state.privateMode)
  const careerName = useCareer((state) => state.name)
  const careerEmail = useCareer((state) => state.email)
  const first = (careerName || careerEmail.split('@')[0] || 'Utilisateur').split(' ')[0]
  const [query, setQuery] = useState('')
  const [list, setList] = useState(false)
  const [proofOnly, setProofOnly] = useState(false)
  const [editor, setEditor] = useState<Note | null>(null)
  const [folderEditor, setFolderEditor] = useState<Folder | null>(null)
  const [toast, setToast] = useState('')
  const [photoTarget, setPhotoTarget] = useState(false)
  const [photoNote, setPhotoNote] = useState('')
  const [photoData, setPhotoData] = useState('')
  useEffect(() => {
    if (params.get('new') !== '1') return
    setEditor(newNote())
    const next = new URLSearchParams(params)
    next.delete('new')
    setParams(next, { replace: true })
  }, [params, setParams])
  const selected = notes.find(({ id }) => id === params.get('note'))
  const view = params.get('view') ?? ''
  const reviewSection = useRef<HTMLElement>(null)
  useEffect(() => {
    if (view === 'review') { setQuery(''); reviewSection.current?.focus() }
  }, [view])
  const folder = !view ? folders.find(({ id }) => id === params.get('folder')) : undefined
  const path = folder ? folderPath(folder, folders) : []
  const children = folders.filter(({ parentId }) => parentId === folder?.id).sort((a, b) => a.name.localeCompare(b.name, locale))
  const chooseFolder = (id?: string) => { setQuery(''); setProofOnly(false); setParams(id ? { folder: id } : {}) }
  const open = (id?: string) => { const next = new URLSearchParams(params); if (id) next.set('note', id); else next.delete('note'); setParams(next) }
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (selected?.id) heading.current?.focus() }, [selected?.id])
  const create = (group?: Note['group']) => setEditor(newNote(folder?.id, group))
  const matches = (note: Note) => slug([note.title, note.body, note.context, ...note.skills].join(' ')).includes(slug(query))
  const candidates = skillRows(notes, reviews, graphNodes).filter(({ status }) => status === 'pending')
  const inScope = notes.filter((note) => (!folder || note.folderId === folder.id) && (view === 'favorites' ? note.favorite && note.state !== 'trash' : view === 'archive' || view === 'trash' ? note.state === view : note.state === 'active' || note.state === 'draft'))
  const filtered = inScope.filter(matches).filter((note) => !!view || !proofOnly || hasProof(note))
  const noteCount = inScope.length
  const move = (note: Note, state: Note['state'], text: string) => { void save({ ...note, state }); setToast(text); open() }
  const noteCard = (note: Note) => <article key={note.id} className={`${card} ${lift} group flex min-w-0 flex-col p-4`}>
    <div className="mb-2 flex items-center justify-between gap-2"><span className={`grid size-9 place-items-center rounded-lg ${note.state === 'draft' ? 'bg-clay-soft text-clay' : 'bg-tint text-brand'}`}>{note.group === 'project' ? <Layers3 size={17} /> : <FileText size={17} />}</span><button type="button" aria-label={note.favorite ? t('Retirer des favoris', 'Remove from favorites') : t('Ajouter aux favoris', 'Add to favorites')} aria-pressed={note.favorite} onClick={() => { void save({ ...note, favorite: !note.favorite }) }} className="grid size-11 place-items-center rounded-lg text-clay transition-colors hover:bg-clay-soft"><Star size={17} fill={note.favorite ? 'currentColor' : 'none'} /></button></div>
    <button onClick={() => open(note.id)} className="block min-h-11 w-full flex-1 text-left"><h3 className="font-semibold break-words">{note.title}</h3><p className="mt-1 line-clamp-2 text-sm leading-5 break-words text-muted">{privateMode ? t('Contenu masqué dans la liste.', 'Preview hidden.') : note.body || t('Note sans texte', 'Note without text')}</p></button>
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-sm text-muted"><span>{dateLabel(note.updated, locale)}</span>{!folder && note.folderId && <span className="inline-flex min-w-0 items-center gap-1 break-words"><FolderOpen size={14} className="shrink-0" /> {folders.find(({ id }) => id === note.folderId)?.name}</span>}{hasProof(note) && <span className="inline-flex items-center gap-1 text-brand"><ShieldCheck size={14} /> {t('Preuve jointe', 'Evidence attached')}</span>}{note.state === 'draft' && <span className="rounded-full bg-clay-soft px-2 py-1 text-xs font-semibold text-clay">{t('Brouillon', 'Draft')}</span>}</div>
  </article>
  const rows = (items: Note[]) => <div className={`grid gap-3 ${list ? '' : 'sm:grid-cols-2'}`}>{items.map(noteCard)}</div>
  const copy = async () => { try { await navigator.clipboard.writeText(window.location.href); setToast(t('Lien copié.', 'Link copied.')) } catch { setToast(t('Impossible de copier le lien depuis ce navigateur.', 'Could not copy the link from this browser.')) } }
  return <>
    {view ? <Page label={t('Notes & Mémoire', 'Notes & Memory')} title={t(viewTitles[view] || 'Notes & Mémoire', viewTitlesEn[view] || 'Notes & Memory')} text={t('Retrouvez vos notes et les preuves qui les documentent.', 'Find your notes and the evidence behind them.')} /> : !selected && !folder && <section className="relative isolate mb-6 grid overflow-hidden rounded-2xl border border-line bg-soft md:grid-cols-[1.35fr_1fr] motion-safe:animate-sira-arrive">
      <div className="relative p-5 sm:p-8"><p className="mb-3 flex items-center gap-2 text-sm font-semibold text-clay"><span className="size-1.5 rounded-full bg-clay" /> {t('Votre carnet personnel', 'Your personal notebook')}</p><h1 className="font-display text-[clamp(2.85rem,5.7vw,6rem)] leading-[.94] tracking-[-.05em] text-balance">{t('Notes & Mémoire', 'Notes & Memory')}<span className="text-clay">.</span></h1><p className="mt-3 max-w-md text-sm leading-6 text-muted">{t(`Bonjour, ${first}. Notez une idée sur le vif ou documentez un projet avec ses preuves.`, `Hi, ${first}. Capture a quick idea or document a project with its evidence.`)}</p>
      <div className="mt-5 flex flex-wrap gap-2"><Button onClick={() => create()}><Plus size={17} /> {t('Nouvelle note', 'New note')}</Button><Button onClick={() => create('experience')} variant="outline"><Plus size={17} /> {t('Note structurée', 'Structured note')}</Button></div></div>
      <MemoryArtwork count={candidates.length} />
    </section>}
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(190px,220px)_minmax(0,1fr)]">
    <aside className={`${card} min-w-0 bg-soft p-3`} aria-label={t('Explorateur de notes', 'Note explorer')}>
      <div className="flex items-center justify-between gap-1 border-b border-line pb-2"><h2 className="pl-1 text-sm font-bold tracking-wider text-clay uppercase">{t('Explorateur', 'Explorer')}</h2><Button variant="ghost" className="w-11 px-0" aria-label={t('Nouveau dossier', 'New folder')} title={t('Nouveau dossier', 'New folder')} onClick={() => setFolderEditor({ id: crypto.randomUUID(), name: '', parentId: folder?.id })}><FolderPlus size={19} /></Button></div>
      <div className="mt-2 max-h-52 overflow-auto lg:max-h-[55vh]">
        <button aria-current={!folder && !view && !selected ? 'page' : undefined} onClick={() => chooseFolder()} className={`flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-left text-sm font-semibold hover:bg-tint ${!folder && !view && !selected ? 'bg-tint text-brand' : ''}`}><Layers3 size={16} /> {t('Toutes les notes', 'All notes')}</button>
        {path.map((item, i) => <button key={item.id} aria-current={item.id === folder?.id ? 'page' : undefined} onClick={() => chooseFolder(item.id)} className={`flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-tint ${item.id === folder?.id ? 'bg-tint font-semibold text-brand' : ''}`}><ChevronRight size={15} className="shrink-0" style={{ marginLeft: Math.min(i, 3) * 6 }} /><span className="min-w-0 break-words">{item.name}</span></button>)}
        {children.map((item) => <button key={item.id} onClick={() => chooseFolder(item.id)} className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-tint"><FolderOpen size={16} className={`shrink-0 text-brand ${folder ? 'ml-3' : ''}`} /><span className="min-w-0 break-words">{item.name}</span></button>)}
      </div>
      {folders.length === 0 && <p className="px-2 pt-2 text-sm text-muted">{t('Créez un dossier pour organiser vos notes.', 'Create a folder to organize your notes.')}</p>}
      <div className="mt-3 space-y-1 border-t border-line pt-2"><Button variant="ghost" onClick={() => create()} className="w-full justify-start px-2"><Plus size={17} /> {t('Nouvelle note', 'New note')}</Button><Button asChild variant="ghost" className="w-full justify-start px-2"><Link to="/graphe?mode=notes"><Network size={17} /> {t('Graphe des notes', 'Note graph')}</Link></Button></div>
    </aside>
    <div className="min-w-0">
    {folder && !selected && <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h1 className="min-w-0 font-display text-4xl break-words">{folder.name}</h1><Button variant="outline" onClick={() => setFolderEditor(folder)}>{t('Gérer le dossier', 'Manage folder')}</Button></div>}
    {selected ? <article className={`${card} p-4 sm:p-6`}>
      <div className="flex flex-wrap justify-between gap-2 border-b border-line pb-3"><Button variant="ghost" onClick={() => open()}><ChevronRight size={16} className="rotate-180" />{t('Retour aux notes', 'Back to notes')}</Button><Button variant="ghost" onClick={copy}><Share2 size={16} />{t('Copier le lien', 'Copy link')}</Button></div>
      <Toast text={toast} />
      <header className="my-5"><p className="text-sm font-semibold text-clay">{t(noteGroups[selected.group], groupTitlesEn[selected.group])}{selected.context && ` · ${selected.context}`}{selected.folderId && ` · ${folders.find(({ id }) => id === selected.folderId)?.name ?? ''}`}</p><h1 ref={heading} tabIndex={-1} className="mt-2 font-display text-4xl break-words sm:text-5xl">{selected.title}</h1></header>
      <p className="mb-5 text-sm leading-7 break-words whitespace-pre-wrap">{selected.body ? selected.body.split(wikiPattern).map((part, i) => {
        if (i % 2 === 0) return part
        const target = selected.state !== 'trash' && resolveNoteLink(part, selected, notes)
        return target ? <button key={i} onClick={() => open(target.id)} className="inline-flex min-h-11 items-center text-left font-semibold text-brand underline">{part}</button> : <span key={i} className="text-clay">{`[[${part}]]`}</span>
      }) : t('Aucun texte.', 'No text yet.')}</p>
      {(selected.group !== 'simple' || hasProof(selected)) && <Evidence key={selected.id} note={selected} />}
      {!!(selected.skills.length || selected.tags.length) && <div className="my-3 flex flex-wrap gap-2">{[...selected.skills, ...selected.tags].map((label, i) => <span className="rounded-full bg-tint px-2 py-1 text-xs text-brand" key={`${label}-${i}`}>{label}</span>)}</div>}
      <div className="flex flex-wrap gap-2">{selected.state === 'trash' ? <><Button onClick={() => move(selected, 'active', t('Note restaurée.', 'Note restored.'))}>{t('Restaurer', 'Restore')}</Button><Button variant="outline" onClick={() => { if (window.confirm(t('Supprimer définitivement cette note ?', 'Permanently delete this note?'))) { remove(selected.id); open(); setToast(t('Note supprimée.', 'Note deleted.')) } }}>{t('Supprimer définitivement', 'Delete permanently')}</Button></> : <><Button onClick={() => setEditor(selected)}>{t('Modifier', 'Edit')}</Button><Button variant="outline" onClick={() => move(selected, selected.state === 'archive' ? 'active' : 'archive', selected.state === 'archive' ? t('Note désarchivée.', 'Note unarchived.') : t('Note archivée.', 'Note archived.'))}><Archive size={16} /> {selected.state === 'archive' ? t('Désarchiver', 'Unarchive') : t('Archiver', 'Archive')}</Button><Button variant="ghost" onClick={() => move(selected, 'trash', t('Note déplacée dans la corbeille.', 'Note moved to trash.'))}><Trash2 size={16} /> {t('Corbeille', 'Move to trash')}</Button></>}</div>
      {selected.state !== 'trash' && <NoteLinks note={selected} notes={notes} open={open} />}
    </article> : <>
    <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
      <div className="flex flex-wrap items-center gap-2">
        {!view && <><Button variant={proofOnly ? 'ghost' : 'outline'} aria-pressed={!proofOnly} onClick={() => setProofOnly(false)}>{t('Toutes les notes', 'All notes')} <span className="text-sm text-muted">{noteCount}</span></Button><Button variant={proofOnly ? 'outline' : 'ghost'} aria-pressed={proofOnly} onClick={() => setProofOnly(true)}><ShieldCheck size={16} /> {t('Avec preuve', 'With evidence')}</Button></>}
      </div><div className="flex flex-wrap items-center gap-1"><Button variant="ghost" onClick={copy}><Share2 size={16} /> {t('Copier le lien', 'Copy link')}</Button><Button variant="outline" className="w-11 px-0" aria-label={list ? t('Afficher en grille', 'Show as grid') : t('Afficher en liste', 'Show as list')} aria-pressed={list} onClick={() => setList(!list)}>{list ? <Grid2X2 size={17} /> : <List size={17} />}</Button></div>
    </div>
    <div className={`grid items-start gap-6 ${folder ? '' : 'min-[1550px]:grid-cols-[minmax(0,1fr)_260px]'}`}>
      <div className="min-w-0 space-y-7">
        <section><label className="relative block"><Search size={18} className="pointer-events-none absolute top-3.5 left-3 text-muted" /><input aria-label={t('Rechercher dans les notes', 'Search notes')} className={`${input} pl-10 transition-colors focus:border-brand`} placeholder={t('Rechercher une note, un projet ou une compétence…', 'Search for a note, project or skill…')} value={query} onChange={(e) => setQuery(e.target.value)} /></label>{error && <p role="alert" className="mt-3 rounded-lg border border-line bg-clay-soft px-3 py-2 text-sm text-clay">{error}</p>}{loading && <div aria-busy="true" className="mt-3 h-14 animate-pulse rounded-lg bg-soft" />}<Toast text={toast} /></section>
        {view === 'review' ? <section ref={reviewSection} tabIndex={-1} aria-label={t('Compétences à valider', 'Skills to review')} className="space-y-3">{candidates.length ? candidates.filter(({ note, label }) => (note ? matches(note) : false) || slug(label).includes(slug(query))).map(({ label, note }) => <div className={`${card} flex flex-wrap items-center justify-between gap-2 p-4`} key={label}><button className="min-h-11 text-left text-sm" onClick={() => note && open(note.id)}><strong className="block">{label}</strong><span className="text-muted">{note?.title ?? ''}</span></button><div className="flex gap-2"><Button onClick={() => { if (note) { void review(note, label, 'confirmed'); setToast(t('Compétence confirmée et ajoutée à votre graphe.', 'Skill confirmed and added to your graph.')) } }}>{t('Valider', 'Confirm')}</Button><Button variant="outline" onClick={() => { if (note) void review(note, label, 'ignored') }}>{t('Ignorer', 'Dismiss')}</Button></div></div>) : <Empty title={t('Tout est à jour.', 'All caught up.')} />}</section>
          : view ? filtered.length ? rows(filtered) : <Empty title={t('Aucune note ici pour le moment.', 'No notes here yet.')}><Link to="/" className="text-brand underline">{t('Retour aux notes', 'Back to notes')}</Link></Empty>
          : (query || proofOnly) && !filtered.length ? <Empty title={t('Aucun résultat.', 'No results.')}><Button variant="ghost" onClick={() => { setQuery(''); setProofOnly(false) }}>{t('Réinitialiser les filtres', 'Reset filters')}</Button></Empty>
          : <>{(Object.entries(noteGroups) as [Note['group'], string][]).map(([id, name]) => {
            const items = filtered.filter((note) => note.group === id && note.state === 'active')
            if (!items.length && (id !== 'simple' || query || proofOnly)) return null
            return <section key={id} className="space-y-3"><div className="flex items-baseline justify-between gap-4 border-b border-line pb-2"><h2 className="font-display text-[30px] leading-tight tracking-tight">{t(name, groupTitlesEn[id])}</h2><span className="text-sm font-medium text-muted">{items.length}</span></div>{items.length ? rows(items) : <Empty title={t('Une idée à noter ?', 'An idea to capture?')}><Button variant="outline" onClick={() => create()}><Plus size={16} /> {t('Écrire une note libre', 'Write a quick note')}</Button></Empty>}</section>
          })}{!proofOnly && filtered.some(({ state }) => state === 'draft') && <section className="space-y-3"><div className="border-b border-line pb-2"><h2 className="font-display text-[30px] tracking-tight">{t('Brouillons', 'Drafts')}</h2></div>{rows(filtered.filter(({ state }) => state === 'draft'))}</section>}</>}
      </div>
      {!folder && <aside aria-label={t('Analyse des preuves', 'Evidence review')} className="space-y-4">
        <section className={`${card} p-4`}><div className="mb-3 flex items-center gap-2 text-brand"><ShieldCheck size={19} /><h2 className="font-display text-[25px] text-ink">{t('Analyse des preuves', 'Evidence review')}</h2></div><p className="text-sm text-muted">{candidates.length} {t(candidates.length === 1 ? 'compétence à valider' : 'compétences à valider', candidates.length === 1 ? 'skill to review' : 'skills to review')}</p><div className="mt-3 divide-y divide-line">{candidates.slice(0, 3).map(({ note, label }) => <div className="py-3" key={label}><button onClick={() => note && open(note.id)} className="min-h-11 text-left text-sm"><strong>{label}</strong><span className="block text-muted">{note?.proof || t('Preuve jointe', 'Evidence attached')}</span></button><div className="flex flex-wrap gap-1"><Button variant="outline" onClick={() => { if (note) { void review(note, label, 'confirmed'); setToast(t('Compétence confirmée et ajoutée à votre graphe.', 'Skill confirmed and added to your graph.')) } }}>{t('Valider', 'Confirm')}</Button><Button variant="ghost" onClick={() => { if (note) { void review(note, label, 'ignored'); setToast(t('Suggestion ignorée.', 'Suggestion dismissed.')) } }}>{t('Ignorer', 'Dismiss')}</Button></div></div>)}</div><Button asChild variant="ghost" className="px-0"><Link to="/competences">{t('Toutes les compétences', 'All skills')} <ArrowRight size={15} /></Link></Button></section>
        <Button variant="outline" className="w-full" onClick={() => { setPhotoData(''); setPhotoNote(notes.find((note) => note.state === 'active')?.id ?? ''); setPhotoTarget(true) }}><ImagePlus size={18} /> {t('Ajouter une photo', 'Add a photo')}</Button>
      </aside>}
    </div>
    </>}
    </div></div>
    {folderEditor && <FolderEditor folder={folderEditor} close={() => setFolderEditor(null)} done={(id) => { setFolderEditor(null); chooseFolder(id) }} />}
    {editor && <NoteEditor key={editor.id || 'new'} note={editor} close={() => setEditor(null)} done={(savedId) => { setEditor(null); if (savedId) open(savedId); setToast(t('Note enregistrée dans Amplify.', 'Note saved in Amplify.')) }} />}
    {photoTarget && <Dialog title="Joindre une photo" close={() => setPhotoTarget(false)}><div className="space-y-3"><label className="block text-sm">Note associée<select value={photoNote} onChange={(e) => setPhotoNote(e.target.value)} className={`${input} mt-1`}><option value="">Choisir une note</option>{notes.filter(({ state }) => state !== 'trash').map(({ id, title }) => <option key={id} value={id}>{title}</option>)}</select></label><LocalImageInput label="Image de preuve" value={photoData} change={setPhotoData} /><Button disabled={!photoNote || !photoData} onClick={() => { const note = notes.find(({ id }) => id === photoNote); if (note) void save({ ...note, photo: photoData }); setPhotoTarget(false); setToast('Photo ajoutée à la note.') }}>Joindre à la note</Button></div></Dialog>}
  </>
}

export function SkillsPage() {
  const { notes, graphNodes, validationItems, reviews, review, confirmValidationItem, rejectValidationItem, error, loading } = useMemory()
  const [query, setQuery] = useState('')
  const [scope, setScope] = useState('')
  const [stack, setStack] = useState(false)
  const [toast, setToast] = useState('')
  const rows = skillRows(notes, reviews, graphNodes)
  const pendingQueue = validationItems.filter((item) => item.status === 'pending')
  const total = rows.filter(({ status }) => status === 'confirmed').length
  const categories = [...new Set(rows.map(({ context }) => context || 'Sans catégorie'))]
  const columns = [{ id: 'confirmed', label: 'Compétences confirmées' }, { id: 'pending', label: 'À valider' }, { id: 'suggested', label: 'Suggestions' }] as const
  return <><Page label="Ma carrière" title="Mes compétences" text="Retrouvez les compétences confirmées dans votre graphe Amplify (GraphNode), les entités en attente (ValidationQueueItem) et les suggestions extraites de vos preuves (Proof)." actions={<Button variant="outline" aria-pressed={stack} onClick={() => setStack(!stack)}>{stack ? <Grid2X2 size={17} /> : <List size={17} />}{stack ? 'Vue colonnes' : 'Vue liste'}</Button>} />
    {error && <p role="alert" className="mb-4 rounded-lg border border-line bg-clay-soft px-4 py-3 text-sm text-clay">{error}</p>}
    {loading && <div aria-busy="true" className="mb-4 h-16 animate-pulse rounded-xl bg-soft" />}
    <section className="mb-5 grid gap-3 sm:grid-cols-[1.35fr_1fr_1fr] motion-safe:animate-sira-arrive" aria-label="Synthèse des compétences">
      <div className="rounded-xl border border-line bg-tint p-4 sm:p-5"><p className="flex items-center gap-2 text-sm font-semibold text-brand"><ShieldCheck size={17} /> Confirmées</p><p className="mt-2 font-display text-5xl leading-none tabular-nums">{total} <span className="text-2xl text-brand">/ {rows.length}</span></p><progress aria-label="Progression des compétences confirmées" value={total} max={rows.length || 1} className="mt-3 block h-2 w-full overflow-hidden rounded-full accent-brand" /></div>
      <div className="rounded-xl border border-line bg-clay-soft p-4 sm:p-5"><p className="text-sm font-semibold text-clay">À valider</p><p className="mt-2 font-display text-5xl leading-none tabular-nums">{rows.filter(({ status }) => status === 'pending').length + pendingQueue.length}</p></div>
      <div className="rounded-xl border border-line bg-soft p-4 sm:p-5"><p className="text-sm font-semibold text-muted">Suggestions</p><p className="mt-2 font-display text-5xl leading-none tabular-nums">{rows.filter(({ status }) => status === 'suggested').length}</p></div>
    </section>
    {pendingQueue.length > 0 && <section className={`${card} mb-5 p-4`}>
      <h2 className="font-display text-2xl">File de validation Amplify ({pendingQueue.length})</h2>
      <div className="mt-3 divide-y divide-line">{pendingQueue.map((item) => <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
        <div><strong>{item.value}</strong><p className="text-muted">{item.entityType} · Confiance {Math.round((item.confidence ?? 0) * 100)} %</p>{item.sourceExcerpt && <p className="mt-1 text-xs text-muted">{item.sourceExcerpt}</p>}</div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => { void confirmValidationItem(item); setToast(`« ${item.value} » confirmé dans GraphNode.`) }}>Valider</Button>
          <Button variant="ghost" onClick={() => { void rejectValidationItem(item); setToast(`« ${item.value} » rejeté.`) }}>Rejeter</Button>
        </div>
      </div>)}</div>
    </section>}
    <div className="mb-5 flex flex-wrap gap-2"><input aria-label="Rechercher une compétence" placeholder="Rechercher une compétence…" value={query} onChange={(e) => setQuery(e.target.value)} className={`${input} sm:max-w-sm`} /><select value={scope} onChange={(e) => setScope(e.target.value)} className={`${input} sm:w-auto`} aria-label="Catégorie"><option value="">Toutes les catégories</option>{categories.map((item) => <option key={item}>{item}</option>)}</select></div>
    <div className="mb-4"><Toast text={toast} /></div><div className={`grid gap-4 ${stack ? '' : 'lg:grid-cols-3'}`}>{columns.map(({ id, label }) => {
      const items = rows.filter(({ status, context, label }) => status === id && (!scope || (context || 'Sans catégorie') === scope) && slug(label).includes(slug(query)))
      return <section key={id} className="rounded-xl bg-soft p-3"><h2 className="mb-3 flex items-center justify-between gap-2 text-sm font-semibold">{label} <span className="text-muted">{items.length}</span></h2><div className={`grid gap-2 ${stack ? 'sm:grid-cols-2' : ''}`}>{items.length ? items.map(({ note, label, status }) => <article key={label} className={`${card} min-w-0 p-3`}><span className={pill(status)}>{statusLabel[status]}</span><h3 className="mt-2 font-semibold">{label}</h3>{note && <Link to={`/?note=${note.id}`} className="inline-flex min-h-11 items-center gap-1 text-sm text-brand">{note.title} <ArrowUpRight size={14} /></Link>}{status === 'pending' && note && <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => { void review(note, label, 'confirmed'); setToast(`« ${label} » est maintenant confirmé dans GraphNode.`) }}>Valider</Button><Button variant="ghost" onClick={() => { void review(note, label, 'ignored'); setToast('Suggestion ignorée.') }}>Ignorer</Button></div>}{status === 'suggested' && <p className="text-sm text-muted">Joignez une preuve à la note pour la valider.</p>}</article>) : <p className="p-2 text-sm text-muted">Aucune compétence pour ce filtre.</p>}</div></section>
    })}</div></>
}

type DiagnosticKeyword = { keyword: string; status: 'proven' | 'to_confirm' | 'missing'; supportingProofTitles?: string[] }
type SavedDiagnostic = { id: string; offerText: string; keywords: DiagnosticKeyword[]; createdAt?: string | null }

function parseDiagnosticKeywords(raw: unknown): DiagnosticKeyword[] {
  const parsed = typeof raw === 'string' ? (() => { try { return JSON.parse(raw) } catch { return [] } })() : raw
  if (!Array.isArray(parsed)) return []
  return parsed.filter((item): item is DiagnosticKeyword => Boolean(item && typeof item === 'object' && 'keyword' in item))
}

export function OfferPage() {
  const { notes, graphNodes, reviews } = useMemory()
  const [offer, setOffer] = useState('')
  const [report, setReport] = useState<DiagnosticKeyword[] | null>(null)
  const [history, setHistory] = useState<SavedDiagnostic[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const rows = skillRows(notes, reviews, graphNodes)

  useEffect(() => {
    if (!isDataConfigured) return
    let active = true
    const loadHistory = async () => {
      try {
        const { data } = await client.models.OfferDiagnostic.list({ limit: 20 })
        if (!active || !data) return
        setHistory(
          data
            .map((row) => ({
              id: row.id,
              offerText: row.offerText,
              keywords: parseDiagnosticKeywords(row.keywords),
              createdAt: row.createdAt,
            }))
            .sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? '')),
        )
      } catch {
        // Silencieux si la liste est indisponible.
      }
    }
    void loadHistory()
    return () => { active = false }
  }, [])

  const analyze = async () => {
    if (!offer.trim()) return
    if (!isDataConfigured) {
      setError(DATA_NOT_CONFIGURED_MESSAGE)
      return
    }
    setBusy(true)
    setError('')
    try {
      const { data, errors } = await client.mutations.runDiagnostic({ offerText: offer.trim() })
      if (errors?.length) throw new Error(errors[0].message)
      const keywords = parseDiagnosticKeywords(data?.keywords)
      setReport(keywords)
      if (data?.id) {
        setHistory((prev) => [{ id: data.id, offerText: data.offerText, keywords, createdAt: data.createdAt }, ...prev.filter((d) => d.id !== data.id)])
      }
    } catch (err) {
      setError(formatAmplifyError(err, 'Impossible d’exécuter l’analyse d’offre via Amplify.'))
    } finally {
      setBusy(false)
    }
  }

  const mapStatus = (status: DiagnosticKeyword['status']): Status =>
    status === 'proven' ? 'confirmed' : status === 'to_confirm' ? 'pending' : 'missing'

  const classified = (report ?? []).map((kw) => {
    const item = rows.find((row) => slug(row.label) === slug(kw.keyword))
    return {
      label: kw.keyword,
      item,
      proofTitles: kw.supportingProofTitles ?? [],
      status: mapStatus(kw.status),
    }
  })

  return <><Page label="Candidatures" title="Analyse d’offre" text="Comparez les compétences attendues aux preuves de votre graphe AWS Amplify (mutation runDiagnostic / modèle OfferDiagnostic)." />
    <section className={`${card} mb-6 space-y-3 p-4 sm:p-5`}><label className="block text-sm font-semibold">Description du poste<textarea value={offer} rows={5} onChange={(e) => setOffer(e.target.value)} className={`${input} mt-2`} placeholder="Collez une offre ou une liste de compétences…" /></label><div className="flex flex-wrap gap-2"><Button onClick={() => { void analyze() }} disabled={!offer.trim() || busy}><ClipboardList size={17} /> {busy ? 'Analyse…' : 'Analyser'}</Button><label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border border-line px-3 text-sm focus-within:outline-2">{busy ? 'Lecture…' : 'Importer PDF ou Word'}<input className="sr-only" type="file" accept=".pdf,.docx,.txt" disabled={busy} onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; setBusy(true); setError(''); try { const text = await readResume(file); if (!text.trim()) throw new Error(); setOffer(text); setReport(null) } catch { setError('Lecture impossible. Vérifiez que le fichier contient du texte sélectionnable.') } finally { setBusy(false) } }} /></label></div>{error && <p role="alert" className="text-sm text-clay">{error}</p>}</section>
    {busy ? <div aria-busy="true" aria-label="Analyse en cours" className="grid gap-3 sm:grid-cols-3">{[1, 2, 3].map((key) => <div className="h-28 animate-pulse rounded-xl bg-soft" key={key} />)}</div> : !report ? <Empty title="Le rapport apparaîtra ici.">Collez une offre d’emploi et lancez l’analyse pour interroger votre graphe de preuves.</Empty> : report.length ? <div className="grid gap-4 lg:grid-cols-3" aria-live="polite">{(['confirmed', 'pending', 'missing'] as const).map((status) => <section className={`${card} p-4`} key={status}><h2 className="font-display text-2xl">{status === 'confirmed' ? 'Compétences prouvées' : status === 'pending' ? 'À confirmer' : 'Compétences manquantes'}</h2><div className="mt-3 space-y-2">{classified.filter((row) => row.status === status).map(({ label, item, proofTitles }) => <div key={label} className="rounded-lg bg-soft p-3"><span className={pill(status)}>{statusLabel[status]}</span><p className="mt-2 text-sm font-semibold">{label}</p>{proofTitles.length > 0 && <p className="mt-1 text-xs text-muted">{proofTitles.join(', ')}</p>}{item?.note && <><Link className="inline-flex min-h-11 items-center gap-1 text-sm text-brand" to={`/?note=${item.note.id}`}>{item.note.proof || item.note.title} <ArrowUpRight size={14} /></Link>{safeLink(item.note.url) && <a href={safeLink(item.note.url)} target="_blank" rel="noreferrer" className="block min-h-11 text-sm text-brand underline">Ouvrir la source</a>}</>}</div>)}{!classified.some((row) => row.status === status) && <p className="text-sm text-muted">Aucun résultat dans cette catégorie.</p>}</div></section>)}</div> : <Empty title="Aucun terme reconnu.">Le moteur n’a identifié aucun mot-clé connu dans cette offre.</Empty>}
    {history.length > 0 && <section className={`${card} mt-6 p-4`}>
      <h2 className="font-display text-2xl">Analyses récentes ({history.length})</h2>
      <ul className="mt-3 divide-y divide-line">{history.slice(0, 5).map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><span className="min-w-0 flex-1 truncate">{item.offerText}</span><Button variant="ghost" onClick={() => { setOffer(item.offerText); setReport(item.keywords) }}>Voir</Button></li>)}</ul>
    </section>}
  </>
}

type NodeType = 'Note' | 'Preuve' | 'Compétence' | 'Client' | 'Technologie' | 'Formation' | 'Projet' | 'Expérience'
type Node = { id: string; label: string; kind: NodeType; notes: string[]; x?: number; y?: number }
const nodeTypes: NodeType[] = ['Note', 'Projet', 'Expérience', 'Compétence', 'Preuve', 'Client', 'Technologie', 'Formation']
const colorFor = (kind: NodeType) => kind === 'Preuve' || kind === 'Client' ? 'var(--clay)' : kind === 'Formation' || kind === 'Technologie' || kind === 'Note' ? 'var(--muted)' : 'var(--brand)'
export function JourneyPage() {
  const notes = useMemory((s) => s.notes)
  const graphNodes = useMemory((s) => s.graphNodes)
  const graphEdges = useMemory((s) => s.graphEdges)
  const t = useCopy()
  const [params, setParams] = useSearchParams()
  const notesOnly = params.get('mode') === 'notes'
  const [query, setQuery] = useState('')
  const [type, setType] = useState('')
  const [selection, setSelection] = useState('')
  const [view, setView] = useState({ x: 0, y: 0, scale: 1 })
  const down = useRef<{ x: number; y: number; vx: number; vy: number; ratio: number } | null>(null)
  const graph = useMemo(() => {
    const map = new Map<string, Node>()
    const links: { source: string; target: string }[] = []
    const attach = (note: Note, kind: NodeType, label: string) => {
      if (!label.trim()) return
      const id = `${kind}:${slug(label)}`
      const existing = map.get(id)
      if (existing && !existing.notes.includes(note.id)) existing.notes.push(note.id)
      if (!existing) map.set(id, { id, kind, label, notes: [note.id] })
      if (!links.some((edge) => edge.source === note.id && edge.target === id)) links.push({ source: note.id, target: id })
    }
    const available = notes.filter((note) => note.state !== 'trash')
    available.forEach((note) => {
      map.set(note.id, { id: note.id, label: note.title, kind: 'Note', notes: [note.id] })
      if (notesOnly || note.state === 'draft') return
      if (note.group !== 'simple') attach(note, note.group === 'project' ? 'Projet' : 'Expérience', note.context || note.title)
      if (hasProof(note)) attach(note, 'Preuve', note.proof || 'Pièce jointe')
      note.skills.forEach((skill) => attach(note, 'Compétence', skill))
      note.tags.forEach((tag) => { const [key, ...label] = tag.split(':'); const kind = (['Client', 'Technologie', 'Formation'] as const).find((item) => slug(item) === slug(key)); if (kind) attach(note, kind, label.join(':').trim()) })
    })
    if (!notesOnly) {
      const nodeTypeMap: Record<string, NodeType> = {
        Skill: 'Compétence',
        Project: 'Projet',
        Experience: 'Expérience',
        Training: 'Formation',
        ProofRef: 'Preuve',
        Client: 'Client',
        Technology: 'Technologie',
      }
      for (const gn of graphNodes) {
        const mappedKind = nodeTypeMap[gn.type ?? ''] ?? 'Compétence'
        const props = parseJsonObject(gn.properties)
        const label = gn.label || String(props.title ?? 'Nœud')
        const linked = gn.sourceProofId && map.has(gn.sourceProofId) ? [gn.sourceProofId] : []
        if (!map.has(gn.id)) map.set(gn.id, { id: gn.id, kind: mappedKind, label, notes: linked })
        if (linked.length && !links.some((edge) => edge.source === linked[0] && edge.target === gn.id)) {
          links.push({ source: linked[0], target: gn.id })
        }
      }
      for (const ge of graphEdges) {
        if (map.has(ge.sourceNodeId) && map.has(ge.targetNodeId)) {
          if (!links.some((edge) => edge.source === ge.sourceNodeId && edge.target === ge.targetNodeId)) {
            links.push({ source: ge.sourceNodeId, target: ge.targetNodeId })
          }
        }
      }
    }
    const seen = new Set<string>()
    available.forEach((note) => linkedNotes(note, available).forEach((target) => {
      const key = [note.id, target.id].sort().join(':')
      if (!seen.has(key)) { seen.add(key); links.push({ source: note.id, target: target.id }) }
    }))
    const nodes = Array.from(map.values())
    forceSimulation(nodes).force('center', forceCenter(390, 245)).force('charge', forceManyBody().strength(-95)).force('collide', forceCollide(23)).force('link', forceLink<Node, { source: string; target: string }>(links.map((l) => ({ ...l }))).id((node) => node.id).distance(92)).stop().tick(200)
    const span = Math.max(1, ...nodes.map(({ x, y }) => Math.max(Math.abs((x ?? 390) - 390) / 280, Math.abs((y ?? 245) - 245) / 190)))
    nodes.forEach((node) => { node.x = 390 + ((node.x ?? 390) - 390) / span; node.y = 245 + ((node.y ?? 245) - 245) / span })
    return { nodes, links, map }
  }, [notes, graphNodes, graphEdges, notesOnly])
  const visible = graph.nodes.filter((node) => (!type || node.kind === type) && slug(node.label).includes(slug(query)))
  const highlight = new Set(visible.map(({ id }) => id))
  const selected = graph.map.get(selection)
  const zoom = (delta: number) => setView(({ scale, x, y }) => { const next = Math.max(.65, Math.min(2.7, scale + delta)); return { scale: next, x: 390 - ((390 - x) * next / scale), y: 245 - ((245 - y) * next / scale) } })
  const announce = t(`${visible.length} élément${visible.length === 1 ? '' : 's'}`, `${visible.length} item${visible.length === 1 ? '' : 's'}`)
  const labelType = (kind: NodeType) => t(kind, ({ Note: 'Note', Projet: 'Project', Expérience: 'Experience', Compétence: 'Skill', Preuve: 'Evidence', Client: 'Client', Technologie: 'Technology', Formation: 'Training' })[kind])
  const changeMode = (only: boolean) => {
    if (only === notesOnly) return
    setType(''); setSelection(''); setView({ x: 0, y: 0, scale: 1 }); setParams(only ? { mode: 'notes' } : {})
  }
  return <><Page label={t('Cartographie', 'Connections')} title={notesOnly ? t('Graphe des notes', 'Note graph') : t('Mon parcours', 'My journey')} text={notesOnly ? t('Chaque point est une note. Les liens [[Titre de la note]] tracés dans vos textes relient les points.', 'Every dot is a note. Links written as [[Note title]] connect the dots.') : t('Suivez les liens entre vos notes, vos projets et les compétences que vous pouvez documenter.', 'Follow the links between your notes, projects and the skills you can document.')} />
    <div className="mb-4 flex flex-wrap gap-2"><Button variant={notesOnly ? 'default' : 'outline'} aria-pressed={notesOnly} onClick={() => changeMode(true)}><Network size={17} /> {t('Notes seules', 'Notes only')}</Button><Button variant={!notesOnly ? 'default' : 'outline'} aria-pressed={!notesOnly} onClick={() => changeMode(false)}><Layers3 size={17} /> {t('Parcours complet', 'Full journey')}</Button></div>
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px] motion-safe:animate-sira-arrive">
      <section className={`${card} min-w-0 overflow-hidden`}><div className="flex flex-wrap items-center gap-2 border-b border-line p-3"><input aria-label={t('Rechercher un nœud', 'Find a node')} className={`${input} sm:max-w-60`} placeholder={t('Chercher dans le graphe…', 'Search the graph…')} value={query} onChange={(e) => setQuery(e.target.value)} />{!notesOnly && <select aria-label={t('Type de nœud', 'Node type')} className={`${input} sm:w-auto`} value={type} onChange={(e) => setType(e.target.value)}><option value="">{t('Toutes les catégories', 'All categories')}</option>{nodeTypes.map((kind) => <option key={kind} value={kind}>{labelType(kind)}</option>)}</select>}<div className="flex gap-1 sm:ml-auto">{([[-.2, t('Réduire', 'Zoom out'), Minus], [.2, t('Agrandir', 'Zoom in'), Plus], [0, t('Recentrer', 'Reset view'), Maximize]] as const).map(([delta, label, Control]) => <Button key={label} aria-label={label} variant="ghost" className="w-11 px-0" onClick={() => delta ? zoom(delta) : setView({ x: 0, y: 0, scale: 1 })}><Control size={17} /></Button>)}</div></div>
        {graph.nodes.length ? <svg viewBox="0 0 780 490" aria-label="Graphe de carrière ; une liste de nœuds accessible se trouve à côté." className="block min-h-56 w-full touch-none cursor-grab bg-soft active:cursor-grabbing" onPointerDown={(e) => { if ((e.target as Element).closest('[data-node]')) return; down.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, ratio: 780 / Math.max(1, e.currentTarget.clientWidth) }; e.currentTarget.setPointerCapture(e.pointerId) }} onPointerMove={(e) => { const origin = down.current; if (origin) setView((v) => ({ ...v, x: origin.vx + (e.clientX - origin.x) * origin.ratio, y: origin.vy + (e.clientY - origin.y) * origin.ratio })) }} onPointerUp={() => { down.current = null }} onPointerCancel={() => { down.current = null }}>
          <defs><radialGradient id="memory-stage"><stop stopColor="var(--tint)" /><stop offset="1" stopColor="var(--soft)" /></radialGradient><pattern id="memory-dot" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1.15" fill="var(--muted)" opacity=".36" /></pattern></defs><rect width="780" height="490" fill="url(#memory-stage)" /><rect width="780" height="490" fill="url(#memory-dot)" />
          <g transform={`translate(${view.x},${view.y}) scale(${view.scale})`}>{graph.links.map(({ source, target }) => { const a = graph.map.get(source)!, b = graph.map.get(target)!; return <line key={`${source}:${target}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--muted)" strokeOpacity={selection === source || selection === target ? .75 : .23} /> })}{graph.nodes.map((node) => <g key={node.id} data-node="true" role="button" tabIndex={highlight.has(node.id) ? 0 : -1} aria-label={`${node.kind} : ${node.label}`} aria-pressed={node.id === selection} onClick={() => setSelection(node.id)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelection(node.id) } }} className="cursor-pointer" transform={`translate(${node.x},${node.y})`} opacity={highlight.has(node.id) ? 1 : .17}><circle r={22} fill="transparent" /><circle r={node.id === selection ? 13 : node.kind === 'Note' ? 10 : 7} fill={colorFor(node.kind)} stroke="var(--panel)" strokeWidth="2" />{(node.kind === 'Note' || node.id === selection || query) && <text textAnchor="middle" y="25" fontSize="14" fill="var(--ink)" stroke="var(--soft)" strokeWidth="4" paintOrder="stroke">{node.label.length > 25 ? `${node.label.slice(0, 24)}…` : node.label}</text>}</g>)}</g>
        </svg> : <Empty title={t('Aucun lien à explorer', 'No links to explore')}><Link className="text-brand underline" to="/?new=1">{t('Créer une note', 'Create a note')}</Link></Empty>}
        <div className="flex flex-wrap gap-x-4 gap-y-2 border-t border-line p-3 text-sm text-muted">{(notesOnly ? (['Note'] as const) : nodeTypes).map((kind) => <span key={kind} className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: colorFor(kind) }} />{labelType(kind)}</span>)}</div></section>
      <aside className={`${card} min-w-0 p-4`} aria-label={t('Détails du graphe', 'Graph details')}>{selected ? <><span className="text-sm font-medium text-clay">{labelType(selected.kind)}</span><h2 className="mt-1 font-display text-3xl break-words">{selected.label}</h2><div className="mt-2 divide-y divide-line">{selected.notes.map((id) => <Link to={`/?note=${id}`} key={id} className="flex min-h-11 items-center justify-between gap-2 text-sm break-words text-brand">{notes.find((note) => note.id === id)?.title}<ArrowUpRight size={15} className="shrink-0" /></Link>)}</div><Button variant="ghost" onClick={() => setSelection('')}>{t('Retour à la liste', 'Back to list')}</Button></> : <><h2 className="font-display text-2xl">{t('Éléments liés', 'Connected items')}</h2><p className="text-sm text-muted" aria-live="polite">{announce} · {t('sélectionnez un nœud.', 'select a node.')}</p><div className="mt-2 max-h-96 overflow-auto">{visible.map((node) => <button key={node.id} onClick={() => setSelection(node.id)} className="flex min-h-11 w-full items-center justify-between gap-2 rounded-md px-2 text-left text-sm hover:bg-soft"><span className="min-w-0 break-words">{node.label}</span><ChevronRight size={14} className="shrink-0 text-muted" /></button>)}</div></>}</aside>
    </div></>
}

export function DemoAccount() {
  const { email } = useCareer()
  const navigate = useNavigate()
  return <div className="mx-auto max-w-xl"><Page label="Authentification Cognito" title="Compte connecté" text="L’accès à SIRA est déjà protégé par AWS Cognito (Authenticator)." /><div className={`${card} space-y-4 p-5`}><p className="text-sm text-muted">Utilisateur actif : <strong className="text-ink">{email || 'Session Cognito active'}</strong></p><Button onClick={() => navigate('/')}>Retour à mes notes <ArrowRight size={16} /></Button></div></div>
}

export function Onboarding() {
  const notes = useMemory((state) => state.notes)
  const { connections, conversations } = useSourceVault()
  return <><Page label="Prise en main" title="Préparer mon espace" text="Configurez vos sources et commencez à documenter vos preuves dans AWS Amplify." />
    <div className="grid gap-4 lg:grid-cols-3">{[
      { title: 'Ajouter une source', text: `${Object.keys(connections).length} connexion(s) active(s)`, icon: GitBranch, path: '/parametres#sources', action: 'Choisir un fournisseur' },
      { title: 'Importer des conversations IA', text: `${conversations.length} conversation(s) dans cette session`, icon: FileText, path: '/parametres#sources', action: 'Ouvrir les imports' },
      { title: 'Écrire ma première note', text: notes.length ? `${notes.length} note(s) enregistrée(s).` : 'Ajoutez une note à partir de votre propre expérience.', icon: FileText, path: '/?new=1', action: 'Créer une note' },
    ].map(({ title, text, icon: Icon, path, action }, i) => <section className={`${card} p-5`} key={title}><Icon size={21} className="mb-3 text-clay" /><p className="text-sm text-muted">Étape {i + 1}</p><h2 className="font-display text-2xl">{title}</h2><p className="my-3 text-sm text-muted">{text}</p><Button asChild><Link to={path}>{action}</Link></Button></section>)}</div>
  </>
}
export function WorkspaceSettings() {
  const { name, email, userId, dark, configure } = useCareer()
  const { privateMode, setPrivate, locale, setLocale } = useMemory()
  const { signOut } = useAuthenticator()
  const t = useCopy()
  const [toast, setToast] = useState('')
  const [deleting, setDeleting] = useState(false)
  const deleteMyAccount = async () => {
    if (!userId || !isDataConfigured) {
      setToast(DATA_NOT_CONFIGURED_MESSAGE)
      return
    }
    if (!window.confirm(t('Supprimer définitivement votre compte et toutes vos données AWS ?', 'Permanently delete your account and all AWS data?'))) return
    setDeleting(true)
    try {
      const { errors } = await client.mutations.deleteAccount({ ownerId: userId })
      if (errors?.length) throw new Error(errors[0].message)
      signOut()
    } catch (err) {
      setToast(formatAmplifyError(err, 'Impossible de supprimer le compte.'))
    } finally {
      setDeleting(false)
    }
  }
  return <><Page label={t('Espace personnel', 'Personal workspace')} title={t('Paramètres', 'Settings')} text={t('Gérez votre profil Cognito et vos préférences.', 'Manage your Cognito profile and preferences.')} /><div className="grid gap-4 lg:grid-cols-2">
    <section className={`${card} space-y-4 p-5`}><h2 className="border-b border-line pb-3 font-display text-3xl">{t('Apparence et langue', 'Appearance and language')}</h2><label className="block text-sm font-medium" htmlFor="workspace-language">{t('Langue de l’interface', 'Interface language')}</label><select id="workspace-language" aria-describedby="language-scope" className={input} value={locale} onChange={(e) => { setLocale(e.target.value === 'en' ? 'en' : 'fr'); setToast('') }}><option lang="fr" value="fr">Français</option><option lang="en" value="en">English</option></select><p id="language-scope" className="text-sm leading-6 text-muted">{t('Ce réglage s’applique à la navigation, aux paramètres et à l’espace Notes et Graphe. Les autres écrans et le contenu des notes restent inchangés.', 'This setting applies to navigation, settings and the Notes and Graph workspace. Other screens and note contents are unchanged.')}</p><Button variant="outline" aria-pressed={dark} onClick={() => configure({ dark: !dark })}>{dark ? t('Activer le thème clair', 'Use light theme') : t('Activer le thème sombre', 'Use dark theme')}</Button></section>
    <form className={`${card} space-y-3 p-5`} onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); const next = String(data.get('name')).trim(); if (!next) return; configure({ name: next }); setToast(t('Nom affiché mis à jour.', 'Display name updated.')) }}><h2 className="border-b border-line pb-3 font-display text-3xl">{t('Profil Cognito', 'Cognito Profile')}</h2><Field name="name" label={t('Nom affiché', 'Display name')} defaultValue={name} required /><label className="block text-sm font-medium">{t('E-mail Cognito', 'Cognito email')}<input readOnly type="email" className={`${input} mt-1 bg-soft text-muted`} value={email} /></label><div className="flex flex-wrap gap-2"><Button type="submit">{t('Enregistrer', 'Save')}</Button><Button type="button" variant="outline" onClick={() => signOut()}><LogOut size={16} /> {t('Se déconnecter', 'Sign out')}</Button></div><Toast text={toast} /></form>
    <SourceSettings />
    <section className={`${card} space-y-3 p-5`}><h2 className="flex items-center gap-2 border-b border-line pb-3 font-display text-3xl"><Lock size={19} /> {t('Confidentialité', 'Privacy')}</h2><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="accent-brand" checked={privateMode} onChange={(e) => setPrivate(e.target.checked)} /> {t('Masquer les aperçus des notes dans la liste', 'Hide note previews in the list')}</label><p className="text-sm text-muted">{t('Vos notes, compétences et documents sont stockés dans votre espace AWS Amplify personnel isolé par propriétaire (owner auth).', 'Your notes, skills and documents are stored in your private AWS Amplify workspace isolated by owner auth.')}</p><Button variant="outline" disabled={deleting} onClick={() => { void deleteMyAccount() }}>{deleting ? t('Suppression…', 'Deleting…') : t('Supprimer mon compte AWS', 'Delete my AWS account')}</Button></section>
    <section className={`${card} space-y-3 p-5 lg:col-span-2`}><h2 className="border-b border-line pb-3 font-display text-3xl">{t('Outils', 'Tools')}</h2><div className="flex flex-wrap gap-2"><Button asChild variant="ghost"><Link to="/onboarding">{t('Prise en main', 'Getting started')}</Link></Button><Button asChild variant="ghost"><Link to="/kit">{t('Kit d’interface', 'Interface kit')}</Link></Button></div></section>
  </div></>
}

export function InterfaceKit() {
  const [state, setState] = useState('empty')
  const [modal, setModal] = useState(false)
  const [checked, setChecked] = useState(false)
  return <><Page label="Référence visuelle" title="Kit d’interface" text="Les composants et états du prototype, réunis sur une page. Ce n’est pas une bibliothèque Figma publiée." />
    <div className="grid gap-4 lg:grid-cols-2"><section className={`${card} space-y-3 p-5`}><h2 className="font-display text-3xl">Fondations</h2><div className="grid grid-cols-3 gap-2">{[['bg-soft','Ivoire'],['bg-tint','Olive'],['bg-clay-soft','Terre cuite']].map(([color,label]) => <div className={`rounded-lg border border-line p-3 text-sm ${color}`} key={label}>{label}</div>)}</div><p className="font-display text-3xl">Titre éditorial</p><p className="text-sm text-muted">Inter pour le texte et les actions · Espacement 4 / 8 / 16 / 24 / 32 / 48</p></section>
      <section className={`${card} space-y-3 p-5`}><h2 className="font-display text-3xl">Composants</h2><div className="flex flex-wrap gap-2"><Button onClick={() => setState('success')}>Principal</Button><Button variant="outline" onClick={() => setModal(true)}>Secondaire</Button><Button variant="ghost" onClick={() => setState('empty')}>Tertiaire</Button></div><input aria-label="Champ exemple" className={input} placeholder="Champ de recherche" /><label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="accent-brand" checked={checked} onChange={(e) => setChecked(e.target.checked)} /> Option</label><div className="flex flex-wrap gap-2">{Object.entries(statusLabel).map(([id, title]) => <span key={id} className={pill(id as Status)}>{title}</span>)}</div></section>
      <section className={`${card} space-y-3 p-5 lg:col-span-2`}><h2 className="font-display text-3xl">États</h2><div className="flex flex-wrap gap-2">{[['empty','Vide'],['loading','Chargement'],['error','Erreur'],['success','Succès']].map(([id,label]) => <Button key={id} variant={id === state ? 'default' : 'outline'} aria-pressed={id === state} onClick={() => setState(id)}>{label}</Button>)}</div>
      {state === 'empty' ? <div className="grid gap-2 sm:grid-cols-2">{[['Aucune note','/'],['Aucun dépôt GitHub','/onboarding'],['Aucun import IA','/onboarding'],['Aucune compétence','/competences'],['Aucun CV','/cv']].map(([title,path]) => <Empty key={title} title={title}><Link className="text-brand underline" to={path}>Ouvrir l’espace</Link></Empty>)}</div> : state === 'loading' ? <div aria-busy="true" aria-label="Chargement" className="space-y-2"><div className="h-14 animate-pulse rounded-md bg-soft" /><div className="h-14 animate-pulse rounded-md bg-soft" /></div> : state === 'error' ? <div role="alert" className="rounded-lg bg-clay-soft p-4 text-sm text-clay">Impossible de charger les données. <Button variant="ghost" onClick={() => setState('success')}>Réessayer</Button></div> : <Toast text="Modifications enregistrées." />}</section>
    </div>{modal && <Dialog title="Fenêtre de confirmation" close={() => setModal(false)}><p className="mb-4 text-sm text-muted">Exemple de fenêtre avec focus clavier et fermeture par Échap.</p><Button onClick={() => setModal(false)}><Check size={16} /> Compris</Button></Dialog>}</>
}
