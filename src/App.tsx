﻿import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { createBrowserRouter, Link, Navigate, NavLink, Outlet, RouterProvider, useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ArrowUpRight, BriefcaseBusiness, Check, ChevronRight, Clock3, FolderKanban, GitFork, Layers3, Menu, Moon, Network, Plus, Search, Settings, ShieldCheck, Sun, Trophy, X, Zap } from 'lucide-react'
import { Cell, Pie, PieChart } from 'recharts'
import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation } from 'd3'
import Button from './Button'
import { kinds, useCareer, type Entry, type Kind } from '@client/career'
import { InterfaceKit, JourneyPage, MemoryPage, OfferPage, Onboarding, SkillsPage, WorkspaceSettings } from './MemoryPages'
import { skillRows, useCopy, useMemory } from '@client/memory'
import { useDocuments } from '@client/documents'
import { AuthProvider, useAuth } from './auth'
import { DocumentsLibrary, DocumentEditor, ApplicationTracker } from './DocumentStudio'

const nav = [
  { title: 'Notes & Mémoire', url: '/' },
  { title: 'Expériences', url: '/carriere/experiences', kind: 'Expérience' },
  { title: 'Projets', url: '/carriere/projets', kind: 'Projet' },
  { title: 'Compétences', url: '/carriere/competences', kind: 'Compétence' },
  { title: 'Réalisations', url: '/carriere/realisations', kind: 'Réalisation' },
  { title: 'Mon parcours', url: '/graphe' },
  { title: 'Mes CV', url: '/cv' },
  { title: 'Paramètres', url: '/parametres' },
  { title: 'Lettres de motivation', url: '/lettres' },
  { title: 'Suivi des candidatures', url: '/candidatures' },
  { title: 'Mes compétences', url: '/competences' },
  { title: 'Analyse d’offre', url: '/analyse' },
  { title: 'Vue d’ensemble', url: '/tableau-de-bord' },
  { title: 'Administration', url: '/admin' },
] as const
const englishNav = ['Notes & Memory', 'Experience', 'Projects', 'Skills', 'Achievements', 'My journey', 'My résumés', 'Settings', 'Cover letters', 'Applications', 'My skills', 'Job analysis', 'Overview', 'Administration']
const sectionLabel = 'mb-1 border-l-2 border-clay pl-2.5 text-sm font-bold tracking-[.065em] text-clay uppercase'
const meta = {
  Expérience: { icon: BriefcaseBusiness, dot: '#536749', url: nav[1].url },
  Projet: { icon: FolderKanban, dot: '#746953', url: nav[2].url },
  Compétence: { icon: Zap, dot: '#65706a', url: nav[3].url },
  Réalisation: { icon: Trophy, dot: '#936b52', url: nav[4].url },
}
const panel = 'rounded-lg border border-line bg-panel'
const field = 'min-h-11 w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink'
const dateText = (date: number) => {
  const days = Math.round((date - Date.now()) / 86_400_000)
  return days >= -7 ? new Intl.RelativeTimeFormat('fr', { numeric: 'auto' }).format(days, 'day') : new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'short' }).format(date)
}

function IconTile({ kind }: { kind: Kind }) {
  const { icon: Icon } = meta[kind]
  return <span className="grid size-9 shrink-0 place-items-center rounded-md bg-soft text-muted"><Icon size={17} strokeWidth={1.6} /></span>
}

function Modal({ title, children, close, side }: { title: string; children: ReactNode; close: () => void; side?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); close() }} onClick={(e) => { if (e.target === e.currentTarget) close() }} className={`border border-line bg-panel text-ink shadow-2xl backdrop:bg-[#101a32]/45 ${side ? 'fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-[min(100vw,360px)]' : 'm-auto max-h-[90dvh] w-[min(92vw,520px)] rounded-2xl'}`}>
    <div className="p-5 sm:p-6"><div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-lg font-bold">{title}</h2><Button variant="ghost" aria-label="Fermer" className="w-11 px-0" onClick={close}><X size={19} /></Button></div>{children}</div>
  </dialog>
}

type Editor = { kind?: Kind; entry?: Entry }
type AppContext = { edit: (value: Editor) => void; detail: (id: string) => void }
const useActions = () => useOutletContext<AppContext>()

