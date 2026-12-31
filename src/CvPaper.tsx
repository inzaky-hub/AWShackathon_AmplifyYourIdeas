import { Fragment, useState, type CSSProperties, type ReactNode } from 'react'
import { ArrowUpRight, Award, BriefcaseBusiness, FileText, Folder, Globe, GraduationCap, HeartHandshake, Link2, Mail, MapPin, Phone, Trophy, UserRound, UsersRound, Zap } from 'lucide-react'
import { designOf, getSectionTitle, itemPeriod, safeLink, visibleSections, type AccentPart, type DocumentRecord, type Font, type SectionId } from '@client/documents'

const sectionIcons = {
  profil: UserRound, Expérience: BriefcaseBusiness, formation: GraduationCap, Compétence: Zap, Projet: Folder, certifications: Award, langues: Globe, Réalisation: Trophy, engagement: HeartHandshake, references: UsersRound,
}
const families: Record<Font, string> = { sans: '"Inter", sans-serif', serif: '"Newsreader", Georgia, serif', classic: 'Georgia, serif', mono: 'ui-monospace, monospace' }
const shape = { circle: 'rounded-full', square: '', rounded: 'rounded-xl', portrait: '', softPortrait: 'rounded-xl' }
const headingStyle = {
  line: 'border-b', box: 'border px-2', short: 'after:block after:h-px after:w-10 after:bg-[var(--cv-rule)]', double: 'border-y text-center justify-center',
  side: 'border-l-2 pl-2', plain: '', shade: 'bg-[var(--cv-tint)] px-2', dotted: 'border-b border-dotted',
}
const makeInk = (hex: string) => {
  const rgb = hex.match(/[\da-f]{2}/gi)?.map((channel) => parseInt(channel, 16)) ?? [40, 41, 35]
  const luminance = (values: number[]) => values.reduce((sum, v, i) => { const c = v / 255; return sum + [0.2126, .7152, .0722][i] * (c < .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4) }, 0)
  let color = rgb
  while (luminance(color) > .16) color = color.map((channel) => Math.floor(channel * .9))
  return `rgb(${color.join(' ')})`
}

function CvPhoto({ doc }: { doc: DocumentRecord }) {
  const [failed, setFailed] = useState(false)
  const design = designOf(doc)
  const width = { XS: 42, S: 54, M: 68, L: 82, XL: 100 }[design.photoSize] ?? 68
  const portrait = design.photoShape === 'portrait' || design.photoShape === 'softPortrait'
  const style = { width, aspectRatio: portrait ? '4/5' : '1/1', maxWidth: '100%', filter: design.photoGray ? 'grayscale(1)' : undefined }
  return failed ? <span className={`grid shrink-0 place-items-center bg-[#efeee8] text-[#605f54] ${shape[design.photoShape]}`} style={style} role="img" aria-label="Photo indisponible"><UserRound size={22} /></span> : <img src={doc.photo} alt={doc.language === 'fr' ? 'Portrait du candidat' : 'Candidate portrait'} onError={() => setFailed(true)} className={`block shrink-0 object-cover ${shape[design.photoShape]}`} style={style} />
}

