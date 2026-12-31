import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, Check, Columns2, Download, FileText, LayoutPanelTop, Rows3, Upload } from 'lucide-react'
import { arrayMove } from '@dnd-kit/sortable'
import Button from './Button'
import { accents, designOf, getSectionTitle, templateDesign, templates, updateSection, useDocuments, type AccentPart, type CvDesign, type DocumentRecord, type SectionSettings } from '@client/documents'
import { exportPreset, readPreset } from '@core/documentImport'

const field = 'min-h-11 w-full rounded-md border border-line bg-panel px-3 py-2 text-sm'
const tabs = ['Disposition', 'Document', 'Modèles', 'Tailles', 'Espacement', 'Entrées', 'Titres', 'Polices', 'Couleurs', 'En-tête', 'Photo', 'Liens', 'Pied de page', 'Sections'] as const
type Category = typeof tabs[number]
const sectionId = (category: Category) => `cv-design-${tabs.indexOf(category)}`
function DesignSection({ title, children }: { title: Category; children: ReactNode }) {
  return <section id={sectionId(title)} tabIndex={-1} aria-label={title} className="scroll-mt-28 space-y-4 rounded-xl border border-line bg-panel p-3 sm:p-4"><h2 className="border-b border-line pb-2 font-display text-[26px] leading-tight text-brand">{title}</h2>{children}</section>
}
const fonts = [['sans', 'Inter'], ['serif', 'Newsreader'], ['classic', 'Georgia'], ['mono', 'Monospace']] as const
const targets: [AccentPart, string][] = [['name', 'Nom'], ['role', 'Poste'], ['headings', 'Titres de section'], ['rules', 'Filets'], ['contact', 'Icônes de contact'], ['dates', 'Dates'], ['entry', 'Intitulés'], ['subtitle', 'Sous-titres'], ['links', 'Icônes de lien'], ['marks', 'Puces et bordures']]

function Select({ label, value, options, change }: { label: string; value: string; options: readonly (readonly [string, string])[]; change: (value: string) => void }) {
  return <label className="block text-sm font-medium">{label}<select className={`${field} mt-1.5`} value={value} onChange={(e) => change(e.target.value)}>{options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select></label>
}

function Choices({ label, value, options, change }: { label: string; value: string; options: readonly (readonly [string, string])[]; change: (value: string) => void }) {
  return <fieldset><legend className="mb-2 text-sm font-medium">{label}</legend><div className="flex flex-wrap gap-2">{options.map(([key, text]) => <Button key={key} variant="outline" className={value === key ? 'border-brand bg-tint text-brand' : ''} aria-pressed={value === key} onClick={() => change(key)}>{text}</Button>)}</div></fieldset>
}

function Range({ label, value, min, max, step = 1, unit = '', change }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; change: (value: number) => void }) {
  const stepTo = (direction: number) => change(Math.min(max, Math.max(min, Math.round((value + direction * step) * 100) / 100)))
  return <div><div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm font-medium"><span>{label}</span><span className="rounded-md bg-tint px-2 py-0.5 text-brand tabular-nums">{value}{unit}</span></div><div className="mt-1 flex items-center gap-1.5"><input aria-label={label} className="h-11 min-w-0 flex-1 accent-brand" type="range" min={min} max={max} step={step} value={value} onChange={(e) => change(Number(e.target.value))} /><Button variant="outline" className="w-11 px-0" aria-label={`Réduire : ${label}`} disabled={value <= min} onClick={() => stepTo(-1)}>−</Button><Button variant="outline" className="w-11 px-0" aria-label={`Augmenter : ${label}`} disabled={value >= max} onClick={() => stepTo(1)}>+</Button></div></div>
}

export function Toggle({ label, checked, change }: { label: string; checked: boolean; change: (value: boolean) => void }) {
  return <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-4 shrink-0 accent-brand" checked={checked} onChange={(e) => change(e.target.checked)} />{label}</label>
}

