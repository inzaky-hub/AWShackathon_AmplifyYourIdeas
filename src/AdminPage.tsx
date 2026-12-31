import { useState } from 'react'
import { Activity, ArrowDownToLine, ChevronRight, FileText, History, Plug, ShieldCheck, Users } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import Button from './Button'
import { useCareer } from '@client/career'
import { useMemory } from '@client/memory'
import { isSocialStub } from '@client/lib/socialStubs'
import { downloadJson, isAllowed, providers, useSourceVault } from '@client/sourceVault'

const panel = 'min-w-0 rounded-xl border border-line bg-panel p-4 sm:p-5'
const field = 'min-h-11 w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink'
const fullDate = new Intl.DateTimeFormat('fr', { dateStyle: 'medium', timeStyle: 'short' })
const sections = [
  { id: 'overview', title: 'Activité', icon: Activity },
  { id: 'providers', title: 'Fournisseurs', icon: Plug },
  { id: 'accounts', title: 'Mon compte', icon: Users },
  { id: 'audit', title: 'Journal d’audit', icon: History },
] as const

export default function AdminPage() {
  const [params] = useSearchParams()
  const tab = sections.find(({ id }) => id === params.get('vue'))?.id ?? 'overview'
  const { policies, activeAIProvider, scraper, setScraper, changePolicy, audit, conversations, error, loading } = useSourceVault()
  const { name, email, userId } = useCareer()
  const { notes, graphNodes } = useMemory()
  const [notice, setNotice] = useState('')
  const healthy = providers.filter(({ id }) => isAllowed(policies[id], scraper) && !isSocialStub(id))
  const incidents = providers.filter(({ id }) => policies[id].health !== 'Opérationnel')
  const confirmedSkills = graphNodes.filter((n) => n.type === 'Skill').length
  const actor = name || email || 'Utilisateur connecté'

  const stats = [
    { label: 'Notes enregistrées', value: notes.length, text: 'Modèle Proof (Amplify Data)', icon: FileText },
    { label: 'Compétences vérifiées', value: confirmedSkills, text: 'Modèle GraphNode (type Skill)', icon: ShieldCheck },
    { label: 'Fournisseurs actifs', value: healthy.length, text: `Provider IA : ${activeAIProvider}`, icon: Plug },
    { label: 'Conversations importées', value: conversations.length, text: 'Dans cette session locale', icon: Activity },
  ]

  return <>
    <div className="mb-5 grid gap-4 rounded-2xl border border-line bg-soft p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3"><span className="inline-flex items-center gap-2 rounded-full bg-tint px-3 py-1 text-sm font-semibold text-brand"><ShieldCheck size={17} /> Console SIRA</span><span className="rounded-full bg-tint px-3 py-1 text-sm font-semibold text-brand">Connectée à Amplify Data</span></div>
      <div><h1 className="font-display text-5xl tracking-tight sm:text-6xl">Administration<span className="text-clay">.</span></h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Pilotez le catalogue de fournisseurs persisté dans DynamoDB (ProviderConfig : enabled, mode, apiKeyRef) et consultez les indicateurs réels de votre compte Cognito.</p></div>
    </div>
    {error && <p role="alert" className="mb-4 rounded-lg border border-line bg-clay-soft px-4 py-3 text-sm text-clay">{error}</p>}
    <nav aria-label="Navigation de la console" className="mb-5 flex flex-wrap gap-2 border-b border-line pb-3">{sections.map(({ id, title, icon: Icon }) => <Button key={id} variant={tab === id ? 'default' : 'outline'} aria-current={tab === id ? 'page' : undefined} asChild><Link to={id === 'overview' ? '/admin' : `/admin?vue=${id}`}><Icon size={17} />{title}</Link></Button>)}</nav>
    {tab === 'overview' && <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">{stats.map(({ label, value, text, icon: Icon }) => <section className={panel} key={label}><div className="mb-4 flex items-center gap-2 text-sm font-medium text-muted"><Icon size={17} className="shrink-0 text-brand" />{label}</div><p className="font-display text-5xl leading-none">{value}</p><p className="mt-2 text-sm text-muted">{text}</p></section>)}</div>
      <div className="grid gap-4 lg:grid-cols-2"><section className={panel}><h2 className="font-display text-3xl">Fournisseurs non implémentés</h2><p className="mt-1 text-sm text-muted">Stubs désactivés par défaut (aucun scraping actif).</p><ul className="mt-3 divide-y divide-line">{incidents.map(({ id, name: providerName }) => <li key={id} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><strong>{providerName}</strong><span className="rounded-full bg-clay-soft px-2 py-1 text-xs font-semibold text-clay">{policies[id].health}</span></li>)}</ul>{!incidents.length && <p className="py-3 text-sm text-muted">Aucun stub en attente.</p>}<Button asChild variant="ghost"><Link to="/admin?vue=providers">Gérer les fournisseurs <ChevronRight size={16} /></Link></Button></section>
      <section className={panel}><h2 className="font-display text-3xl">Dernières décisions</h2><ul className="my-3 divide-y divide-line">{audit.length ? audit.slice(0, 3).map((item) => <li key={item.id} className="py-2 text-sm"><strong>{item.action}</strong><p className="text-muted">{item.target} · {fullDate.format(item.time)}</p></li>) : <li className="py-2 text-sm text-muted">Aucune décision enregistrée pendant cette session.</li>}</ul><Button asChild variant="ghost"><Link to="/admin?vue=audit">Consulter le journal <ChevronRight size={16} /></Link></Button></section></div>
    </div>}
    {tab === 'providers' && <div className="space-y-4">
      <section className={`${panel} flex flex-wrap items-center justify-between gap-3 bg-soft`}><div className="max-w-xl"><h2 className="flex items-center gap-2 font-display text-3xl"><ShieldCheck size={22} className="shrink-0 text-clay" /> Politique de conformité</h2><p className="mt-2 text-sm leading-6 text-muted">Le mode API est autorisé par défaut. LinkedIn, Facebook et Instagram sont des stubs désactivés (« non implémenté ») sans aucun scraping actif.</p></div><Button variant={scraper ? 'default' : 'outline'} aria-pressed={scraper} onClick={() => setScraper(!scraper, actor)}>Scraper : {scraper ? 'autorisé (stubs)' : 'bloqué'}</Button></section>
      <section className={panel}><div className="mb-4 flex flex-wrap items-end justify-between gap-2"><div><h2 className="font-display text-3xl">Catalogue des fournisseurs</h2><p className="text-sm text-muted">{loading ? 'Chargement…' : 'Synchronisé avec ProviderConfig (enabled, mode, apiKeyRef) dans Amplify Data.'}</p></div><Button asChild variant="ghost"><Link to="/parametres#sources">Configurer les clés API <ChevronRight size={16} /></Link></Button></div>
      <div className="grid gap-2 lg:grid-cols-2">{providers.map(({ id, name: providerName, group, color }) => {
        const policy = policies[id]
        const stub = isSocialStub(id)
        const available = !stub && isAllowed(policy, scraper)
        const groupLabel =
          group === 'ai-runtime'
            ? 'Provider IA (génération)'
            : group === 'ai'
              ? 'Assistant IA (import ZIP/JSON)'
              : group === 'social'
                ? stub
                  ? 'Réseau social · stub non implémenté'
                  : 'Réseau social'
                : 'Portfolio et projets'
        return <div key={id} className="min-w-0 rounded-lg border border-line bg-soft p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex min-w-0 items-center gap-2"><span className="size-2 shrink-0 rounded-full" style={{ background: color }} /><div><h3 className="text-sm font-semibold">{providerName}</h3><p className="text-xs text-muted">{groupLabel}{policy.apiKeyRef ? ` · clé KMS : ${policy.apiKeyRef}` : ''}</p></div></div><span className={`rounded-full px-2 py-1 text-xs font-semibold ${available && policy.health === 'Opérationnel' ? 'bg-tint text-brand' : 'bg-clay-soft text-clay'}`}>{stub ? 'non implémenté' : !policy.enabled ? 'Désactivé' : !available ? 'Bloqué par la règle' : policy.health}</span></div>
          <div className="mt-3 flex flex-wrap items-center gap-2"><select aria-label={`Mode de ${providerName}`} className={`${field} w-auto`} value={policy.mode} onChange={(e) => { void changePolicy(id, { mode: e.target.value === 'Scraper' ? 'Scraper' : 'API' }, actor); setNotice(`Mode de ${providerName} mis à jour.`) }}><option>API</option><option>Scraper</option></select><Button variant={policy.enabled ? 'outline' : 'default'} disabled={stub} aria-label={`${policy.enabled ? 'Désactiver' : 'Activer'} ${providerName}`} onClick={() => { void changePolicy(id, { enabled: !policy.enabled }, actor); setNotice(`${providerName} ${policy.enabled ? 'désactivé' : 'activé'}.`) }}>{stub ? 'non implémenté' : policy.enabled ? 'Désactiver' : 'Activer'}</Button></div>
        </div>
      })}</div>
      {notice && <p role="status" className="mt-4 rounded-lg bg-tint p-3 text-sm text-brand">{notice}</p>}
      </section>
    </div>}
    {tab === 'accounts' && <section className={panel}>
      <h2 className="font-display text-3xl">Compte Cognito actif</h2>
      <p className="mt-2 text-sm text-muted">La liste complète des utilisateurs du User Pool nécessite une API d’administration serveur dédiée. Voici les données réelles du compte actuellement connecté :</p>
      <dl className="mt-4 grid max-w-xl grid-cols-[1fr_auto] gap-3 rounded-lg border border-line bg-soft p-4 text-sm">
        <dt className="text-muted">Nom affiché</dt><dd className="font-semibold">{name || '—'}</dd>
        <dt className="text-muted">E-mail</dt><dd className="font-semibold">{email || '—'}</dd>
        <dt className="text-muted">Identifiant Cognito (sub)</dt><dd className="font-mono text-xs">{userId || '—'}</dd>
        <dt className="text-muted">Notes (Proof)</dt><dd className="font-semibold">{notes.length}</dd>
        <dt className="text-muted">Compétences (GraphNode)</dt><dd className="font-semibold">{confirmedSkills}</dd>
        <dt className="text-muted">Provider IA actif</dt><dd className="font-semibold">{activeAIProvider}</dd>
      </dl>
    </section>}
    {tab === 'audit' && <section className={panel}><div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4"><div><h2 className="font-display text-3xl">Journal d’audit</h2><p className="text-sm text-muted">{audit.length} entrée(s) · Actions effectuées pendant cette session.</p></div><Button variant="outline" disabled={!audit.length} onClick={() => downloadJson('sira-audit.json', audit)}><ArrowDownToLine size={17} /> Exporter le journal</Button></div>
      <ol className="divide-y divide-line">{audit.length ? audit.map((item) => <li key={item.id} className="grid gap-1 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto]"><div><strong>{item.action}</strong><p className="break-words text-muted">{item.actor} → {item.target}</p></div><time dateTime={new Date(item.time).toISOString()} className="text-muted">{fullDate.format(item.time)}</time></li>) : <li className="py-4 text-sm text-muted">Aucune action enregistrée dans cette session.</li>}</ol>
    </section>}
  </>
}
