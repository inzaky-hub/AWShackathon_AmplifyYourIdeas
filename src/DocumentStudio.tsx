import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, useLocation, useNavigate, useParams } from 'react-router-dom'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, BriefcaseBusiness, Check, ChevronDown, Copy, Download, FileText, GripVertical, Mail, Plus, Redo2, Trash2, Undo2, Upload, X } from 'lucide-react'
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import Button from './Button'
import { useCareer } from '@client/career'
import { accents, blankJob, cvSections, designOf, docBase, documentDate, getSectionTitle as sectionName, importCareer, itemPeriod, newId, statuses, templates, useDocuments, useDocumentStorage, visibleSections, type DocumentRecord, type DocType, type Item, type Job, type SectionId, type Style, type Template } from '@client/documents'
import { CvDesignPanel, LocalImageInput, Toggle } from './CvDesign'
import CvPaper, { paperMetrics } from './CvPaper'
import { draftFromText, readResume } from '@core/documentImport'

const frame = 'rounded-xl border border-line bg-panel'
const field = 'min-h-11 w-full rounded-md border border-line bg-panel px-3 py-2 text-sm'
const home = (type: DocType) => type === 'resume' ? '/cv' : '/lettres'
const titleFor = (type: DocType) => type === 'resume' ? 'Mes CV' : 'Mes lettres'
const stamp = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'short', year: 'numeric' })
const dateLabel = (doc: DocumentRecord) => documentDate(doc.date, doc)
const contact = (doc: DocumentRecord) => [doc.location, doc.email, doc.phone, doc.website].filter(Boolean)

function StudioNav() {
  return <nav aria-label="Espace candidatures" className="mb-8 flex flex-wrap gap-x-6 border-b border-line">
    {[['Mes CV', '/cv'], ['Mes lettres', '/lettres'], ['Suivi des candidatures', '/candidatures']].map(([label, to]) => <NavLink key={to} to={to} className={({ isActive }) => `flex min-h-12 items-center border-b-2 text-sm font-semibold ${isActive ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-brand'}`}>{label}</NavLink>)}
  </nav>
}

function StudioTitle({ title, subtitle, action }: { title: string; subtitle: string; action?: ReactNode }) {
  return <header className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><p className="mb-2 text-sm font-medium text-brand">Espace candidatures</p><h1 className="font-display text-[clamp(2.75rem,5vw,4rem)] leading-none tracking-tight">{title}</h1><p className="mt-3 text-sm leading-6 text-muted">{subtitle}</p></div>{action}</header>
}

function Thumbnail({ template, accent, letter = false }: { template: Template; accent: string; letter?: boolean }) {
  return <div aria-hidden="true" className="pointer-events-none mx-auto aspect-[.73] h-full max-w-full rounded-[2px] border border-[#dedcd4] bg-white px-[9%] pt-[10%] pb-[9%] shadow-[0_3px_12px_#26251f0c]"><div className={`mb-[10%] border-b pb-[8%] ${template === 'editorial' ? 'grid justify-items-center' : ''} ${template === 'ligne' ? 'rounded-sm px-[6%] pt-[6%]' : ''}`} style={{ borderColor: accent, backgroundColor: template === 'ligne' ? accent : undefined }}>
    <div className="h-[3px] w-[49%] rounded-full" style={{ background: template === 'ligne' ? '#fff' : accent }} /><div className="mt-[5%] h-[2px] w-[32%] rounded-full bg-[#aaa89e]" /></div>
    <div className={template === 'atelier' && !letter ? 'grid grid-cols-[1fr_.42fr] gap-2' : ''}><div className="grid gap-[8px]">{Array.from({ length: letter ? 3 : 2 }, (_, i) => <div key={i} className="grid gap-[3px]">{!letter && <div className="h-[2px] w-[30%] rounded-full" style={{ background: accent }} />}{['w-full', 'w-[87%]', 'w-[62%]'].map((width) => <span key={width} className={`h-[2px] rounded-full bg-[#d8d6ce] ${width}`} />)}</div>)}</div>{template === 'atelier' && !letter && <div className="grid content-start gap-1 border-l border-[#dedcd4] pl-2"><span className="h-[2px] w-[80%]" style={{ background: accent }} /><span className="h-[2px] w-full bg-[#d8d6ce]" /><span className="h-[2px] w-[65%] bg-[#d8d6ce]" /></div>}</div>
  </div>
}

