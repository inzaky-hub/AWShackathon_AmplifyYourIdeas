import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { ArrowDownToLine, Cable, CircleHelp, FileText, Plus, Upload } from 'lucide-react'
import Button from './Button'
import { useCopy } from '@client/memory'
import { downloadJson, isAllowed, providers, readConversations, useSourceVault, type ProviderId } from '@client/sourceVault'

const field = 'min-h-11 w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink'

export default function SourceSettings() {
  const t = useCopy()
  const target = useRef<HTMLElement>(null)
  const { hash } = useLocation()
  useEffect(() => { if (hash === '#sources') target.current?.focus() }, [hash])
  const { policies, scraper, connections, conversations, connect, disconnect, importChats, removeChat } = useSourceVault()
  const [choice, setChoice] = useState<ProviderId | ''>('')
  const [alias, setAlias] = useState('')
  const [origin, setOrigin] = useState<ProviderId>('chatgpt')
  const [notice, setNotice] = useState('')
  const [importNotice, setImportNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const selected = providers.find(({ id }) => id === choice)
  const linked = providers.filter(({ id }) => connections[id] !== undefined)
  const groups = [
    ['social', t('Réseaux sociaux', 'Social networks')],
    ['work', t('Portfolio et projets', 'Portfolio and projects')],
    ['ai', t('Assistants IA', 'AI assistants')],
  ] as const
  async function importFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.currentTarget.files?.[0]
    e.currentTarget.value = ''
    if (!file) return
    setBusy(true)
    setImportNotice('')
    try {
      const items = await readConversations(file, origin)
      const count = importChats(items)
      setImportNotice(count ? t(`${count} conversation(s) importée(s) dans cette session.`, `${count} conversation(s) imported into this session.`) : t('Ces conversations sont déjà présentes.', 'These conversations are already present.'))
    } catch (err) {
      const reason = err instanceof Error ? err.message : ''
      setImportNotice(reason === 'size' ? t('Le fichier dépasse 10 Mo.', 'The file exceeds 10 MB.') : reason === 'limit' ? t('Limite de 300 conversations par session.', 'Limit of 300 conversations per session.') : t('Format non reconnu. Essayez un export JSON compatible ou un fichier TXT/Markdown.', 'Format not recognized. Try a compatible JSON export or a TXT/Markdown file.'))
    } finally { setBusy(false) }
  }
  return <section ref={target} id="sources" tabIndex={-1} aria-label="Sources" className="scroll-mt-6 rounded-xl border border-line bg-panel p-5 lg:col-span-2">
    <div className="flex items-center gap-3 border-b border-line pb-4"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-tint text-brand"><Cable size={20} /></span><div><h2 className="font-display text-3xl">Sources</h2><p className="text-sm text-muted">{t('Profils, projets et conversations à regrouper dans SIRA.', 'Bring profiles, projects and conversations together in SIRA.')}</p></div></div>
    <div className="mt-4 grid gap-4 xl:grid-cols-2">
      <div className="min-w-0 space-y-4 rounded-xl border border-line bg-soft p-4">
        <div><h3 className="font-display text-2xl">{t('Connecter une source', 'Connect a source')}</h3><p className="mt-1 text-sm text-muted">{t('Simulation uniquement. Aucun compte externe, mot de passe ni clé API.', 'Simulation only. No external accounts, passwords or API keys.')}</p></div>
        <form className="space-y-3" onSubmit={(e) => {
          e.preventDefault()
          if (!selected || !connect(selected.id, alias.trim())) return
          setNotice(t(`${selected.name} a été ajouté en simulation.`, `${selected.name} was added in demo mode.`))
          setChoice(''); setAlias('')
        }}>
          <label className="block text-sm font-semibold">{t('Fournisseur', 'Provider')}<select required value={choice} className={`${field} mt-1`} onChange={(e) => { setChoice(e.target.value as ProviderId | ''); setAlias(''); setNotice('') }}><option value="">{t('Choisir une source', 'Choose a source')}</option>{groups.map(([group, name]) => <optgroup key={group} label={name}>{providers.filter((item) => item.group === group).map((item) => <option key={item.id} value={item.id} disabled={connections[item.id] !== undefined || !isAllowed(policies[item.id], scraper)}>{item.name}{connections[item.id] !== undefined ? t(' · ajouté', ' · added') : !isAllowed(policies[item.id], scraper) ? t(' · indisponible', ' · unavailable') : ''}</option>)}</optgroup>)}</select></label>
          {selected && <label className="block text-sm font-semibold">{selected.group === 'ai' ? t('Nom de l’espace IA fictif (facultatif)', 'Demo AI workspace name (optional)') : t('Nom du profil fictif (facultatif)', 'Demo profile name (optional)')}<input maxLength={80} value={alias} onChange={(e) => setAlias(e.target.value)} className={`${field} mt-1`} placeholder={t('Ex. Mon espace de travail', 'E.g. My workspace')} /></label>}
          <Button type="submit" disabled={!selected || connections[selected.id] !== undefined || !isAllowed(policies[selected.id], scraper)}><Plus size={17} /> {t('Simuler la connexion', 'Simulate connection')}</Button>
        </form>
        <div className="border-t border-line pt-3"><h4 className="text-sm font-semibold">{t('Sources ajoutées', 'Added sources')} ({linked.length})</h4>
          {linked.length ? <ul className="mt-2 divide-y divide-line">{linked.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><div className="flex min-w-0 items-center gap-2"><span className="size-2 shrink-0 rounded-full" style={{ background: item.color }} /><div className="min-w-0"><strong>{item.name}</strong><p className="break-words text-muted">{connections[item.id] && `${connections[item.id]} · `}{isAllowed(policies[item.id], scraper) ? t('Connexion simulée', 'Simulated connection') : t('Bloquée par la politique', 'Blocked by policy')}</p></div></div><Button variant="ghost" aria-label={t(`Retirer ${item.name}`, `Remove ${item.name}`)} onClick={() => { disconnect(item.id); setNotice(t(`${item.name} a été retiré.`, `${item.name} was removed.`)) }}>{t('Retirer', 'Remove')}</Button></li>)}</ul> : <p className="mt-2 text-sm text-muted">{t('Aucune source ajoutée dans cette session.', 'No sources added this session.')}</p>}
          {notice && <p role="status" className="mt-2 text-sm text-brand">{notice}</p>}
        </div>
      </div>
      <div className="min-w-0 space-y-4 rounded-xl border border-line bg-soft p-4">
        <div><h3 className="font-display text-2xl">{t('Conversations IA', 'AI conversations')}</h3><p className="mt-1 text-sm text-muted">{t('Importez un fichier existant, sans connecter de compte. Les conversations restent en mémoire jusqu’au rechargement.', 'Import a file without connecting an account. Conversations stay in memory until reload.')}</p></div>
        <label className="block text-sm font-semibold">{t('Assistant d’origine', 'Source assistant')}<select value={origin} className={`${field} mt-1`} onChange={(e) => setOrigin(e.target.value as ProviderId)}>{providers.filter((item) => item.group === 'ai').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <div className="flex flex-wrap gap-2"><label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-tint px-3 text-sm font-semibold text-brand focus-within:ring-2 focus-within:ring-brand focus-within:ring-offset-2 hover:border-brand"><Upload size={17} /> {busy ? t('Lecture…', 'Reading…') : t('Importer un fichier', 'Import file')}<input type="file" className="sr-only" accept=".json,.txt,.md" disabled={busy} onChange={importFile} /></label><Button variant="outline" disabled={!conversations.length} onClick={() => downloadJson('sira-conversations.json', { format: 'sira-conversations-v1', conversations: conversations.map(({ title, content, provider }) => ({ title, content, provider })) })}><ArrowDownToLine size={17} /> {t('Exporter en JSON', 'Export as JSON')}</Button></div>
        <p className="flex items-start gap-2 text-sm text-muted"><CircleHelp size={16} className="mt-0.5 shrink-0" />{t('TXT, Markdown, JSON SIRA ou export JSON compatible (ex. ChatGPT), 10 Mo max. Pour les autres assistants, utilisez un fichier texte si nécessaire.', 'TXT, Markdown, SIRA JSON or a compatible JSON export (e.g. ChatGPT), max 10 MB. For other assistants, use a text file if needed.')}</p>
        {importNotice && <p role="status" className="rounded-lg bg-tint p-3 text-sm text-brand">{importNotice}</p>}
        <div className="border-t border-line pt-3"><h4 className="text-sm font-semibold">{t('Conversations importées', 'Imported conversations')} ({conversations.length})</h4>
          {conversations.length ? <ul className="mt-2 max-h-80 divide-y divide-line overflow-auto">{conversations.map((item) => <li key={item.id} className="py-2">
            <details><summary className="min-h-11 cursor-pointer py-2 text-sm font-medium break-words text-brand"><FileText size={15} className="mr-1 inline" /> {item.title} <span className="font-normal text-muted">· {providers.find(({ id }) => id === item.provider)?.name}</span></summary><pre className="max-h-48 overflow-auto rounded-lg border border-line bg-panel p-3 font-sans text-sm leading-6 break-words whitespace-pre-wrap">{item.content}</pre><Button variant="ghost" onClick={() => { removeChat(item.id); setImportNotice(t('Conversation retirée.', 'Conversation removed.')) }}>{t('Retirer cette conversation', 'Remove this conversation')}</Button></details>
          </li>)}</ul> : <p className="mt-2 text-sm text-muted">{t('Aucune conversation importée.', 'No conversations imported.')}</p>}
        </div>
      </div>
    </div>
  </section>
}
