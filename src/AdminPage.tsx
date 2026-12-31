import { Activity, ArrowDownToLine, ChevronRight, History, Plug, ShieldCheck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import Button from './Button'
import { downloadJson, isAllowed, providers, useSourceVault } from '@client/sourceVault'

const panel = 'min-w-0 rounded-xl border border-line bg-panel p-4 sm:p-5'
const field = 'min-h-11 w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink'
const fullDate = new Intl.DateTimeFormat('fr', { dateStyle: 'medium', timeStyle: 'short' })
const sections = [
  { id: 'overview', title: 'Activité', icon: Activity },
  { id: 'providers', title: 'Fournisseurs', icon: Plug },
  { id: 'audit', title: 'Journal d’audit', icon: History },
] as const

export default function AdminPage() {
  const [params] = useSearchParams()
  const tab = sections.find(({ id }) => id === params.get('vue'))?.id ?? 'overview'
  const { policies, scraper, setScraper, changePolicy, audit, conversations } = useSourceVault()
  const healthy = providers.filter(({ id }) => isAllowed(policies[id], scraper))
  const incidents = healthy.filter(({ id }) => policies[id].health !== 'Opérationnel')
  const stats = [
    { label: 'Fournisseurs autorisés', value: healthy.length, text: `${incidents.length} incident(s) fictif(s)`, icon: Plug },
    { label: 'Conversations importées', value: conversations.length, text: 'Dans cette session locale', icon: Activity },
  ]
  return <>
    <div className="mb-5 grid gap-4 rounded-2xl border border-line bg-soft p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3"><span className="inline-flex items-center gap-2 rounded-full bg-tint px-3 py-1 text-sm font-semibold text-brand"><ShieldCheck size={17} /> Console SIRA</span><span className="rounded-full bg-clay-soft px-3 py-1 text-sm font-semibold text-clay">Environnement fictif</span></div>
      <div><h1 className="font-display text-5xl tracking-tight sm:text-6xl">Administration<span className="text-clay">.</span></h1><p className="mt-2 max-w-2xl text-sm leading-6 text-muted">Pilotez le catalogue de sources et testez les opérations sur des comptes fictifs. Cette route n’est pas protégée : aucun accès Cognito, aucune donnée AWS, aucun secret.</p></div>
    </div>
    <nav aria-label="Navigation de la console" className="mb-5 flex flex-wrap gap-2 border-b border-line pb-3">{sections.map(({ id, title, icon: Icon }) => <Button key={id} variant={tab === id ? 'default' : 'outline'} aria-current={tab === id ? 'page' : undefined} asChild><Link to={id === 'overview' ? '/admin' : `/admin?vue=${id}`}><Icon size={17} />{title}</Link></Button>)}</nav>
    {tab === 'overview' && <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">{stats.map(({ label, value, text, icon: Icon }) => <section className={panel} key={label}><div className="mb-4 flex items-center gap-2 text-sm font-medium text-muted"><Icon size={17} className="shrink-0 text-brand" />{label}</div><p className="font-display text-5xl leading-none">{value}</p><p className="mt-2 text-sm text-muted">{text}</p></section>)}</div>
      <div className="grid gap-4 lg:grid-cols-2"><section className={panel}><h2 className="font-display text-3xl">Incidents fournisseurs</h2><p className="mt-1 text-sm text-muted">États simulés, pas une surveillance en temps réel.</p><ul className="mt-3 divide-y divide-line">{incidents.map(({ id, name }) => <li key={id} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><strong>{name}</strong><span className="rounded-full bg-clay-soft px-2 py-1 text-xs font-semibold text-clay">{policies[id].health}</span></li>)}</ul>{!incidents.length && <p className="py-3 text-sm text-muted">Aucun incident sur les fournisseurs autorisés.</p>}<Button asChild variant="ghost"><Link to="/admin?vue=providers">Gérer les fournisseurs <ChevronRight size={16} /></Link></Button></section>
      <section className={panel}><h2 className="font-display text-3xl">Dernières décisions</h2><ul className="my-3 divide-y divide-line">{audit.slice(0, 3).map((item) => <li key={item.id} className="py-2 text-sm"><strong>{item.action}</strong><p className="text-muted">{item.target} · {fullDate.format(item.time)}</p></li>)}</ul><Button asChild variant="ghost"><Link to="/admin?vue=audit">Consulter le journal <ChevronRight size={16} /></Link></Button></section></div>
    </div>}
    {tab === 'providers' && <div className="space-y-4">
      <section className={`${panel} flex flex-wrap items-center justify-between gap-3 bg-soft`}><div className="max-w-xl"><h2 className="flex items-center gap-2 font-display text-3xl"><ShieldCheck size={22} className="shrink-0 text-clay" /> Politique de conformité</h2><p className="mt-2 text-sm leading-6 text-muted">Le mode API est autorisé par défaut. Quand le mode Scraper est bloqué globalement, les sources configurées dans ce mode deviennent indisponibles. Aucun scraping n’est exécuté.</p></div><Button variant={scraper ? 'default' : 'outline'} aria-pressed={scraper} onClick={() => setScraper(!scraper)}>Scraper : {scraper ? 'autorisé (démo)' : 'bloqué'}</Button></section>
      <section className={panel}><div className="mb-4 flex flex-wrap items-end justify-between gap-2"><div><h2 className="font-display text-3xl">Catalogue des fournisseurs</h2><p className="text-sm text-muted">Les changements sont visibles dans Paramètres → Sources.</p></div><Button asChild variant="ghost"><Link to="/parametres#sources">Voir les sources <ChevronRight size={16} /></Link></Button></div>
      <div className="grid gap-2 lg:grid-cols-2">{providers.map(({ id, name, group, color }) => {
        const policy = policies[id]
        const available = isAllowed(policy, scraper)
        return <div key={id} className="min-w-0 rounded-lg border border-line bg-soft p-3"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex min-w-0 items-center gap-2"><span className="size-2 shrink-0 rounded-full" style={{ background: color }} /><div><h3 className="text-sm font-semibold">{name}</h3><p className="text-sm text-muted">{group === 'ai' ? 'Assistant IA' : group === 'social' ? 'Réseau social' : 'Portfolio et projets'}</p></div></div><span className={`rounded-full px-2 py-1 text-xs font-semibold ${available && policy.health === 'Opérationnel' ? 'bg-tint text-brand' : 'bg-clay-soft text-clay'}`}>{!policy.enabled ? 'Désactivé' : !available ? 'Bloqué par la règle' : policy.health}</span></div>
          <div className="mt-3 flex flex-wrap items-center gap-2"><select aria-label={`Mode de ${name}`} className={`${field} w-auto`} value={policy.mode} onChange={(e) => changePolicy(id, { mode: e.target.value === 'Scraper' ? 'Scraper' : 'API' })}><option>API</option><option>Scraper</option></select><Button variant={policy.enabled ? 'outline' : 'default'} aria-label={`${policy.enabled ? 'Désactiver' : 'Activer'} ${name}`} onClick={() => changePolicy(id, { enabled: !policy.enabled })}>{policy.enabled ? 'Désactiver' : 'Activer'}</Button></div>
        </div>
      })}</div><p className="mt-4 text-sm text-muted">Clés API et restrictions par région ou par compte : prévues côté serveur, non configurables dans cette démo.</p></section>
    </div>}
    {tab === 'audit' && <section className={panel}><div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4"><div><h2 className="font-display text-3xl">Journal d’audit</h2><p className="text-sm text-muted">{audit.length} entrée(s) · Les 50 dernières actions simulées de cette session.</p></div><Button variant="outline" onClick={() => downloadJson('sira-audit-demo.json', audit)}><ArrowDownToLine size={17} /> Exporter le journal</Button></div>
      <ol className="divide-y divide-line">{audit.map((item) => <li key={item.id} className="grid gap-1 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto]"><div><strong>{item.action}</strong><p className="break-words text-muted">{item.actor} → {item.target}</p></div><time dateTime={new Date(item.time).toISOString()} className="text-muted">{fullDate.format(item.time)}</time></li>)}</ol>
    </section>}
    <p className="mt-5 border-t border-line pt-3 text-sm text-muted">Les changements sont locaux à la session et disparaissent au rechargement. Aucun compte réel n’est modifié.</p>
  </>
}