export function DocumentsLibrary({ type }: { type: DocType }) {
  const { docs, save } = useDocuments()
  const storageError = useDocumentStorage((state) => state.error)
  const name = useCareer((state) => state.name)
  const navigate = useNavigate()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [importError, setImportError] = useState('')
  const documents = docs.filter((doc) => doc.type === type).sort((a, b) => b.updated - a.updated)
  function create() {
    const doc = docBase(type, name)
    save(doc)
    navigate(`${home(type)}/${doc.id}`)
  }
  async function importCv(file: File) {
    setBusy(true)
    setImportError('')
    try {
      let text: string
      try { text = await readResume(file) } catch (error) {
        const message = error instanceof Error ? error.message : ''
        throw new Error(/^(Le fichier|Formats acceptés|Importez un PDF)/.test(message) ? message : 'Impossible de lire ce fichier. Vérifie qu’il est valide et non protégé par un mot de passe.')
      }
      const doc = draftFromText(file.name, text)
      save(doc)
      navigate(`/cv/${doc.id}`, { state: { imported: true } })
    } catch (error) { setImportError(error instanceof Error ? error.message : 'Import impossible.') }
    finally { setBusy(false) }
  }
  return <>
    <StudioTitle title={type === 'resume' ? 'Mes CV' : 'Lettres de motivation'} subtitle={type === 'resume' ? 'Créez une version de votre CV pour chaque poste. Retrouvez vos modèles et vos brouillons ici.' : 'Rédigez une lettre pour chaque poste et reprenez le modèle de votre CV.'} action={<div className="flex flex-wrap gap-2">{type === 'resume' && <Button variant="outline" disabled={busy} onClick={() => input.current?.click()}><Upload size={17} /> {busy ? 'Import en cours…' : 'Importer un CV'}</Button>}<Button onClick={create}><Plus size={17} /> {type === 'resume' ? 'Nouveau CV' : 'Nouvelle lettre'}</Button></div>} />
    {type === 'resume' && <><input ref={input} type="file" className="hidden" accept=".pdf,.docx,.txt" aria-label="Fichier du CV" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void importCv(file) }} /><p className="mb-4 text-sm text-muted">Import PDF avec texte sélectionnable, Word (.docx) ou texte (.txt), jusqu’à 12 Mo.</p>{importError && <p role="alert" className="mb-4 rounded-lg border border-line bg-soft p-3 text-sm">{importError}</p>}</>}
    <StudioNav />
    <div className="mb-4 flex items-center justify-between gap-3"><h2 className="font-display text-3xl tracking-tight">Vos documents</h2><p className="text-sm text-muted">{documents.length} document{documents.length !== 1 ? 's' : ''}</p></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {documents.map((doc) => <Link key={doc.id} to={`${home(type)}/${doc.id}`} className={`${frame} group min-w-0 overflow-hidden transition-colors hover:border-brand`}>
        <div className="grid h-[200px] place-items-center border-b border-line px-[31%] py-4" style={{ background: `color-mix(in srgb, ${doc.style.accent} 13%, var(--panel))` }}><Thumbnail template={doc.style.template} accent={doc.style.accent} letter={type === 'letter'} /></div>
        <div className="flex items-center justify-between gap-3 p-4"><div className="min-w-0"><h3 className="truncate text-sm font-semibold">{doc.title || (type === 'resume' ? 'CV sans titre' : 'Lettre sans titre')}</h3><p className="mt-1 text-sm text-muted">{stamp.format(doc.updated)} · {templates.find(({ id }) => id === doc.style.template)?.name}</p></div><ArrowUpRight size={17} className="shrink-0 text-muted group-hover:text-brand" /></div>
      </Link>)}
      <button onClick={create} className="flex min-h-[200px] flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-brand/50 bg-tint/55 p-5 text-sm font-semibold text-brand transition-colors hover:border-brand hover:bg-tint"><span className="grid size-11 place-items-center rounded-full bg-action text-on-action"><Plus size={19} strokeWidth={1.6} /></span>{type === 'resume' ? 'Créer un CV' : 'Créer une lettre'}</button>
    </div>
    <p className="mt-6 text-sm leading-6 text-muted" role="status">{storageError ? 'Sauvegarde locale indisponible. Exporte tes documents pour garder une copie.' : 'Sauvegarde automatique dans ce navigateur, sans synchronisation entre appareils.'}</p>
  </>
}

function TextField({ label, value, change, type = 'text', placeholder, multiline }: { label: string; value: string; change: (value: string) => void; type?: string; placeholder?: string; multiline?: number }) {
  return <label className="block min-w-0 text-sm font-medium">{label}{multiline
    ? <textarea rows={multiline} value={value} onChange={(e) => change(e.target.value)} placeholder={placeholder} className={`${field} mt-1.5 resize-y`} />
    : <input type={type} value={value} onChange={(e) => change(e.target.value)} placeholder={placeholder} className={`${field} mt-1.5`} />}</label>
}

function Accordion({ title, children, initial }: { title: string; children: ReactNode; initial?: boolean }) {
  return <details open={initial || undefined} className="group rounded-lg border border-line"><summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 text-sm font-semibold text-brand hover:bg-tint group-open:bg-tint [&::-webkit-details-marker]:hidden">{title}<ChevronDown size={16} className="shrink-0 text-brand transition-transform group-open:rotate-180" /></summary><div className="space-y-3 border-t border-line p-3">{children}</div></details>
}

function ContactEditor({ doc, patch }: { doc: DocumentRecord; patch: (patch: Partial<DocumentRecord>) => void }) {
  const properties = [['name', 'Nom complet'], ['role', 'Poste cible'], ['email', 'E-mail'], ['phone', 'Téléphone'], ['location', 'Ville'], ['website', 'Site ou portfolio']] as const
  return <Accordion title={doc.type === 'resume' ? `${doc.name || 'Coordonnées'} · Coordonnées` : 'Coordonnées'} initial={doc.type !== 'resume'}>{properties.map(([key, label]) => <TextField key={key} label={label} value={doc[key]} change={(value) => patch({ [key]: value })} />)}
    {doc.type === 'resume' && <><LocalImageInput label="Photo du CV" value={doc.photo} change={(photo) => patch({ photo, design: { ...doc.design, photoShow: !!photo } })} />
      {(doc.links ?? []).map((link) => <div key={link.id} className="space-y-2 rounded-lg border border-line p-2"><TextField label="Libellé du lien" value={link.label} change={(label) => patch({ links: doc.links?.map((item) => item.id === link.id ? { ...item, label } : item) })} /><TextField label="Adresse du lien" value={link.url} change={(url) => patch({ links: doc.links?.map((item) => item.id === link.id ? { ...item, url } : item) })} /><Button variant="ghost" onClick={() => patch({ links: doc.links?.filter(({ id }) => id !== link.id) })}><Trash2 size={15} /> Retirer ce lien</Button></div>)}
      <Button variant="outline" onClick={() => patch({ links: [...(doc.links ?? []), { id: newId(), label: '', url: '' }] })}><Plus size={16} /> Ajouter un lien</Button>
    </>}
  </Accordion>
}