export function LocalImageInput({ label, value, change }: { label: string; value?: string; change: (value: string) => void }) {
  const [notice, setNotice] = useState('')
  return <div><label className="block text-sm font-medium">{label}<input type="file" accept="image/png,image/jpeg,image/webp" className={`${field} mt-1.5 file:mr-2 file:text-sm`} onChange={(e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2_000_000) { setNotice('Choisissez un PNG, JPEG ou WebP de moins de 2 Mo.'); return }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') return
      const data = reader.result, image = new Image()
      image.onload = () => { change(data); setNotice('Image ajoutée au brouillon.') }
      image.onerror = () => setNotice('Cette image ne peut pas être ouverte.')
      image.src = data
    }
    reader.onerror = () => setNotice('Lecture de l’image impossible.')
    reader.readAsDataURL(file)
  }} /></label>{value && <Button variant="ghost" onClick={() => { change(''); setNotice('Image retirée.') }}>Retirer l’image</Button>}<p role="status" className="text-sm text-muted">{notice}</p></div>
}

export function CvDesignPanel({ doc, patch }: { doc: DocumentRecord; patch: (value: Partial<DocumentRecord>) => void }) {
  const [active, setActive] = useState<Category>('Disposition')
  const [presetName, setPresetName] = useState('')
  const [notice, setNotice] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const { presets, savePreset, addPreset } = useDocuments()
  useEffect(() => {
    function track() {
      let current: Category = tabs[0]
      for (const category of tabs) {
        const block = document.getElementById(sectionId(category))
        if (block && block.getBoundingClientRect().top <= 125) current = category
      }
      setActive(current)
    }
    track()
    window.addEventListener('scroll', track, { passive: true })
    window.addEventListener('resize', track)
    return () => { window.removeEventListener('scroll', track); window.removeEventListener('resize', track) }
  }, [])
  const design = designOf(doc)
  const change = <Key extends keyof CvDesign>(key: Key, value: CvDesign[Key]) => patch({ design: { ...doc.design, [key]: value } })
  const select = <Key extends keyof CvDesign>(key: Key, label: string, options: readonly (readonly [string, string])[]) => <Select label={label} value={String(design[key])} options={options} change={(value) => change(key, value as CvDesign[Key])} />
  const choices = <Key extends keyof CvDesign>(key: Key, label: string, options: readonly (readonly [string, string])[]) => <Choices label={label} value={String(design[key])} options={options} change={(value) => change(key, value as CvDesign[Key])} />
  const range = (key: 'size' | 'nameSize' | 'roleSize' | 'headingSize' | 'entrySize' | 'spacing' | 'leading' | 'marginX' | 'marginY' | 'width', label: string, min: number, max: number, unit = ' px', step = 1) => <Range label={label} value={design[key]} min={min} max={max} unit={unit} step={step} change={(value) => change(key, value)} />
  const toggle = (key: 'uppercase' | 'photoShow' | 'photoGray' | 'underline' | 'footerPage' | 'footerEmail' | 'footerName', label: string) => <Toggle label={label} checked={design[key]} change={(value) => change(key, value)} />
  return <div className="grid min-w-0 items-start gap-3 sm:grid-cols-[124px_minmax(0,1fr)]">
    <nav aria-label="Raccourcis de personnalisation" className="sticky top-0 z-10 min-w-0 overflow-x-auto rounded-md border border-line bg-soft p-1 sm:top-4 sm:max-h-[calc(100dvh-2rem)] sm:overflow-y-auto min-[1180px]:top-20 min-[1180px]:max-h-[calc(100dvh-5.5rem)]">
      <div className="flex w-max gap-1 sm:grid sm:w-auto">{tabs.map((title) => <a key={title} href={`#${sectionId(title)}`} aria-current={active === title ? 'location' : undefined} onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
        const section = document.getElementById(sectionId(title))
        if (!section) return
        event.preventDefault()
        setActive(title)
        section.focus({ preventScroll: true })
        section.scrollIntoView({ block: 'start' })
      }} className={`flex min-h-11 items-center rounded-md px-2 text-sm ${active === title ? 'bg-tint font-semibold text-brand' : 'text-muted hover:bg-panel hover:text-ink'}`}>{title}</a>)}</div>
    </nav>
    <div className="min-w-0 space-y-4">
      <DesignSection title="Disposition">
        <fieldset><legend className="mb-2 text-sm font-medium">Colonnes</legend><div className="grid grid-cols-3 gap-2">{([{ id: 'one', label: 'Une', icon: Rows3 }, { id: 'two', label: 'Deux', icon: Columns2 }, { id: 'mixed', label: 'Mixte', icon: LayoutPanelTop }] as const).map(({ id, label, icon: Icon }) => <button key={id} aria-pressed={design.layout === id} onClick={() => change('layout', id)} className={`grid min-h-[64px] content-center justify-items-center gap-1 rounded-md border text-sm ${design.layout === id ? 'border-brand bg-tint text-brand' : 'border-line hover:bg-soft'}`}><Icon size={18} />{label}</button>)}</div></fieldset>
        {choices('header', 'Position de l’en-tête', [['top', 'En haut'], ['left', 'À gauche'], ['right', 'À droite']])}
        {design.layout !== 'one' && range('width', 'Largeur de la colonne gauche', 35, 65, ' %')}
        <p className="text-sm leading-5 text-muted">Déplacez les sections ici. Dans « Sections », choisissez leur colonne et ajoutez des sauts de page.</p>
        <div className="divide-y divide-line">{doc.order.map((id, index) => <div key={id} className="flex min-h-12 items-center gap-1"><span className="min-w-0 flex-1 break-words text-sm">{getSectionTitle(doc, id)}</span><Button variant="ghost" aria-label={`Monter ${getSectionTitle(doc, id)}`} className="w-11 shrink-0 px-0" disabled={!index} onClick={() => patch({ order: arrayMove(doc.order, index, index - 1) })}><ArrowUp size={15} /></Button><Button variant="ghost" aria-label={`Descendre ${getSectionTitle(doc, id)}`} className="w-11 shrink-0 px-0" disabled={index === doc.order.length - 1} onClick={() => patch({ order: arrayMove(doc.order, index, index + 1) })}><ArrowDown size={15} /></Button></div>)}</div>
      </DesignSection>
      <DesignSection title="Document">
        <Select label="Langue du document" value={doc.language} options={[['fr', 'Français'], ['en', 'English']]} change={(language) => patch({ language: language as DocumentRecord['language'] })} />
        {select('date', 'Format des dates', [['long', 'Date en toutes lettres'], ['dmy', 'JJ/MM/AAAA'], ['mdy', 'MM/JJ/AAAA'], ['ymd', 'AAAA-MM-JJ']])}
        <Select label="Format du papier" value={doc.style.paper} options={[['A4', 'A4'], ['letter', 'US Letter']]} change={(paper) => patch({ style: { ...doc.style, paper: paper as DocumentRecord['style']['paper'] } })} />
      </DesignSection>
      <DesignSection title="Modèles">
        <div className="grid grid-cols-2 gap-2">{templates.map(({ id, name, description }) => <button key={id} aria-pressed={doc.style.template === id} className={`min-w-0 rounded-lg border p-2 text-left text-sm ${doc.style.template === id ? 'border-brand bg-tint text-brand' : 'border-line hover:bg-soft'}`} onClick={() => patch({ style: { ...doc.style, template: id }, design: { ...templateDesign(id) } })}><span className={`mb-1.5 flex items-center justify-between gap-1 ${id === 'atelier' ? 'text-clay' : 'text-brand'}`}>{id === 'atelier' ? <LayoutPanelTop size={19} /> : <FileText size={19} />}{doc.style.template === id && <Check size={15} />}</span><span className="block font-semibold">{name}</span><span className="block text-muted">{description}</span></button>)}</div>
        {presets.length > 0 && <Select label="Appliquer un modèle enregistré" value="" options={[['', 'Choisir un modèle'], ...presets.map(({ id, name }) => [id, name] as const)]} change={(id) => { const preset = presets.find((item) => item.id === id); if (preset) patch({ style: preset.style, design: preset.design, backgroundImage: preset.backgroundImage }) }} />}
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (presetName.trim()) { savePreset(doc, presetName.trim()); setNotice('Modèle ajouté à ta liste.'); setPresetName('') } }}><label className="block text-sm font-medium">Nom du nouveau modèle<input className={`${field} mt-1.5`} value={presetName} onChange={(e) => setPresetName(e.target.value)} /></label><Button type="submit" variant="outline" disabled={!presetName.trim()}>Enregistrer ce style</Button></form>
        <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => fileInput.current?.click()}><Upload size={16} /> Importer un modèle</Button><Button variant="ghost" onClick={() => exportPreset(doc)}><Download size={16} /> Exporter le style</Button></div>
        <input ref={fileInput} type="file" className="hidden" accept=".json,application/json" aria-label="Fichier modèle SIRA" onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ''; if (!file) return; try { const preset = await readPreset(file); addPreset(preset); setNotice(`« ${preset.name} » est disponible dans la liste des modèles.`) } catch (error) { setNotice(error instanceof Error ? error.message : 'Import du modèle impossible.') } }} />
        <p className="text-sm text-muted">Les fichiers JSON SIRA transfèrent la mise en forme, pas le contenu du CV.</p><p role="status" className="text-sm text-brand">{notice}</p>
      </DesignSection>
      <DesignSection title="Tailles">{range('size', 'Texte courant', 14, 20)}{range('nameSize', 'Nom complet', 22, 48)}{range('roleSize', 'Intitulé du poste', 14, 25)}{range('headingSize', 'Titres de section', 14, 24)}{range('entrySize', 'Titres des entrées', 14, 22)}</DesignSection>
      <DesignSection title="Espacement">{range('leading', 'Interligne', 1.1, 1.8, '', .05)}{range('spacing', 'Espace entre les blocs', 5, 30)}{range('marginX', 'Marges gauche et droite', 6, 25, ' mm')}{range('marginY', 'Marges haute et basse', 6, 25, ' mm')}</DesignSection>
      <DesignSection title="Entrées">{choices('entryLayout', 'Structure', [['block', 'Pleine largeur'], ['columns', 'En colonnes']])}{choices('entryDate', 'Date et lieu', [['right', 'À droite'], ['left', 'À gauche'], ['split', 'Séparés']])}{choices('subtitle', 'Sous-titre', [['inline', 'Sur la même ligne'], ['below', 'Sous le titre']])}</DesignSection>
      <DesignSection title="Titres">{select('heading', 'Style des titres', [['line', 'Filet inférieur'], ['box', 'Encadré'], ['short', 'Filet court'], ['double', 'Entre deux filets'], ['side', 'Barre latérale'], ['plain', 'Sans filet'], ['shade', 'Fond teinté'], ['dotted', 'Filet pointillé']])}{toggle('uppercase', 'Titres en majuscules')}{choices('icons', 'Icônes de section', [['none', 'Aucune'], ['outline', 'Contour'], ['filled', 'Sur fond']])}</DesignSection>
      <DesignSection title="Polices">{select('bodyFont', 'Police du corps', fonts)}{select('nameFont', 'Police du nom', [['same', 'Comme le corps'], ...fonts])}</DesignSection>
      <DesignSection title="Couleurs">
        {select('colorArea', 'Zone de couleur', [['none', 'Aucun fond'], ['page', 'Toute la page'], ['header', 'En-tête'], ['border', 'Bordure']])}
        {choices('colorMode', 'Composition', [['single', 'Une couleur'], ['multi', 'Deux couleurs'], ['image', 'Image']])}
        <fieldset><legend className="mb-2 text-sm font-medium">Couleur d’accent</legend><div className="flex flex-wrap gap-1">{accents.map(({ value, name }) => <button key={value} onClick={() => patch({ style: { ...doc.style, accent: value } })} aria-label={name} aria-pressed={value === doc.style.accent} className="grid size-11 place-items-center rounded-full border border-line"><span className="grid size-7 place-items-center rounded-full text-white" style={{ background: value }}>{value === doc.style.accent && <Check size={14} />}</span></button>)}<input type="color" aria-label="Couleur personnalisée" className="size-11 rounded-md border border-line p-1" value={doc.style.accent} onChange={(e) => patch({ style: { ...doc.style, accent: e.target.value } })} /></div></fieldset>
        {design.colorMode === 'multi' && <label className="flex min-h-11 items-center justify-between gap-2 text-sm">Deuxième couleur<input type="color" className="size-11 rounded-md border border-line p-1" value={design.secondary} onChange={(e) => change('secondary', e.target.value)} /></label>}
        {design.colorMode === 'image' && <LocalImageInput label="Image de fond" value={doc.backgroundImage} change={(backgroundImage) => patch({ backgroundImage })} />}
        <fieldset><legend className="text-sm font-medium">Appliquer l’accent à</legend>{targets.map(([key, label]) => <Toggle key={key} label={label} checked={design.accentParts.includes(key)} change={(checked) => change('accentParts', checked ? [...design.accentParts, key] : design.accentParts.filter((part) => part !== key))} />)}</fieldset>
      </DesignSection>
      <DesignSection title="En-tête">{choices('align', 'Alignement', [['left', 'À gauche'], ['center', 'Centré']])}{select('details', 'Disposition des coordonnées', [['stack', 'Empilées'], ['inline', 'Sur une ligne'], ['columns', 'En deux colonnes']])}{choices('separator', 'Séparateur', [['icons', 'Icônes'], ['dot', 'Point'], ['bar', 'Barre']])}{design.separator === 'icons' && select('iconStyle', 'Style des icônes', [['plain', 'Simple'], ['circle', 'Cercle'], ['square', 'Carré']])}</DesignSection>
      <DesignSection title="Photo"><LocalImageInput label="Photo du CV" value={doc.photo} change={(photo) => patch({ photo, design: { ...doc.design, photoShow: !!photo } })} />{toggle('photoShow', 'Afficher la photo')}{toggle('photoGray', 'Noir et blanc')}{choices('photoPlace', 'Position', [['left', 'À gauche'], ['top', 'Au-dessus'], ['right', 'À droite']])}{choices('photoSize', 'Taille', ['XS', 'S', 'M', 'L', 'XL'].map((size) => [size, size]))}{select('photoShape', 'Forme', [['circle', 'Cercle'], ['square', 'Carré'], ['rounded', 'Carré arrondi'], ['portrait', 'Portrait'], ['softPortrait', 'Portrait arrondi']])}</DesignSection>
      <DesignSection title="Liens">{toggle('underline', 'Souligner les liens')}{select('linkColor', 'Couleur', [['inherit', 'Comme le texte'], ['blue', 'Bleu'], ['accent', 'Couleur d’accent']])}{choices('linkIcon', 'Icône', [['none', 'Aucune'], ['chain', 'Lien'], ['external', 'Flèche externe']])}<p className="text-sm text-muted">Ajoutez vos liens depuis « Contenu » → « Coordonnées ».</p></DesignSection>
      <DesignSection title="Pied de page">{toggle('footerName', 'Afficher le nom')}{toggle('footerEmail', 'Afficher l’adresse e-mail')}{toggle('footerPage', 'Numéroter les pages à l’export PDF')}{design.footerPage && <p className="text-sm text-muted">La numérotation native est prévue pour Chrome et Edge récents.</p>}</DesignSection>
      <DesignSection title="Sections"><div className="space-y-2">{doc.order.map((id) => {
        const settings = doc.sectionSettings?.[id]
        return <details key={id} className="rounded-lg border border-line"><summary className="flex min-h-11 cursor-pointer items-center px-2 text-sm font-medium">{getSectionTitle(doc, id)}{settings?.hidden && ' · masquée'}</summary><div className="space-y-2 border-t border-line p-2">
          <label className="block text-sm">Nom affiché<input className={`${field} mt-1`} placeholder={getSectionTitle(doc, id)} value={settings?.title ?? ''} onChange={(e) => patch(updateSection(doc, id, { title: e.target.value }))} /></label>
          <Select label="Placement" value={settings?.lane ?? ''} options={[['', 'Automatique'], ['full', 'Pleine largeur'], ['left', 'Colonne gauche'], ['right', 'Colonne droite']]} change={(lane) => patch(updateSection(doc, id, { lane: (lane || undefined) as SectionSettings['lane'] }))} />
          {id !== 'profil' && <Select label="Description" value={settings?.list ?? 'default'} options={[['default', 'Automatique'], ['plain', 'Texte'], ['bullets', 'Liste à puces']]} change={(list) => patch(updateSection(doc, id, { list: list as 'default' | 'plain' | 'bullets' }))} />}
          <Toggle label="Afficher la section" checked={!settings?.hidden} change={(checked) => patch(updateSection(doc, id, { hidden: !checked }))} />
          <Toggle label="Saut de page avant cette section" checked={!!settings?.breakBefore} change={(breakBefore) => patch(updateSection(doc, id, { breakBefore }))} />
        </div></details>
      })}</div></DesignSection>
    </div>
  </div>
}