function Layout() {
  const [editor, edit] = useState<Editor | null>(null)
  const [selected, detail] = useState<string | null>(null)
  const [mode, setMode] = useState<'search' | 'help' | null>(null)
  const [query, setQuery] = useState('')
  const [mobile, setMobile] = useState(false)
  const { dark, entries, name, save, remove } = useCareer()
  const { notes, reviews, locale } = useMemory()
  const t = useCopy()
  const navTitle = (item: typeof nav[number]) => t(item.title, englishNav[nav.indexOf(item)])
  const selectedEntry = entries.find((entry) => entry.id === selected)
  const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
  const navigate = useNavigate()
  const { signOut } = useAuth()
  const { pathname } = useLocation()
  const currentItem = nav.find(({ url }) => url === pathname || (url !== '/' && pathname.startsWith(`${url}/`)))
  const current = currentItem ? navTitle(currentItem) : t('Base de carrière', 'Career library')
  useEffect(() => { document.documentElement.lang = pathname === '/' || pathname === '/parametres' || pathname === '/graphe' ? locale : 'fr' }, [locale, pathname])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setMode('search') }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])
  const results = entries.filter((entry) => `${entry.title} ${entry.context} ${entry.kind}`.toLocaleLowerCase('fr').includes(query.trim().toLocaleLowerCase('fr')))
  const noteResults = notes.filter((note) => note.state !== 'trash' && `${note.title} ${note.context} ${note.body}`.toLocaleLowerCase('fr').includes(query.trim().toLocaleLowerCase('fr')))
  const avatar = <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line bg-clay-soft text-[12px] font-semibold text-clay">{initials}</span>
  const navItem = (item: typeof nav[number]) => <NavLink key={item.url} to={item.url} end={item.url === '/'} onClick={() => setMobile(false)} className={({ isActive }) => `flex min-h-11 items-center justify-between gap-2 rounded-lg border px-3 text-sm transition-colors ${isActive ? 'border-brand/25 bg-tint font-semibold text-brand' : 'border-transparent text-muted hover:bg-tint hover:text-brand'}`}>{({ isActive }) => <>{navTitle(item)}{isActive && <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-brand" />}</>}</NavLink>
  return <div className="min-h-screen bg-canvas text-ink">
    {mobile && <button aria-label="Fermer le menu" onClick={() => setMobile(false)} className="fixed inset-0 z-30 bg-black/35 xl:hidden" />}
    <nav aria-label="Navigation compacte" className="fixed inset-y-0 left-0 z-20 hidden w-16 flex-col items-center gap-2 border-r border-line bg-soft py-3 lg:flex xl:hidden"><Link to="/" aria-label="Accueil Sira" className="grid size-11 place-items-center font-display text-3xl text-brand">S.</Link><Button variant="ghost" aria-label="Ouvrir le menu" aria-expanded={mobile} className="w-11 px-0" onClick={() => setMobile(true)}><Menu size={19} /></Button>{[[nav[0], Layers3], [nav[5], Network], [nav[10], Zap], [nav[11], Search], [nav[6], BriefcaseBusiness], [nav[7], Settings]].map(([item, Icon]) => { const link = item as typeof nav[number]; const Glyph = Icon as typeof Menu; return <NavLink key={link.url} end={link.url === '/'} to={link.url} aria-label={link.title} title={link.title} className={({ isActive }) => `grid size-11 place-items-center rounded-md ${isActive ? 'bg-tint text-brand' : 'text-muted hover:bg-panel'}`}><Glyph size={18} /></NavLink> })}</nav>
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col overflow-y-auto border-r border-line bg-soft px-4 pb-5 xl:visible xl:translate-x-0 ${mobile ? 'visible translate-x-0' : 'invisible -translate-x-full'}`}>
      <div className="flex min-h-[74px] items-center justify-between"><Link to="/" onClick={() => setMobile(false)} className="flex min-h-11 items-center px-3"><span className="font-display text-[35px] leading-none font-medium tracking-[-.05em]">Sira<span className="text-clay">.</span></span></Link><Button variant="ghost" aria-label="Fermer le menu" className="w-11 px-0 xl:hidden" onClick={() => setMobile(false)}><X size={18} /></Button></div>
      <nav aria-label="Navigation principale" className="space-y-4">
        <div><h2 className={sectionLabel}>{t('Espace de travail', 'Workspace')}</h2>{[nav[0], nav[5], nav[10], nav[11], nav[6]].map(navItem)}</div>
        <div className="border-t border-line pt-3"><h2 className={sectionLabel}>{t('Raccourcis', 'Shortcuts')}</h2>{[
          [t('Favoris', 'Favorites'), 'favorites', notes.filter((note) => note.favorite && note.state !== 'trash').length],
          [t('Archives', 'Archive'), 'archive', notes.filter((note) => note.state === 'archive').length],
          [t('Corbeille', 'Trash'), 'trash', notes.filter((note) => note.state === 'trash').length],
          [t('À valider', 'To review'), 'review', skillRows(notes, reviews).filter(({ status }) => status === 'pending').length],
        ].map(([title, key, count]) => <Link key={key} to={`/?view=${key}`} onClick={() => setMobile(false)} className="flex min-h-11 items-center justify-between gap-2 rounded-md px-3 text-sm text-muted hover:bg-tint hover:text-ink">{title}<span className="rounded-full bg-clay-soft px-2 py-0.5 text-xs font-semibold text-clay">{count}</span></Link>)}</div>
        <div className="border-t border-line pt-3"><h2 className={sectionLabel}>{t('Notes récentes', 'Recent notes')}</h2>{notes.filter((note) => note.state === 'active' || note.state === 'draft').slice(0, 5).map((note) => <Link key={note.id} onClick={() => setMobile(false)} to={`/?note=${note.id}`} className="flex min-h-11 items-center gap-2 rounded-md px-3 text-sm text-muted hover:bg-tint"><span className="size-1.5 shrink-0 rounded-full bg-brand" /><span className="truncate">{note.title}</span></Link>)}</div>
        <details className="group border-t border-line pt-2"><summary className="flex min-h-11 cursor-pointer items-center justify-between rounded-md px-3 text-sm text-muted hover:bg-tint">{t('Autres écrans', 'Other pages')}<ChevronRight size={15} className="group-open:rotate-90" /></summary>{[nav[12], ...nav.slice(1, 5), nav[8], nav[9]].map(navItem)}</details>
      </nav>
      <div className="mt-auto pt-6">{navItem(nav[7])}{navItem(nav[13])}<button onClick={() => { setMobile(false); setMode('help') }} className="min-h-11 w-full rounded-md px-3 text-left text-sm text-muted hover:bg-tint hover:text-ink">Aide</button><button onClick={() => void signOut()} className="min-h-11 w-full rounded-md px-3 text-left text-sm text-muted hover:bg-tint hover:text-ink">Se déconnecter</button><Link to="/parametres" onClick={() => setMobile(false)} className="mt-3 flex min-h-12 items-center gap-2.5 border-t border-line px-2 pt-3">{avatar}<span className="truncate text-sm font-medium">{name}</span></Link></div>
    </aside>
    <div className="lg:ml-16 xl:ml-60">
      <header className="flex min-h-16 items-center justify-between gap-2 border-b border-line bg-panel px-4 sm:px-8 xl:px-12">
        <div className="flex min-w-0 items-center gap-2 text-sm"><Button variant="ghost" aria-label="Ouvrir le menu" aria-expanded={mobile} className="w-11 shrink-0 px-0 lg:hidden" onClick={() => setMobile(true)}><Menu size={20} /></Button><span className="truncate">{current}</span></div>
        <Button variant="ghost" onClick={() => { setQuery(''); setMode('search') }} aria-label="Rechercher" className="shrink-0 px-3"><Search size={16} strokeWidth={1.7} /><span className="hidden sm:inline">Rechercher</span></Button>
      </header>
      <main className="mx-auto max-w-[1336px] px-5 py-9 sm:px-8 sm:py-12 xl:px-12"><Outlet context={{ edit, detail } satisfies AppContext} /></main>
    </div>
    {mode === 'search' && <Modal title="Rechercher dans SIRA" close={() => setMode(null)}><input autoFocus className={field} aria-label="Recherche" placeholder="Une note, un projet, une compétence…" value={query} onChange={(e) => setQuery(e.target.value)} /><div className="mt-3 max-h-72 overflow-auto">{noteResults.map((note) => <Link key={note.id} to={`/?note=${note.id}`} onClick={() => setMode(null)} className="flex min-h-12 items-center gap-3 rounded-lg p-2 text-sm hover:bg-soft"><Layers3 size={18} className="text-brand" /><span><strong className="block">{note.title}</strong><span className="text-muted">Note</span></span></Link>)}{results.map((entry) => <button key={entry.id} onClick={() => { setMode(null); detail(entry.id) }} className="flex min-h-12 w-full items-center gap-3 rounded-lg p-2 text-left text-sm hover:bg-soft"><IconTile kind={entry.kind} /><span><strong className="block">{entry.title}</strong><span className="text-muted">{entry.kind}</span></span></button>)}{!noteResults.length && !results.length && <p className="p-3 text-sm text-muted">Aucun résultat.</p>}</div></Modal>}
    {mode === 'help' && <Modal title="Découvrir SIRA" close={() => setMode(null)}><p className="mb-4 text-sm leading-6 text-muted">Ajoutez des notes, associez-leur des preuves et confirmez vos compétences. Vos données restent dans ce navigateur.</p><Button asChild onClick={() => setMode(null)}><Link to="/onboarding">Voir la prise en main</Link></Button></Modal>}
    {selectedEntry && !editor && <Modal side title="Détail de carrière" close={() => detail(null)}><div className="mb-4 flex items-center gap-3"><IconTile kind={selectedEntry.kind} /><div><p className="text-sm text-muted">{selectedEntry.kind}</p><h3 className="font-bold">{selectedEntry.title}</h3></div></div><p className="text-sm font-medium">{selectedEntry.context}</p><p className="my-4 text-sm leading-6 text-muted">{selectedEntry.description || 'Aucune description.'}</p><div className="rounded-lg bg-soft p-3 text-sm"><p className="flex items-center gap-2 font-semibold"><ShieldCheck size={17} /> Preuve</p><p className="mt-1 text-muted">{selectedEntry.evidence || 'Aucune preuve associée.'}</p></div><div className="mt-6 flex flex-wrap gap-2"><Button onClick={() => edit({ entry: selectedEntry })}>Modifier</Button><Button variant="outline" onClick={() => { remove(selectedEntry.id); detail(null) }}>Supprimer</Button></div><Button variant="ghost" className="mt-2" onClick={() => { navigate(meta[selectedEntry.kind].url); detail(null) }}>Ouvrir la collection <ArrowRight size={16} /></Button></Modal>}
    {editor && <EditorDialog value={editor} close={() => edit(null)} save={save} />}
  </div>
}

function EditorDialog({ value, close, save }: { value: Editor; close: () => void; save: (entry: Entry) => void }) {
  const entry = value.entry
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const title = String(data.get('title')).trim()
    if (!title) return
    save({ id: entry?.id ?? crypto.randomUUID(), kind: data.get('kind') as Kind, title, context: String(data.get('context')).trim(), description: String(data.get('description')).trim(), evidence: String(data.get('evidence')).trim(), date: Date.now() })
    close()
  }
  return <Modal title={entry ? 'Modifier un élément' : 'Ajouter à ma carrière'} close={close}><form onSubmit={submit} className="space-y-4 text-sm font-medium">
    <label className="block">Type d’élément<select name="kind" className={`${field} mt-1.5`} defaultValue={entry?.kind ?? value.kind ?? kinds[0]}>{kinds.map((kind) => <option key={kind}>{kind}</option>)}</select></label>
    <label className="block">Titre<input autoFocus required name="title" className={`${field} mt-1.5`} defaultValue={entry?.title} placeholder="Ex. Product Designer" /></label>
    <label className="block">Organisation ou contexte<input name="context" className={`${field} mt-1.5`} defaultValue={entry?.context} /></label>
    <label className="block">Description<textarea name="description" className={`${field} mt-1.5`} rows={3} defaultValue={entry?.description} /></label>
    <label className="block">Preuve (nom du document ou lien)<input name="evidence" className={`${field} mt-1.5`} defaultValue={entry?.evidence} /></label>
    <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={close}>Annuler</Button><Button type="submit">Enregistrer</Button></div>
  </form></Modal>
}

function Dashboard() {
  const { entries, name } = useCareer()
  const { edit, detail } = useActions()
  const withEvidence = entries.filter((entry) => entry.evidence).length
  const coverage = entries.length ? Math.round(withEvidence / entries.length * 100) : 0
  const latest = [...entries].sort((a, b) => b.date - a.date).slice(0, 4)
  const pending = entries.find((entry) => !entry.evidence)
  const today = new Intl.DateTimeFormat('fr', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())
  return <>
    <section className="mb-10 flex flex-wrap items-end justify-between gap-5 sm:mb-14">
      <div><p className="mb-4 text-sm text-muted first-letter:uppercase">{today}</p><h1 className="font-display text-[clamp(2.85rem,5.2vw,5.25rem)] leading-[.96] tracking-[-.042em] break-words">Bonjour, {name.split(' ')[0]}.</h1><p className="mt-4 max-w-xl text-[15px] leading-6 text-muted">Vos expériences, projets et compétences, réunis au même endroit.</p></div>
      <Button onClick={() => edit({})}><Plus size={17} strokeWidth={1.7} /> Ajouter un élément</Button>
    </section>
    <section aria-label="Votre parcours en chiffres" className="mb-10 grid grid-cols-2 border-y border-line sm:mb-12 sm:grid-cols-4">
      {kinds.map((kind, i) => <Link key={kind} to={meta[kind].url} className="group grid min-w-0 gap-1.5 px-3 py-4 transition-colors odd:border-r odd:border-line nth-[-n+2]:border-b nth-[-n+2]:border-line hover:bg-soft sm:border-l sm:border-line sm:px-5 sm:py-5 sm:first:border-l-0 sm:odd:border-r-0 sm:nth-[-n+2]:border-b-0"><span className="flex items-center justify-between gap-1 text-sm text-muted">{nav[i + 1].title}<ArrowUpRight className="hidden shrink-0 sm:block" size={15} strokeWidth={1.5} /></span><span className="font-display text-[42px] leading-none tabular-nums">{entries.filter((entry) => entry.kind === kind).length}</span></Link>)}
    </section>
    <div className="grid items-start gap-9 xl:grid-cols-[minmax(0,1fr)_300px] xl:gap-12">
      <section className="min-w-0">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3"><h2 className="font-display text-[31px] leading-tight tracking-tight">Activité récente</h2><Button asChild variant="ghost" className="px-1 text-ink"><Link to="/carriere/tout">Tout afficher <ArrowRight size={15} /></Link></Button></div>
        <div className="divide-y divide-line border-y border-line">{latest.length ? latest.map((entry) => <button key={entry.id} onClick={() => detail(entry.id)} className="flex min-h-[68px] w-full items-center gap-3 px-1 py-2 text-left text-sm hover:bg-soft sm:px-2"><span className="min-w-0 flex-1"><strong className="block font-semibold">{entry.title}</strong><span className="block text-muted">{entry.kind}{entry.context && ` · ${entry.context}`}</span></span><span className="hidden shrink-0 text-muted sm:block">{dateText(entry.date)}</span><ChevronRight size={15} className="shrink-0 text-muted" /></button>) : <p className="py-5 text-sm text-muted">Aucun élément pour le moment.</p>}</div>
      </section>
      <aside aria-label="Informations de carrière" className="grid min-w-0 gap-6">
        <section className="rounded-lg bg-soft p-5">
          <h2 className="font-display text-[27px] leading-tight tracking-tight">Documentation</h2>
          <div className="mt-3 flex items-center gap-3"><div className="size-[64px] shrink-0" aria-hidden="true"><PieChart width={64} height={64}><Pie data={[{ value: coverage }, { value: 100 - coverage }]} dataKey="value" cx="50%" cy="50%" innerRadius={23} outerRadius={29} startAngle={90} endAngle={-270} stroke="none" cornerRadius={3} isAnimationActive={false}><Cell fill="var(--brand)" /><Cell fill="var(--line)" /></Pie></PieChart></div><div><p className="text-lg font-semibold tabular-nums">{coverage} %</p><p className="text-sm leading-5 text-muted">{withEvidence} sur {entries.length} avec une preuve</p></div></div>
          {pending && <Button variant="ghost" className="mt-2 px-1 text-brand" onClick={() => detail(pending.id)}>Ajouter une preuve <ArrowRight size={15} /></Button>}
        </section>
        <div className="divide-y divide-line border-y border-line">{[{ to: '/graphe', title: 'Explorer mon graphe' }, { to: '/cv', title: 'Créer un CV ciblé' }].map(({ to, title }) => <Link key={to} to={to} className="flex min-h-11 items-center justify-between gap-2 px-1 text-sm font-medium hover:text-brand">{title}<ArrowUpRight size={15} className="shrink-0 text-muted" /></Link>)}</div>
      </aside>
    </div>
  </>
}

function PageTitle({ title, subtitle, action }: { icon?: ReactNode; title: string; subtitle: string; action?: ReactNode }) {
  return <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><div><Link to="/" className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted hover:text-ink"><ArrowLeft size={16} /> Vue d’ensemble</Link><h1 className="font-display text-4xl leading-tight tracking-tight sm:text-5xl">{title}</h1><p className="mt-2 text-sm leading-6 text-muted">{subtitle}</p></div>{action}</div>
}

function Collection() {
  const { type } = useParams()
  const link = nav.find((item) => 'kind' in item && item.url === `/carriere/${type}`)
  const kind = link && 'kind' in link ? link.kind : undefined
  const { entries } = useCareer()
  const { edit, detail } = useActions()
  const [query, setQuery] = useState('')
  const [proof, setProof] = useState('all')
  const filtered = entries.filter((entry) => (!kind || kind === entry.kind) && `${entry.title} ${entry.context}`.toLowerCase().includes(query.toLowerCase().trim()) && (proof === 'all' || (proof === 'with' ? !!entry.evidence : !entry.evidence)))
  return <><PageTitle icon={<Layers3 className="text-brand" />} title={link?.title ?? 'Base de carrière'} subtitle="Organisez votre parcours et associez des preuves à vos éléments." action={<Button onClick={() => edit({ kind })}><Plus size={18} /> Ajouter un élément</Button>} />
    <section className={panel}><div className="flex flex-wrap items-center gap-3 border-b border-line p-4"><input className={`${field} max-w-sm`} placeholder="Filtrer par titre ou organisation…" aria-label="Filtrer la collection" value={query} onChange={(e) => setQuery(e.target.value)} /><select className={`${field} w-auto`} aria-label="Filtrer par preuve" value={proof} onChange={(e) => setProof(e.target.value)}><option value="all">Toutes les preuves</option><option value="with">Avec preuve</option><option value="without">Sans preuve</option></select><span className="ml-auto text-sm text-muted">{filtered.length} élément{filtered.length !== 1 ? 's' : ''}</span></div>
      <div className="divide-y divide-line">{filtered.map((entry) => <button key={entry.id} onClick={() => detail(entry.id)} className="flex min-h-[69px] w-full items-center gap-3 px-4 py-3 text-left text-sm last:rounded-b-xl hover:bg-soft"><IconTile kind={entry.kind} /><span className="min-w-0 flex-1"><strong className="block truncate">{entry.title}</strong><span className="block truncate text-muted">{entry.kind}{entry.context && ` · ${entry.context}`}</span></span>{entry.evidence && <span className="hidden items-center gap-1 rounded-full bg-tint px-2 py-1 text-[12px] font-semibold text-brand sm:flex"><Check size={13} /> Avec preuve</span>}<ChevronRight size={16} className="shrink-0 text-muted" /></button>)}{!filtered.length && <p className="p-6 text-sm text-muted">Aucun élément ne correspond à ces filtres.</p>}</div>
    </section></>
}

export function Graph() {
  const { entries, name } = useCareer()
  const [filter, setFilter] = useState<Kind | 'all'>('all')
  const { detail } = useActions()
  const visible = useMemo(() => entries.filter((entry) => filter === 'all' || entry.kind === filter), [entries, filter])
  const graph = useMemo(() => {
    const nodes: { id: string; x?: number; y?: number; fx?: number; fy?: number }[] = [{ id: 'root', x: 380, y: 220, fx: 380, fy: 220 }, ...visible.map((entry) => ({ id: entry.id }))]
    const links = visible.map((entry, i) => {
      const related = visible.slice(0, i).find((other) => entry.context && other.context === entry.context)
      return { source: related?.id ?? 'root', target: entry.id }
    })
    forceSimulation(nodes).force('center', forceCenter(380, 220)).force('link', forceLink(links).id((node) => (node as typeof nodes[number]).id).distance(116)).force('charge', forceManyBody().strength(-220)).force('collide', forceCollide(46)).stop().tick(200)
    const spread = Math.max(1, ...nodes.map((node) => Math.max(Math.abs((node.x ?? 380) - 380) / 280, Math.abs((node.y ?? 220) - 220) / 170)))
    nodes.forEach((node) => {
      node.x = 380 + ((node.x ?? 380) - 380) / spread
      node.y = 220 + ((node.y ?? 220) - 220) / spread
    })
    return { nodes, links: visible.map((entry, i) => {
      const related = visible.slice(0, i).find((other) => entry.context && other.context === entry.context)
      return [nodes.find((node) => node.id === (related?.id ?? 'root'))!, nodes[i + 1]]
    }) }
  }, [visible])
  return <><PageTitle icon={<Network className="text-brand" />} title="Graphe de carrière" subtitle="Les éléments d’une même organisation ou d’un même contexte sont reliés entre eux." />
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
      <section className={`${panel} overflow-hidden`}><div className="flex flex-wrap gap-2 border-b border-line p-4">{(['all', ...kinds] as const).map((kind) => <Button key={kind} variant={filter === kind ? 'default' : 'outline'} aria-pressed={filter === kind} onClick={() => setFilter(kind)}>{kind === 'all' ? 'Tout' : kind}</Button>)}</div>
        <svg viewBox="0 0 760 440" role="img" aria-label="Carte des liens entre les éléments de carrière. Les éléments sont aussi disponibles dans la liste." className="block w-full bg-soft">{graph.links.map(([source, target]) => <line key={target.id} x1={source.x} y1={source.y} x2={target.x} y2={target.y} stroke="var(--muted)" strokeOpacity=".45" />)}{graph.nodes.map((node, i) => <g key={node.id} transform={`translate(${node.x},${node.y})`}><circle r={i ? 9 : 19} fill={i ? meta[visible[i - 1].kind].dot : 'var(--brand)'} />{i > 0 && <circle r={2} fill="white" />}<text y={i ? 26 : 37} textAnchor="middle" fill="var(--ink)" fontSize="14" fontWeight="500">{i ? (visible[i - 1].title.length > 24 ? `${visible[i - 1].title.slice(0, 23)}…` : visible[i - 1].title) : name}</text></g>)}</svg>
      </section>
      <section className={`${panel} p-4`}><h2 className="mb-2 flex items-center gap-2 font-bold"><GitFork size={17} className="text-brand" /> Éléments liés ({visible.length})</h2><div className="max-h-[450px] overflow-auto">{visible.map((entry) => <button key={entry.id} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-sm hover:bg-soft" onClick={() => detail(entry.id)}><span className="size-2 shrink-0 rounded-full" style={{ background: meta[entry.kind].dot }} /><span className="flex-1">{entry.title}</span><ChevronRight size={15} className="shrink-0 text-muted" /></button>)}{!visible.length && <p className="text-sm text-muted">Aucun élément pour ce filtre.</p>}</div></section>
    </div></>
}

export function Preferences() {
  const { name, dark, configure } = useCareer()
  const [draft, setDraft] = useState(name)
  const [saved, setSaved] = useState(false)
  return <><PageTitle title="Paramètres" icon={<Settings className="text-brand" />} subtitle="Personnalisez votre espace de travail." /><section className={`${panel} max-w-2xl space-y-5 p-5`}><form onSubmit={(e) => { e.preventDefault(); if (draft.trim()) { configure({ name: draft.trim() }); setSaved(true) } }}><label className="block text-sm font-semibold">Nom affiché<input required className={`${field} mt-2`} value={draft} onChange={(e) => { setSaved(false); setDraft(e.target.value) }} /></label><Button className="mt-3" type="submit">Enregistrer</Button><span className="ml-3 text-sm text-muted" role="status">{saved ? 'Nom mis à jour.' : ''}</span></form><div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4"><p className="text-sm font-semibold">Apparence</p><Button variant="outline" aria-pressed={dark} onClick={() => configure({ dark: !dark })}>{dark ? <Sun size={17} /> : <Moon size={17} />}{dark ? 'Mode clair' : 'Mode sombre'}</Button></div></section></>
}

function NotFound() {
  return <PageTitle icon={<Clock3 className="text-brand" />} title="Page introuvable" subtitle="Revenez à la vue d’ensemble pour continuer." />
}

function ComingSoon({ title }: { title: string }) {
  return <PageTitle icon={<Clock3 className="text-brand" />} title={title} subtitle="Bientôt disponible." />
}

function AuthGate() {
  const { session, loading } = useAuth()

  useEffect(() => {
    const id = session?.user.id
    if (!id) return
    useCareer.getState().setUser(id)
    useMemory.getState().setUser(id)
    useDocuments.getState().setUser(id)
  }, [session?.user.id])

  useEffect(() => {
    if (!session) {
      useCareer.getState().reset()
      useMemory.getState().reset()
      useDocuments.getState().reset()
    }
  }, [session])

  if (loading) return <div className="grid min-h-screen place-items-center bg-canvas text-sm text-muted">Chargement…</div>
  return session ? <Outlet /> : <Navigate to="/connexion" replace />
}

function AuthPage() {
  const [signup, setSignup] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const { session, signIn, signUp } = useAuth()
  useEffect(() => { if (session) navigate('/', { replace: true }) }, [session, navigate])
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const result = signup
      ? await signUp(email.trim(), password, `${firstName.trim()} ${lastName.trim()}`.trim())
      : await signIn(email.trim(), password)
    setBusy(false)
    if (result) setError(result)
  }
  return <main className="grid min-h-screen place-items-center bg-canvas px-5 py-12 text-ink">
    <section className="w-full max-w-md rounded-2xl border border-line bg-panel p-6 shadow-sm sm:p-8">
      <Link to="/" className="font-display text-4xl tracking-[-.05em]">Sira<span className="text-clay">.</span></Link>
      <h1 className="mt-8 font-display text-4xl leading-tight">{signup ? 'Créer un compte' : 'Se connecter'}</h1>
      <p className="mt-2 text-sm leading-6 text-muted">{signup ? 'Inscrivez-vous avec votre e-mail et votre mot de passe.' : 'Accédez à votre espace Sira.'}</p>
      <form className="mt-6 space-y-4" onSubmit={submit}>
        {signup && <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">Prénom<input required autoComplete="given-name" className={`${field} mt-1.5`} value={firstName} onChange={(e) => setFirstName(e.target.value)} /></label>
          <label className="block text-sm font-semibold">Nom<input required autoComplete="family-name" className={`${field} mt-1.5`} value={lastName} onChange={(e) => setLastName(e.target.value)} /></label>
        </div>}
        <label className="block text-sm font-semibold">E-mail<input required type="email" autoComplete="email" className={`${field} mt-1.5`} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="block text-sm font-semibold">Mot de passe<input required type="password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={8} className={`${field} mt-1.5`} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p role="alert" className="rounded-lg bg-clay-soft p-3 text-sm text-clay">{error}</p>}
        <Button className="w-full" type="submit" disabled={busy}>{busy ? 'Chargement…' : signup ? 'Créer mon compte' : 'Se connecter'}<ArrowRight size={16} /></Button>
      </form>
      <Button variant="ghost" className="mt-3 w-full" type="button" onClick={() => { setSignup(!signup); setError('') }}>{signup ? 'Déjà un compte ? Se connecter' : 'Créer un compte'}</Button>
    </section>
  </main>
}

const router = createBrowserRouter([{ path: '/connexion', Component: AuthPage }, { element: <AuthGate />, children: [{ path: '/', Component: Layout, children: [
  { index: true, Component: MemoryPage },
  { path: 'notes', Component: MemoryPage },
  { path: 'tableau-de-bord', Component: Dashboard },
  { path: 'carriere/:type', Component: Collection },
  { path: 'graphe', Component: JourneyPage },
  { path: 'competences', Component: SkillsPage },
  { path: 'analyse', Component: OfferPage },
  { path: 'cv', element: <DocumentsLibrary type="resume" /> },
  { path: 'cv/:id', element: <DocumentEditor type="resume" /> },
  { path: 'lettres', element: <DocumentsLibrary type="letter" /> },
  { path: 'lettres/:id', element: <DocumentEditor type="letter" /> },
  { path: 'candidatures', element: <ApplicationTracker /> },
  { path: 'parametres', Component: WorkspaceSettings },
  { path: 'admin', element: <ComingSoon title="Administration" /> },
  { path: 'onboarding', Component: Onboarding },
  { path: 'kit', Component: InterfaceKit },
  { path: '*', Component: NotFound },
] }]}], { future: { v7_relativeSplatPath: true } })

export default function App() {
  return <AuthProvider><RouterProvider router={router} /></AuthProvider>
}