function SortSection({ id, label, children, move, index, length, count, initial }: { id: SectionId; label: string; children: ReactNode; move: (to: number) => void; index: number; length: number; count: number; initial?: boolean }) {
  const sortable = useSortable({ id })
  const [open, setOpen] = useState(!!initial)
  return <div ref={sortable.setNodeRef} style={{ transform: CSS.Transform.toString(sortable.transform), transition: sortable.transition, position: 'relative', zIndex: sortable.isDragging ? 1 : undefined }} className="rounded-lg border border-line bg-panel">
    <div className="flex items-center px-1"><Button variant="ghost" className="w-11 shrink-0 touch-none px-0" aria-label={`Déplacer ${label}`} {...sortable.attributes} {...sortable.listeners}><GripVertical size={16} /></Button><button type="button" className="flex min-h-12 min-w-0 flex-1 items-center justify-between gap-1 text-left text-sm font-semibold" aria-expanded={open} onClick={() => setOpen(!open)}><span className="break-words">{label}{count > 0 && <span className="ml-1.5 font-normal text-muted">({count})</span>}</span><ChevronDown size={15} className={`shrink-0 text-muted ${open ? 'rotate-180' : ''}`} /></button><Button aria-label={`Monter ${label}`} onClick={() => move(index - 1)} disabled={index === 0} variant="ghost" className="w-11 shrink-0 px-0"><ArrowUp size={15} /></Button><Button aria-label={`Descendre ${label}`} onClick={() => move(index + 1)} disabled={index === length - 1} variant="ghost" className="w-11 shrink-0 px-0"><ArrowDown size={15} /></Button></div>
    {open && <div className="space-y-2 border-t border-line p-2">{children}</div>}
  </div>
}

function ResumeContent({ doc, patch }: { doc: DocumentRecord; patch: (patch: Partial<DocumentRecord>) => void }) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))
  const [message, setMessage] = useState('')
  const [importing, setImporting] = useState(false)
  const [pasted, setPasted] = useState('')
  const [addingSection, setAddingSection] = useState(false)
  const [customTitle, setCustomTitle] = useState('')
  const [newSection, setNewSection] = useState<SectionId>()
  const [newItem, setNewItem] = useState('')
  const move = (from: number, to: number) => { if (from >= 0 && to >= 0 && to < doc.order.length) patch({ order: arrayMove(doc.order, from, to) }) }
  const patchItem = (id: string, value: Partial<Item>) => patch({ items: doc.items.map((item) => item.id === id ? { ...item, ...value } : item) })
  const add = (kind: SectionId, title = '', text = '') => {
    const id = newId()
    setNewItem(id)
    patch({ order: doc.order.includes(kind) ? doc.order : [...doc.order, kind], items: [...doc.items, { id, kind, title, context: '', period: '', text, visible: true, proof: false }] })
  }
  const addSection = (id: SectionId, title?: string) => {
    setNewSection(id)
    setAddingSection(false)
    patch({ order: [...doc.order, id], ...(title ? { sectionSettings: { ...doc.sectionSettings, [id]: { title } } } : {}) })
  }
  const pull = () => {
    const additions = importCareer().filter((entry) => !doc.items.some((item) => item.id === entry.id))
    if (additions.length) patch({ items: [...doc.items, ...additions], order: [...new Set([...doc.order, ...additions.map(({ kind }) => kind)])] })
    setMessage(additions.length ? `${additions.length} élément${additions.length > 1 ? 's importés' : ' importé'}.` : 'Aucun nouvel élément à importer.')
  }
  return <div className="space-y-4">
    <ContactEditor doc={doc} patch={patch} />
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-display text-[26px] leading-tight">Sections du CV</h2><Button variant="outline" aria-expanded={addingSection} onClick={() => setAddingSection(!addingSection)}><Plus size={16} /> Ajouter une section</Button></div>
    {addingSection && <div className="space-y-2 rounded-lg border border-line bg-soft p-3"><div className="flex flex-wrap gap-2">{cvSections.filter(([id]) => !doc.order.includes(id)).map(([id, label]) => <Button key={id} variant="outline" onClick={() => addSection(id)}>{label}</Button>)}</div><TextField label="Nom d’une section personnalisée" value={customTitle} change={setCustomTitle} /><Button disabled={!customTitle.trim()} onClick={() => { addSection(`custom-${newId()}`, customTitle.trim()); setCustomTitle('') }}>Créer la section</Button></div>}
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => over && move(doc.order.indexOf(active.id as SectionId), doc.order.indexOf(over.id as SectionId))}>
      <SortableContext items={doc.order} strategy={verticalListSortingStrategy}><div className="grid gap-2">{doc.order.map((id, index) => <SortSection key={id} id={id} index={index} length={doc.order.length} label={sectionName(doc, id)} count={doc.items.filter((item) => item.kind === id).length} initial={newSection === id} move={(to) => move(index, to)}>
        {id === 'profil' ? <TextField label="Résumé professionnel" value={doc.summary} change={(summary) => patch({ summary })} multiline={4} placeholder="Présentez votre parcours en quelques phrases." /> : <>
        {doc.items.filter((item) => item.kind === id).map((item) => <Accordion key={item.id} title={item.title || 'Nouvel élément'} initial={newItem === item.id}>
          <TextField label="Intitulé" value={item.title} change={(title) => patchItem(item.id, { title })} />
          <TextField label="Organisation, niveau ou contexte" value={item.context} change={(context) => patchItem(item.id, { context })} />
          <TextField label="Lieu" value={item.place ?? ''} change={(place) => patchItem(item.id, { place })} />
          <TextField label="Période libre" value={item.period} change={(period) => patchItem(item.id, { period, from: '', to: '', current: false })} placeholder="Ex. 2022 – 2025" />
          <Accordion title="Dates structurées"><TextField label="Début" type="date" value={item.from ?? ''} change={(from) => patchItem(item.id, { from })} />{!item.current && <TextField label="Fin" type="date" value={item.to ?? ''} change={(to) => patchItem(item.id, { to })} />}<Toggle label="En cours" checked={!!item.current} change={(current) => patchItem(item.id, { current })} /></Accordion>
          <TextField label="Adresse du lien" value={item.url ?? ''} change={(url) => patchItem(item.id, { url })} />
          <TextField label="Description (commencez une ligne par « - » pour une puce)" multiline={3} value={item.text} change={(text) => patchItem(item.id, { text })} />
          <Toggle label="Afficher dans le CV" checked={item.visible} change={(visible) => patchItem(item.id, { visible })} />
          <Button variant="ghost" onClick={() => patch({ items: doc.items.filter(({ id }) => id !== item.id) })}><Trash2 size={15} /> Retirer du CV</Button>
        </Accordion>)}
        <Button variant="ghost" onClick={() => add(id)}><Plus size={16} /> Ajouter une ligne</Button></>}
        <Button variant="ghost" onClick={() => { if (window.confirm('Retirer cette section et ses entrées du CV ?')) patch({ order: doc.order.filter((section) => section !== id), items: doc.items.filter(({ kind }) => kind !== id), ...(id === 'profil' ? { summary: '' } : {}) }) }}><Trash2 size={15} /> Retirer la section</Button>
      </SortSection>)}</div></SortableContext>
    </DndContext>
    <Accordion title="Importer du contenu"><p className="text-sm leading-5 text-muted">Les éléments importés restent modifiables dans ce CV, sans changer votre base de carrière.</p><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={pull}>Depuis ma carrière</Button><Button variant="outline" onClick={() => setImporting(!importing)} aria-expanded={importing}>Coller du texte</Button></div>
      {importing && <div className="space-y-2"><TextField label="Texte à importer" value={pasted} change={setPasted} multiline={4} /><Button disabled={!pasted.trim()} onClick={() => { setNewSection('extra'); add('extra', 'Texte importé', pasted.trim()); setPasted(''); setImporting(false); setMessage('Texte ajouté dans la section personnalisée.') }}>Ajouter au CV</Button></div>}<Toggle label="Filtrer les éléments de carrière sans preuve" checked={doc.proofOnly} change={(proofOnly) => patch({ proofOnly })} /><p role="status" className="text-sm text-muted">{message}</p></Accordion>
  </div>
}