export default function CvPaper({ doc, printing = false }: { doc: DocumentRecord; printing?: boolean }) {
  const d = designOf(doc)
  const sanitizedAccent = /^#[0-9a-f]{6}$/i.test(doc.style.accent) ? doc.style.accent : '#282923'
  const accent = makeInk(sanitizedAccent)
  const color = (part: AccentPart, otherwise?: string) => d.accentParts.includes(part) ? accent : otherwise
  const tint = (value: string) => `color-mix(in srgb, ${value} 15%, white)`
  const background = d.colorMode === 'image' && doc.backgroundImage
    ? `linear-gradient(#ffffffe8, #ffffffe8), url("${doc.backgroundImage}") center / cover`
    : d.colorMode === 'multi' ? `linear-gradient(125deg, ${tint(sanitizedAccent)}, ${tint(d.secondary)})` : tint(sanitizedAccent)
  const blockSpacing = { gap: d.spacing }
  const details = [
    { label: doc.location, url: '', icon: MapPin },
    { label: doc.email, url: doc.email ? `mailto:${doc.email}` : '', icon: Mail },
    { label: doc.phone, url: doc.phone ? `tel:${doc.phone.replace(/[^\d+]/g, '')}` : '', icon: Phone },
    { label: doc.website, url: safeLink(doc.website), icon: Globe },
    ...(doc.links ?? []).map(({ label, url }) => ({ label: label.trim() || url, url: safeLink(url), icon: Link2 })),
  ].filter(({ label }) => label.trim())
  const renderLink = (label: string, url: string, displayIcon = true) => {
    const Icon = d.linkIcon === 'external' ? ArrowUpRight : Link2
    return url ? <a href={url} rel="noreferrer" target={/^https?:/i.test(url) ? '_blank' : undefined} className={d.underline ? 'underline underline-offset-2' : 'hover:underline'} style={{ color: d.linkColor === 'blue' ? '#1b4a8e' : d.linkColor === 'accent' ? accent : 'inherit' }}>{label}{displayIcon && d.linkIcon !== 'none' && <Icon size={13} aria-hidden="true" className="ml-1 inline-block align-text-bottom" style={{ color: color('links') }} />}</a> : <span>{label}</span>
  }
  const nameFont = families[d.nameFont === 'same' ? d.bodyFont : d.nameFont]
  const sideHeader = d.header !== 'top'
  const header = <header className={`break-inside-avoid border-b pb-3 ${d.colorArea === 'header' ? 'rounded-sm p-3' : ''} ${d.align === 'center' ? 'text-center' : ''}`} style={{ borderColor: color('rules', '#dbd9cf'), background: d.colorArea === 'header' ? background : undefined }}>
    <div className={`flex flex-wrap items-start gap-3 ${d.photoPlace === 'top' ? `flex-col ${d.align === 'center' ? 'items-center' : ''}` : d.photoPlace === 'right' ? 'flex-row-reverse' : ''} ${sideHeader ? 'max-[639px]:flex-col' : ''}`}>
      {d.photoShow && doc.photo && <CvPhoto key={doc.photo} doc={doc} />}
      <div className="min-w-0 flex-1">
        <h2 className="leading-[1.06] font-semibold tracking-tight" style={{ fontFamily: nameFont, fontSize: d.nameSize, color: color('name') }}>{doc.name || (doc.language === 'fr' ? 'Votre nom' : 'Your name')}</h2>
        {doc.role && <p className="mt-1 font-medium" style={{ fontSize: d.roleSize, color: color('role') }}>{doc.role}</p>}
        {details.length > 0 && <ul className={`mt-2 gap-x-2 gap-y-1 text-[#515045] ${d.details === 'stack' ? 'grid' : d.details === 'columns' ? 'grid grid-cols-2' : `flex flex-wrap ${d.align === 'center' ? 'justify-center' : ''}`}`}>
          {details.map(({ label, url, icon: Icon }, i) => <li key={i} className={`min-w-0 ${d.separator === 'icons' ? 'flex items-start gap-1' : ''}`}>
            {d.separator === 'icons' ? <span className={`mt-0.5 inline-grid shrink-0 place-items-center ${d.iconStyle === 'plain' ? '' : `size-5 bg-[var(--cv-tint)] ${d.iconStyle === 'circle' ? 'rounded-full' : 'rounded-sm'}`}`} style={{ color: color('contact') }}><Icon size={13} aria-hidden="true" /></span> : (d.details === 'inline' ? i > 0 : true) && <span aria-hidden="true" className="mr-1.5" style={{ color: color('marks') }}>{d.separator === 'dot' ? '·' : '|'}</span>}
            <span className="min-w-0">{renderLink(label, url, d.separator !== 'icons' || Icon !== Link2)}</span>
          </li>)}
        </ul>}
      </div>
    </div>
  </header>
  const visible = visibleSections(doc)
  const ids = doc.order.filter((id) => id === 'profil' ? !!doc.summary.trim() && !doc.sectionSettings?.[id]?.hidden : visible.some((section) => section.id === id))
  const heading = (id: SectionId) => {
    const Icon = sectionIcons[id as keyof typeof sectionIcons] ?? FileText
    return <h3 className={`flex break-after-avoid items-center gap-1.5 py-1 leading-tight font-bold ${headingStyle[d.heading]} ${d.uppercase ? 'uppercase' : ''}`} style={{ borderColor: 'var(--cv-rule)', fontSize: d.headingSize, color: color('headings') }}>
      {d.icons !== 'none' && <span className={d.icons === 'filled' ? 'inline-grid size-6 shrink-0 place-items-center rounded-sm bg-[var(--cv-tint)]' : ''}><Icon size={15} aria-hidden="true" /></span>}{getSectionTitle(doc, id)}
    </h3>
  }
  const section = (id: SectionId) => <section key={id} className="grid content-start gap-1.5">
    {heading(id)}
    {id === 'profil' ? <p className="whitespace-pre-wrap">{doc.summary}</p> : visible.find((group) => group.id === id)?.items.map((item) => {
      const desc = item.text.trim()
      const list = doc.sectionSettings?.[id]?.list
      const bullets = list === 'bullets' || (list !== 'plain' && /^[-•]\s/m.test(desc))
      const period = itemPeriod(item, doc)
      const date = <span style={{ color: color('dates', '#555448') }}>{period}</span>
      const place = <span className="text-[#555448]">{item.place}</span>
      const meta = (side: 'left' | 'right') => <div className={`flex flex-wrap gap-x-2 ${d.entryLayout === 'columns' && side === 'right' ? 'justify-end text-right' : ''}`}>{period && (d.entryDate === side || (d.entryDate === 'split' && side === 'right')) && date}{item.place && (d.entryDate === side || (d.entryDate === 'split' && side === 'left')) && place}</div>
      const sub = item.context && <span style={{ color: color('subtitle', '#555448') }}>{item.context}</span>
      return <div key={item.id} className="break-inside-avoid" style={{ marginTop: Math.max(1, d.spacing / 5) }}>
        <div className={`gap-x-2 ${d.entryLayout === 'columns' ? 'flex flex-wrap items-baseline justify-between' : 'grid'}`}>
          {(d.entryDate === 'left' || (d.entryDate === 'split' && item.place)) && meta('left')}
          <div className="min-w-0 flex-1">{(item.title || d.subtitle === 'inline') && <p><strong className="font-semibold" style={{ fontSize: d.entrySize, color: color('entry') }}>{renderLink(item.title, safeLink(item.url ?? ''))}</strong>{d.subtitle === 'inline' && sub && <> {item.title ? '· ' : ''}{sub}</>}</p>}{d.subtitle === 'below' && sub && <p>{sub}</p>}</div>
          {(d.entryDate === 'right' || d.entryDate === 'split') && meta('right')}
        </div>
        {desc && (bullets ? <ul className="mt-0.5 list-disc pl-5 marker:text-[var(--cv-marker)]">{desc.split('\n').filter((line) => line.trim()).map((line, i) => <li key={i}>{line.replace(/^\s*[-•]\s*/, '')}</li>)}</ul> : <p className="mt-0.5 whitespace-pre-wrap">{desc}</p>)}
      </div>
    })}
  </section>
  const lane = (id: SectionId, index: number) => d.layout === 'one' ? 'full' : doc.sectionSettings?.[id]?.lane ?? (d.layout === 'mixed' && (id === 'profil' || id === 'Expérience') ? 'full' : d.layout === 'mixed' && ['Compétence', 'langues', 'certifications'].includes(id) ? 'right' : d.layout === 'mixed' ? 'left' : index % 2 ? 'right' : 'left')
  const runs: { ids: SectionId[]; mode: 'columns' | 'full'; startPage: boolean }[] = []
  ids.forEach((id, index) => {
    const mode = lane(id, index) === 'full' ? 'full' : 'columns'
    const startPage = !!doc.sectionSettings?.[id]?.breakBefore
    const current = runs.at(-1)
    if (current?.mode === mode && !startPage) current.ids.push(id)
    else runs.push({ ids: [id], mode, startPage })
  })
  const renderRun = ({ ids: pageIds, mode, startPage }: typeof runs[number]): ReactNode => {
    const left = pageIds.filter((id) => lane(id, ids.indexOf(id)) === 'left')
    const right = pageIds.filter((id) => lane(id, ids.indexOf(id)) === 'right')
    return <Fragment key={pageIds[0]}>{startPage && !printing && <span className="border-t border-dashed border-[#bbb8ad] pt-1 text-sm text-[#605f54]" aria-label="Saut de page">Saut de page</span>}
      {mode === 'full' || !left.length || !right.length ? <div className={`grid content-start ${startPage ? 'print:break-before-page' : ''}`} style={blockSpacing}>{pageIds.map(section)}</div> : <div className={`grid items-start sm:grid-cols-[var(--cv-columns)] print:grid-cols-[var(--cv-columns)] ${startPage ? 'print:break-before-page' : ''}`} style={blockSpacing}>
        <div className="grid min-w-0 content-start" style={blockSpacing}>{left.map(section)}</div><div className="grid min-w-0 content-start" style={blockSpacing}>{right.map(section)}</div>
      </div>}
    </Fragment>
  }
  const footer = [d.footerName && doc.name, d.footerEmail && doc.email].filter(Boolean)
  return <article aria-label="Aperçu du CV" lang={doc.language} className={`grid content-start break-words bg-white text-[#282923] print:block print:space-y-[var(--cv-gap)] print:[print-color-adjust:exact] ${printing ? '' : `mx-auto w-full max-w-[720px] border border-[#e1dfd6] shadow-[0_6px_22px_#29261b0c] ${doc.style.paper === 'A4' ? 'aspect-[210/297]' : 'aspect-[8.5/11]'}`}`}
    style={{ '--cv-rule': color('rules', '#dbd9cf'), '--cv-tint': tint(sanitizedAccent), '--cv-marker': color('marks', '#282923'), '--cv-columns': `minmax(0,${d.width}fr) minmax(0,${100 - d.width}fr)`, '--cv-gap': `${d.spacing}px`, fontFamily: families[d.bodyFont], fontSize: d.size, lineHeight: d.leading, gap: d.spacing, padding: printing ? undefined : `${d.marginY * 2.55}px ${d.marginX * 2.55}px`, background: d.colorArea === 'page' ? background : undefined, boxShadow: d.colorArea === 'border' ? `inset 0 0 0 4px ${tint(sanitizedAccent)}` : undefined } as CSSProperties}>
    <div className={`grid items-start ${sideHeader ? 'md:grid-cols-[var(--cv-header)] print:grid-cols-[var(--cv-header)]' : 'print:block print:space-y-[var(--cv-gap)]'}`} style={{ ...blockSpacing, '--cv-header': d.header === 'right' ? 'minmax(0,1fr) minmax(0,.42fr)' : 'minmax(0,.42fr) minmax(0,1fr)' } as CSSProperties}>
      <div className={d.header === 'right' ? 'md:order-2 print:order-2' : ''}>{header}</div>
      <div className="grid min-w-0 content-start print:block print:space-y-[var(--cv-gap)]" style={blockSpacing}>{runs.map(renderRun)}{!ids.length && !printing && <p className="text-sm text-[#605f54]">Ajoutez du contenu pour compléter votre CV.</p>}</div>
    </div>
    {(footer.length > 0 || (!printing && d.footerPage)) && <footer className="flex break-inside-avoid flex-wrap justify-between gap-2 border-t border-[#dbd9cf] pt-2 text-sm text-[#555448]"><span>{footer.join(' · ')}</span>{!printing && d.footerPage && <span>Numérotation à l’export</span>}</footer>}
  </article>
}