function LetterContent({ doc, patch }: { doc: DocumentRecord; patch: (patch: Partial<DocumentRecord>) => void }) {
  const [message, setMessage] = useState('')
  const createDraft = () => {
    if (doc.body.trim() && !window.confirm('Remplacer le texte actuel par un brouillon type ?')) return
    const role = doc.role.trim() || (doc.language === 'fr' ? '[poste cible]' : '[target role]')
    const company = doc.company.trim() || (doc.language === 'fr' ? '[entreprise]' : '[company]')
    const fact = importCareer().find((item) => item.kind === 'Réalisation' && item.proof)?.title
    const body = doc.language === 'fr'
      ? `Je vous propose ma candidature au poste de ${role} chez ${company}.\n\n${fact ? `Un exemple de réalisation dans mon parcours : ${fact}. ` : ''}[Précisez ce que vous avez fait et faites le lien avec les besoins du poste.]\n\nJe serais ravi(e) d’échanger avec vous sur la manière dont je pourrais contribuer à votre équipe.`
      : `I would like to apply for the ${role} position at ${company}.\n\n[Add a relevant achievement, explain your contribution and connect it to the role.]\n\nI would welcome the opportunity to discuss how I could contribute to your team.`
    patch({ body, ...(doc.subject.trim() ? {} : { subject: doc.language === 'fr' ? `Candidature · ${role}` : `Application · ${role}` }) })
    setMessage('Brouillon type ajouté. Remplacez les passages entre crochets avant l’envoi.')
  }
  return <div className="space-y-4"><ContactEditor doc={doc} patch={patch} />
    <Accordion title="Destinataire et objet" initial>
      <TextField label="Entreprise" value={doc.company} change={(company) => patch({ company })} />
      <TextField label="Destinataire" value={doc.recipient} change={(recipient) => patch({ recipient })} />
      <TextField label="Date" type="date" value={doc.date} change={(date) => patch({ date })} />
      <TextField label="Objet" value={doc.subject} change={(subject) => patch({ subject })} />
    </Accordion>
    <Button variant="outline" onClick={createDraft}><FileText size={16} /> Insérer un brouillon type</Button><p role="status" className="text-sm text-muted">{message}</p>
    <TextField label="Formule d’appel" value={doc.greeting} change={(greeting) => patch({ greeting })} />
    <TextField label="Corps de la lettre" multiline={8} value={doc.body} change={(body) => patch({ body })} placeholder="Expliquez pourquoi vous postulez et donnez un exemple pertinent." />
    <TextField label="Formule de politesse" value={doc.closing} change={(closing) => patch({ closing })} />
  </div>
}

function SelectField({ label, value, options, change }: { label: string; value: string; options: readonly (readonly [string, string])[]; change: (value: string) => void }) {
  return <label className="block text-sm font-medium">{label}<select value={value} className={`${field} mt-1.5`} onChange={(e) => change(e.target.value)}>{options.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
}

function StyleEditor({ doc, patch }: { doc: DocumentRecord; patch: (patch: Partial<DocumentRecord>) => void }) {
  const resumes = useDocuments((state) => state.docs).filter(({ type }) => type === 'resume')
  const set = (style: Partial<Style>) => patch({ style: { ...doc.style, ...style } })
  return <div className="space-y-5">
    {doc.type === 'letter' && resumes.length > 0 && <label className="block text-sm font-medium">Reprendre le style d’un CV<select value="" className={`${field} mt-1.5`} onChange={(e) => { const resume = resumes.find(({ id }) => id === e.target.value); if (resume) set(resume.style) }}><option value="">Choisir un CV</option>{resumes.map((resume) => <option key={resume.id} value={resume.id}>{resume.title || 'CV sans titre'}</option>)}</select></label>}
    <fieldset><legend className="mb-2 text-sm font-semibold">Modèles de document</legend><div className="grid grid-cols-2 gap-2">{templates.map((template) => <button key={template.id} aria-pressed={template.id === doc.style.template} onClick={() => set({ template: template.id })} className={`min-w-0 rounded-lg border p-2 text-left ${template.id === doc.style.template ? 'border-brand bg-tint' : 'border-line hover:bg-soft'}`}><div className="mx-auto mb-2 h-20 max-w-[72px]"><Thumbnail template={template.id} accent={doc.style.accent} letter={doc.type === 'letter'} /></div><span className="block text-sm font-semibold">{template.name}</span><span className="block text-sm leading-5 text-muted">{template.description}</span></button>)}</div></fieldset>
    <fieldset><legend className="mb-2 text-sm font-semibold">Couleur d’accent</legend><div className="flex flex-wrap gap-2">{accents.map(({ value, name }) => <button key={value} title={name} aria-label={name} aria-pressed={doc.style.accent === value} onClick={() => set({ accent: value })} className={`grid size-11 place-items-center rounded-full border ${doc.style.accent === value ? 'border-ink' : 'border-line'}`}><span className="grid size-8 place-items-center rounded-full text-white" style={{ background: value }}>{doc.style.accent === value && <Check size={16} />}</span></button>)}</div></fieldset>
    <SelectField label="Typographie" value={doc.style.font} options={([['sans', 'Inter'], ['serif', 'Newsreader'], ['mono', 'Monospace']])} change={(font) => set({ font: font as Style['font'] })} />
    <SelectField label="Espacement" value={doc.style.density} options={([['normal', 'Confortable'], ['compact', 'Compact']])} change={(density) => set({ density: density as Style['density'] })} />
    <SelectField label="Format du papier" value={doc.style.paper} options={([['A4', 'A4'], ['letter', 'US Letter']])} change={(paper) => set({ paper: paper as Style['paper'] })} />
    <SelectField label="Langue des libellés et de la date" value={doc.language} options={([['fr', 'Français'], ['en', 'English']])} change={(language) => patch({ language: language as DocumentRecord['language'] })} />
  </div>
}

function LetterPaper({ doc, printing = false }: { doc: DocumentRecord; printing?: boolean }) {
  const { template, font, density, accent } = doc.style
  const gap = density === 'compact' ? 'space-y-3' : 'space-y-5'
  const { width, height, marginX, marginY } = paperMetrics(doc)
  return <article aria-label="Aperçu de la lettre" lang={doc.language} style={{ '--doc-accent': accent, ...(printing ? {} : { width: `${width}mm`, minHeight: `${height}mm`, padding: `${marginY}mm ${marginX}mm` }) } as CSSProperties} className={`bg-white text-[#282923] [overflow-wrap:anywhere] ${font === 'serif' ? 'font-display' : font === 'mono' ? 'font-mono' : 'font-sans'} ${gap}`}>
    <header className={`break-inside-avoid border-b border-[#dbd9cf] pb-4 ${template === 'editorial' ? 'text-center' : ''} ${template === 'ligne' ? 'rounded-sm bg-[var(--doc-accent)] px-4 pt-4 text-white print:[print-color-adjust:exact]' : ''}`}>
      <h2 className="text-[32px] leading-[1.04] font-semibold tracking-tight">{doc.name || (printing ? '' : doc.language === 'fr' ? 'Votre nom' : 'Your name')}</h2>
      {doc.role && <p className={`mt-1 text-sm font-semibold ${template === 'ligne' ? 'text-white' : 'text-[var(--doc-accent)]'}`}>{doc.role}</p>}
      {contact(doc).length > 0 && <p className={`mt-2 text-sm leading-5 ${template === 'ligne' ? 'text-white' : 'text-[#605f54]'}`}>{contact(doc).join(' · ')}</p>}
    </header>
    <div className={`${gap} text-sm leading-[1.65]`}>
      {(doc.company || doc.recipient || doc.date) && <div className="flex flex-wrap justify-between gap-x-4"><div>{doc.recipient && <p>{doc.recipient}</p>}{doc.company && <p className="font-semibold">{doc.company}</p>}</div>{dateLabel(doc) && <p>{dateLabel(doc)}</p>}</div>}
      {doc.subject && <h3 className="font-bold text-[var(--doc-accent)]">{doc.subject}</h3>}
      {doc.greeting && <p>{doc.greeting}</p>}
      {doc.body ? doc.body.split(/\n\s*\n/).map((paragraph, i) => <p key={i} className="whitespace-pre-wrap">{paragraph}</p>) : !printing && <p className="text-[#605f54]">Le texte de la lettre apparaîtra ici.</p>}
      <div>{doc.closing && <p>{doc.closing}</p>}{doc.name && <p className="mt-2 font-semibold">{doc.name}</p>}</div>
    </div>
  </article>
}

function SheetPreview({ doc, expanded }: { doc: DocumentRecord; expanded: boolean }) {
  const stage = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const paper = paperMetrics(doc)
  const [scale, setScale] = useState(.5)
  const [overflow, setOverflow] = useState(false)
  const [actual, setActual] = useState(false)
  const Paper = doc.type === 'resume' ? CvPaper : LetterPaper
  const manualBreak = doc.type === 'resume' && doc.order.some((id) => doc.sectionSettings?.[id]?.breakBefore && !doc.sectionSettings[id]?.hidden && (id === 'profil' ? doc.summary.trim() : visibleSections(doc).some((section) => section.id === id)))
  useEffect(() => {
    const frame = stage.current, page = sheet.current
    if (!frame || !page) return
    const update = () => {
      if (frame.clientWidth > 0) setScale(Math.min(1, frame.clientWidth / (paper.width * 96 / 25.4) - .003))
      setOverflow(page.offsetHeight > paper.height * 96 / 25.4 + 2)
    }
    const observer = new ResizeObserver(update)
    observer.observe(frame)
    observer.observe(page)
    update()
    return () => observer.disconnect()
  }, [paper.width, paper.height])
  return <section aria-label="Aperçu en direct" className={`${frame} min-w-0 overflow-hidden bg-soft min-[1180px]:sticky min-[1180px]:top-20 min-[1180px]:max-h-[calc(100dvh-6rem)] min-[1180px]:overflow-auto ${expanded ? '' : 'hidden min-[1180px]:block'}`}>
    <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-line bg-panel px-3 py-1 sm:px-4">
      <div className="py-1"><p className="text-sm font-semibold text-ink">Aperçu en direct</p><p className="text-sm text-muted">{doc.style.paper === 'A4' ? 'A4' : 'US Letter'} · {paper.width} × {paper.height} mm</p></div>
      <div className="flex gap-1"><Button variant={!actual ? 'default' : 'ghost'} aria-pressed={!actual} className="px-2.5" onClick={() => setActual(false)}>Ajuster</Button><Button variant={actual ? 'default' : 'ghost'} aria-pressed={actual} className="px-2.5" onClick={() => setActual(true)}>100 %</Button></div>
    </div>
    {(manualBreak || overflow) && <p role="status" className="border-b border-line bg-clay-soft px-4 py-2 text-sm text-clay">{manualBreak ? 'Des sauts de page sont définis. Consultez les pages définitives dans le dialogue PDF.' : 'Le contenu dépasse une feuille. Le navigateur répartira le document sur plusieurs pages.'}</p>}
    <div className="bg-[radial-gradient(circle_at_1px_1px,var(--line)_1px,transparent_0)] bg-[length:14px_14px] p-3 sm:p-4">
      <div ref={stage} className="min-w-0 overflow-auto p-px"><div ref={sheet} className={`${actual ? '' : 'mx-auto'} w-fit shadow-[0_0_0_1px_#c9c3b7,0_8px_24px_#29261b1c]`} style={{ zoom: actual ? 1 : Math.max(.05, scale) }}><Paper doc={doc} /></div></div>
    </div>
  </section>
}

function exportText(doc: DocumentRecord) {
  const blocks = doc.type === 'resume'
    ? doc.order.flatMap((key) => key === 'profil' ? doc.sectionSettings?.profil?.hidden || !doc.summary ? [] : [`${sectionName(doc, key)}\n${doc.summary}`] : visibleSections(doc).filter(({ id }) => id === key).map(({ id, items }) => [sectionName(doc, id), ...items.map((item) => [[item.title, item.context, item.place, itemPeriod(item, doc)].filter(Boolean).join(' — '), item.text, item.url].filter(Boolean).join('\n'))].join('\n')))
    : [[doc.recipient, doc.company, dateLabel(doc)].filter(Boolean).join('\n'), doc.subject, doc.greeting, doc.body, [doc.closing, doc.name].filter(Boolean).join('\n')]
  const blob = new Blob([[doc.name, doc.role, contact(doc).join(' · '), '', ...blocks.filter(Boolean)].join('\n\n')], { type: 'text/plain;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${doc.title.trim().replace(/[^\p{L}\p{N} -]/gu, '').trim() || 'document-sira'}.txt`
  anchor.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

type EditorTab = 'content' | 'design'
export function DocumentEditor({ type }: { type: DocType }) {
  const { id } = useParams()
  const location = useLocation()
  const { docs, update, save, remove, history, undo, redo } = useDocuments()
  const storageError = useDocumentStorage((state) => state.error)
  const doc = docs.find((item) => item.id === id && item.type === type)
  const navigate = useNavigate()
  const [tab, setTab] = useState<EditorTab>('content')
  const [preview, setPreview] = useState(false)
  const [printing, setPrinting] = useState(false)
  const [printError, setPrintError] = useState('')
  useEffect(() => { setTab('content'); setPreview(false) }, [id])
  if (!doc) return <><StudioTitle title="Document introuvable" subtitle="Ce brouillon n’est pas disponible dans ce navigateur." /><Button asChild><Link to={home(type)}>Retour à {type === 'resume' ? 'mes CV' : 'mes lettres'}</Link></Button></>
  const design = designOf(doc)
  const paper = paperMetrics(doc)
  const numbered = type === 'resume' && design.footerPage
  const Paper = type === 'resume' ? CvPaper : LetterPaper
  const patch = (change: Partial<DocumentRecord>) => update(doc.id, change)
  const openPrint = async () => {
    setPrinting(true)
    setPrintError('')
    const title = document.title
    try {
      await Promise.allSettled([document.fonts.load('400 14px Inter'), document.fonts.load('500 28px Newsreader'), document.fonts.load('700 28px Inter'), document.fonts.load('700 28px Newsreader')])
      document.title = doc.title.trim() || 'SIRA'
      window.print()
    } catch {
      setPrintError('Impossible d’ouvrir le dialogue PDF. Essayez depuis un navigateur qui autorise l’impression.')
    } finally {
      document.title = title
      setPrinting(false)
    }
  }
  const duplicate = () => {
    const copy = { ...doc, id: newId(), title: `${doc.title || 'Document'} — copie`, updated: Date.now() }
    save(copy)
    navigate(`${home(type)}/${copy.id}`)
  }
  const matchLetter = () => {
    const letter = { ...docBase('letter', doc.name, doc.style), title: `Lettre · ${doc.title || doc.role || 'Candidature'}`, email: doc.email, phone: doc.phone, location: doc.location, website: doc.website, role: doc.role, language: doc.language, ...(doc.language === 'en' ? { greeting: 'Dear Hiring Team,', closing: 'Kind regards,' } : {}) }
    save(letter)
    navigate(`/lettres/${letter.id}`)
  }
  return <>
    <div className="mb-5 min-w-0 rounded-2xl border border-line bg-gradient-to-br from-tint via-panel to-clay-soft p-4 sm:px-6 sm:py-5"><p className="inline-flex items-center gap-2 text-sm font-semibold text-brand"><FileText size={17} />{type === 'resume' ? 'Studio CV' : 'Studio de lettre'}</p><h1 className="mt-2 font-display text-4xl leading-tight tracking-tight break-words sm:text-5xl">{doc.title || 'Sans titre'}</h1><p role="status" className="mt-1 text-sm text-muted">{storageError ? 'Sauvegarde indisponible. Exporte le document pour garder une copie.' : 'Sauvegarde automatique dans ce navigateur.'}</p></div>
    {location.state?.imported && <p className="mb-4 rounded-lg border border-line bg-soft p-3 text-sm text-muted">Texte importé dans un nouveau CV. Vérifie l’ordre des rubriques et les coordonnées : la mise en page d’origine n’est pas reprise.</p>}
    <div className={`${frame} mb-4 flex flex-wrap items-center justify-between gap-2 p-2 min-[1180px]:sticky min-[1180px]:top-2 min-[1180px]:z-20`}>
      <div className="flex flex-wrap items-center gap-1"><Button asChild variant="ghost"><Link to={home(type)}><ArrowLeft size={16} /> {titleFor(type)}</Link></Button>
        <nav aria-label="Panneau d’édition" className="flex flex-wrap gap-1 rounded-lg bg-soft p-1">{([['content', 'Contenu'], ['design', type === 'resume' ? 'Personnaliser' : 'Design']] as const).map(([value, title]) => <Button key={value} variant={tab === value ? 'default' : 'ghost'} aria-pressed={tab === value} className="px-2.5" onClick={() => { setTab(value); setPreview(false) }}>{title}</Button>)}</nav>
      </div>
      <div className="flex flex-wrap items-center gap-1"><select aria-label="Changer de document" value={doc.id} className={`${field} max-w-36`} onChange={(e) => navigate(`${home(type)}/${e.target.value}`)}>{docs.filter((item) => item.type === type).map((item) => <option key={item.id} value={item.id}>{item.title || 'Sans titre'}</option>)}</select>
        <Button variant="ghost" aria-label="Annuler la dernière modification" title="Annuler" className="w-11 px-0" disabled={!history[doc.id]?.past.length} onClick={() => undo(doc.id)}><Undo2 size={17} /></Button>
        <Button variant="ghost" aria-label="Rétablir la modification" title="Rétablir" className="w-11 px-0" disabled={!history[doc.id]?.next.length} onClick={() => redo(doc.id)}><Redo2 size={17} /></Button>
        <Button variant="outline" className="border-clay/45 bg-clay-soft text-clay hover:border-clay hover:bg-clay-soft" disabled={printing} onClick={() => void openPrint()}><Download size={17} /> {printing ? 'Préparation…' : 'Exporter en PDF'}</Button></div>
    </div>
    <p className="mb-4 text-sm text-muted" role={printError ? 'alert' : undefined}>{printError || (numbered ? 'Numérotation SIRA activée. Dans le dialogue PDF, décochez les en-têtes et pieds de page du navigateur pour ne garder que cette numérotation.' : 'Dans le dialogue, choisissez « Enregistrer au format PDF ». Gardez les marges par défaut : SIRA réserve ses propres marges, sans titre, URL, date ni numéro ajoutés par le navigateur.')}</p>
    <div className="mb-4 flex flex-wrap gap-2 min-[1180px]:hidden"><Button variant={preview ? 'outline' : 'default'} aria-pressed={!preview} onClick={() => setPreview(false)}>Modifier</Button><Button variant={preview ? 'default' : 'outline'} aria-pressed={preview} onClick={() => setPreview(true)}>Voir l’aperçu</Button></div>
    <div className={`grid items-start gap-5 ${type === 'resume' && tab === 'design' ? 'min-[1180px]:grid-cols-[minmax(400px,46%)_minmax(0,1fr)]' : 'min-[1180px]:grid-cols-[minmax(290px,350px)_minmax(0,1fr)]'}`}>
      <section aria-label="Réglages du document" className={`${frame} min-w-0 ${preview ? 'hidden min-[1180px]:block' : ''}`}>
        <div key={`${doc.id}-${tab}`} className="space-y-4 p-3 sm:p-4">
          {tab === 'content' && <><TextField label="Nom du document" value={doc.title} change={(title) => patch({ title })} />{type === 'resume' ? <ResumeContent doc={doc} patch={patch} /> : <LetterContent doc={doc} patch={patch} />}</>}
          {tab === 'design' && (type === 'resume' ? <CvDesignPanel doc={doc} patch={patch} /> : <StyleEditor doc={doc} patch={patch} />)}
        </div>
        <details className="border-t border-line"><summary className="flex min-h-12 cursor-pointer items-center px-4 text-sm font-semibold">Actions du document</summary><div className="flex flex-wrap gap-1 px-3 pb-3">
          {type === 'resume' && <Button variant="ghost" onClick={matchLetter}><Mail size={15} /> Créer une lettre assortie</Button>}<Button variant="ghost" onClick={duplicate}><Copy size={15} /> Dupliquer</Button><Button variant="ghost" onClick={() => exportText(doc)}><Download size={15} /> Exporter en texte</Button><Button variant="ghost" onClick={() => { if (window.confirm('Supprimer ce brouillon ?')) { remove(doc.id); navigate(home(type)) } }}><Trash2 size={15} /> Supprimer</Button>
        </div></details>
      </section>
      <SheetPreview key={doc.id} doc={doc} expanded={preview} />
    </div>
    {createPortal(<div id="sira-print-document" className="hidden print:block">
      <style>{`@page { size: ${paper.width}mm ${paper.height}mm; margin: ${numbered ? `${paper.marginY}mm ${paper.marginX}mm` : '0'}; ${numbered ? '@bottom-right { content: counter(page); color: #282923; font: 10pt sans-serif; }' : ''} }`}</style>
      {numbered ? <Paper doc={doc} printing /> :
        // Leave the browser's page margin empty; the document supplies its own repeated gutters.
        <table role="presentation" className="w-full table-fixed border-collapse">
          <thead aria-hidden="true" className="break-inside-avoid"><tr><td style={{ height: `${paper.marginY}mm` }} /></tr></thead>
          <tbody><tr><td style={{ paddingInline: `${paper.marginX}mm` }}><Paper doc={doc} printing /></td></tr></tbody>
          <tfoot aria-hidden="true" className="break-inside-avoid"><tr><td style={{ height: `${paper.marginY}mm` }} /></tr></tfoot>
        </table>}
    </div>, document.body)}
  </>
}

export function ApplicationTracker() {
  const { jobs, docs, saveJob, removeJob } = useDocuments()
  const [filter, setFilter] = useState('')
  const [draft, setDraft] = useState<Job | null>(null)
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (draft && dialog && !dialog.open) dialog.showModal()
    if (!draft && dialog?.open) dialog.close()
  }, [draft])
  const patch = (key: keyof Job, value: string) => setDraft((job) => job ? { ...job, [key]: value } : null)
  const rows = jobs.filter(({ status }) => !filter || status === filter)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!draft?.company.trim() || !draft.role.trim()) return
    saveJob({ ...draft, company: draft.company.trim(), role: draft.role.trim() })
    setDraft(null)
  }
  return <>
    <StudioTitle title="Suivi des candidatures" subtitle="Notez les postes qui vous intéressent et retrouvez les documents envoyés pour chacun." action={<Button onClick={() => setDraft(blankJob())}><Plus size={17} /> Ajouter une candidature</Button>} />
    <StudioNav />
    <div className="mb-5 flex flex-wrap gap-2" aria-label="Filtrer les candidatures">{['', ...statuses].map((status) => <Button key={status} variant={filter === status ? 'default' : 'outline'} aria-pressed={filter === status} onClick={() => setFilter(status)}>{status || 'Toutes'} ({jobs.filter((job) => !status || job.status === status).length})</Button>)}</div>
    <section className={`${frame} divide-y divide-line`} aria-label="Candidatures">{rows.length ? rows.map((job) => <div key={job.id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div className="flex min-w-0 items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-md bg-soft text-muted"><BriefcaseBusiness size={17} /></span><div className="min-w-0"><h2 className="text-sm font-semibold break-words">{job.role}</h2><p className="text-sm text-muted">{job.company} · {job.status}</p></div></div><div className="flex flex-wrap items-center gap-2">{job.resume && <Button asChild variant="ghost"><Link to={`/cv/${job.resume}`}>CV <ArrowUpRight size={14} /></Link></Button>}{job.letter && <Button asChild variant="ghost"><Link to={`/lettres/${job.letter}`}>Lettre <ArrowUpRight size={14} /></Link></Button>}<Button variant="outline" onClick={() => setDraft({ ...job })}>Modifier <ArrowRight size={15} /></Button></div></div>) : <p className="p-5 text-sm text-muted">Aucune candidature pour ce statut.</p>}</section>
    <dialog ref={ref} aria-label="Modifier une candidature" onCancel={(event) => { event.preventDefault(); setDraft(null) }} onClick={(event) => { if (event.target === event.currentTarget) setDraft(null) }} className={`m-auto max-h-[90dvh] w-[min(92vw,520px)] overflow-auto bg-panel text-ink shadow-2xl backdrop:bg-black/40 ${frame}`}>
      {draft && <form onSubmit={submit} className="space-y-3 p-4 sm:p-6">
        <div className="flex items-center justify-between gap-2"><h2 className="font-display text-3xl">Candidature</h2><Button type="button" variant="ghost" className="w-11 px-0" aria-label="Fermer" onClick={() => setDraft(null)}><X size={17} /></Button></div>
        <label className="block text-sm font-medium">Entreprise<input required autoFocus className={`${field} mt-1.5`} value={draft.company} onChange={(e) => patch('company', e.target.value)} /></label>
        <label className="block text-sm font-medium">Intitulé du poste<input required className={`${field} mt-1.5`} value={draft.role} onChange={(e) => patch('role', e.target.value)} /></label>
        <SelectField label="Statut" value={draft.status} options={statuses.map((status) => [status, status])} change={(value) => patch('status', value)} />
        <TextField label="Lien vers l’offre" type="url" value={draft.url} change={(value) => patch('url', value)} />
        {/^https?:\/\//i.test(draft.url) && <a target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-brand" href={draft.url}>Ouvrir l’offre <ArrowUpRight size={15} /></a>}
        <TextField label="Date de suivi" type="date" value={draft.date} change={(value) => patch('date', value)} />
        <SelectField label="CV associé" value={draft.resume} options={([['', 'Aucun CV'], ...docs.filter(({ type }) => type === 'resume').map(({ id, title }) => [id, title] as const)])} change={(value) => patch('resume', value)} />
        <SelectField label="Lettre associée" value={draft.letter} options={([['', 'Aucune lettre'], ...docs.filter(({ type }) => type === 'letter').map(({ id, title }) => [id, title] as const)])} change={(value) => patch('letter', value)} />
        <TextField label="Notes ou tâche de suivi" multiline={3} value={draft.note} change={(value) => patch('note', value)} />
        <div className="flex flex-wrap justify-between gap-2"><Button type="submit">Enregistrer</Button>{jobs.some(({ id }) => id === draft.id) && <Button type="button" variant="ghost" onClick={() => { if (window.confirm('Supprimer cette candidature ?')) { removeJob(draft.id); setDraft(null) } }}><Trash2 size={15} /> Supprimer</Button>}</div>
      </form>}
    </dialog>
  </>
}
