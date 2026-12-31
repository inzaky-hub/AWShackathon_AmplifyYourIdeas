import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { ArrowDownToLine, Cable, CircleHelp, FileText, KeyRound, Plus, Trash2, Upload } from 'lucide-react'
import Button from './Button'
import { useCopy } from '@client/memory'
import { client, formatAmplifyError, isDataConfigured } from '@client/lib/amplifyClient'
import { DEFAULT_ANTHROPIC_MODEL, DEFAULT_BEDROCK_MODEL, OPENAI_COMPATIBLE_PRESETS, type AIProviderId } from '@core/ai'
import { isSocialStub } from '@client/lib/socialStubs'
import { downloadJson, isAllowed, providers, readConversations, useSourceVault, type ProviderId } from '@client/sourceVault'

const field = 'min-h-11 w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm text-ink'

export default function SourceSettings() {
  const t = useCopy()
  const target = useRef<HTMLElement>(null)
  const { hash } = useLocation()
  useEffect(() => { if (hash === '#sources') target.current?.focus() }, [hash])
  const { policies, activeAIProvider, scraper, connections, conversations, connect, disconnect, saveAIConfig, deleteAIKey, importChats, removeChat } = useSourceVault()

  const [choice, setChoice] = useState<ProviderId | ''>('')
  const [alias, setAlias] = useState('')
  const [oauthCode, setOauthCode] = useState('')
  const [origin, setOrigin] = useState<ProviderId>('chatgpt')
  const [notice, setNotice] = useState('')
  const [importNotice, setImportNotice] = useState('')
  const [busy, setBusy] = useState(false)

  // AI Provider (API Key only — jamais de login OAuth ChatGPT/Claude)
  const [aiChoice, setAiChoice] = useState<AIProviderId>(activeAIProvider)
  const [aiApiKey, setAiApiKey] = useState('')
  const [aiBaseUrl, setAiBaseUrl] = useState('')
  const [aiModel, setAiModel] = useState('')
  const [aiNotice, setAiNotice] = useState('')
  const [aiBusy, setAiBusy] = useState(false)

  useEffect(() => {
    setAiChoice(activeAIProvider)
    if (activeAIProvider !== 'none') {
      setAiBaseUrl(policies[activeAIProvider]?.baseUrl ?? '')
      setAiModel(policies[activeAIProvider]?.model ?? '')
    }
  }, [activeAIProvider, policies])

  const selected = providers.find(({ id }) => id === choice)
  const linked = providers.filter(({ id }) => connections[id] !== undefined)
  const groups = [
    ['work', t('Portfolio et projets', 'Portfolio and projects')],
    ['social', t('Réseaux sociaux (stubs)', 'Social networks (stubs)')],
    ['ai', t('Assistants IA (imports ZIP/JSON)', 'AI assistants (ZIP/JSON imports)')],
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

  async function submitAIProvider(e: React.FormEvent) {
    e.preventDefault()
    setAiBusy(true)
    setAiNotice('')
    try {
      const keyRef = await saveAIConfig({
        providerId: aiChoice,
        apiKey: aiApiKey.trim() || undefined,
        baseUrl: aiChoice === 'openai-compatible' ? aiBaseUrl.trim() : undefined,
        model: aiModel.trim() || undefined,
        enabled: aiChoice !== 'none',
      })
      // Nettoie immédiatement la clé API de l'état mémoire React.
      setAiApiKey('')
      setAiNotice(
        aiChoice === 'none'
          ? t('IA désactivée : fallback déterministe actif.', 'AI disabled: deterministic fallback active.')
          : t(`Provider « ${aiChoice} » enregistré (${keyRef}).`, `Provider "${aiChoice}" saved (${keyRef}).`),
      )
    } catch (err) {
      setAiNotice(formatAmplifyError(err, 'Impossible d’enregistrer le provider IA.'))
    } finally {
      setAiBusy(false)
    }
  }

  const currentAiPolicy = aiChoice !== 'none' ? policies[aiChoice] : undefined

  return <section ref={target} id="sources" tabIndex={-1} aria-label="Sources" className="scroll-mt-6 rounded-xl border border-line bg-panel p-5 lg:col-span-2">
    <div className="flex items-center gap-3 border-b border-line pb-4"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-tint text-brand"><Cable size={20} /></span><div><h2 className="font-display text-3xl">Sources &amp; Fournisseurs IA</h2><p className="text-sm text-muted">{t('Profils, clés API IA (chiffrées KMS) et imports de conversations.', 'Profiles, AI API keys (KMS-encrypted) and conversation imports.')}</p></div></div>

    {/* Bloc AI Provider (Clé API uniquement) */}
    <div className="mt-4 rounded-xl border border-line bg-soft p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2"><KeyRound size={18} className="text-brand" /><h3 className="font-display text-2xl">{t('Fournisseur IA (pluggable)', 'AI Provider (pluggable)')}</h3></div>
        <span className="rounded-full bg-tint px-2.5 py-1 text-xs font-semibold text-brand">{t('Actif :', 'Active:')} {activeAIProvider}</span>
      </div>
      <p className="mb-3 text-sm text-muted">
        {t(
          'Sira demande uniquement une clé API (chiffrée via AWS KMS dans DynamoDB, jamais stockée dans le navigateur). Aucun login OAuth ChatGPT/Claude n’est proposé car un abonnement grand public n’est pas utilisable par une application tierce. Pour vos historiques, utilisez l’import d’export ZIP/JSON ci-dessous.',
          'Sira only asks for an API key (encrypted via AWS KMS in DynamoDB, never stored in the browser). No ChatGPT/Claude OAuth login is offered because consumer subscriptions cannot be used by third-party apps. For past chats, use the ZIP/JSON import below.',
        )}
      </p>
      <form className="grid gap-3 md:grid-cols-2" onSubmit={(e) => { void submitAIProvider(e) }}>
        <label className="block text-sm font-semibold">
          {t('Provider', 'Provider')}
          <select
            className={`${field} mt-1`}
            value={aiChoice}
            onChange={(e) => {
              const next = e.target.value as AIProviderId
              setAiChoice(next)
              setAiApiKey('')
              setAiNotice('')
              if (next === 'bedrock') {
                setAiBaseUrl('')
                setAiModel(policies.bedrock.model ?? DEFAULT_BEDROCK_MODEL)
              } else if (next === 'anthropic') {
                setAiBaseUrl('')
                setAiModel(policies.anthropic.model ?? DEFAULT_ANTHROPIC_MODEL)
              } else if (next === 'openai-compatible') {
                setAiBaseUrl(policies['openai-compatible'].baseUrl ?? OPENAI_COMPATIBLE_PRESETS[0].baseUrl)
                setAiModel(policies['openai-compatible'].model ?? OPENAI_COMPATIBLE_PRESETS[0].defaultModel)
              } else {
                setAiBaseUrl('')
                setAiModel('')
              }
            }}
          >
            <option value="bedrock">Amazon Bedrock (défaut AWS)</option>
            <option value="openai-compatible">OpenAI-compatible (OpenAI, Groq, Google AI Studio, OpenRouter, Ollama, LM Studio)</option>
            <option value="anthropic">Anthropic (clé API Claude)</option>
            <option value="none">Désactivé (fallback déterministe uniquement)</option>
          </select>
        </label>

        {aiChoice !== 'none' && (
          <label className="block text-sm font-semibold">
            {t('Modèle (facultatif)', 'Model (optional)')}
            <input
              value={aiModel}
              onChange={(e) => setAiModel(e.target.value)}
              className={`${field} mt-1`}
              placeholder={aiChoice === 'bedrock' ? DEFAULT_BEDROCK_MODEL : aiChoice === 'anthropic' ? DEFAULT_ANTHROPIC_MODEL : 'gpt-4o-mini'}
            />
          </label>
        )}

        {aiChoice === 'openai-compatible' && (
          <>
            <div className="md:col-span-2">
              <p className="mb-1.5 text-xs font-semibold text-muted">{t('Préréglages rapides (baseUrl) :', 'Quick presets (baseUrl):')}</p>
              <div className="flex flex-wrap gap-1.5">
                {OPENAI_COMPATIBLE_PRESETS.map((preset) => (
                  <Button
                    key={preset.id}
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setAiBaseUrl(preset.baseUrl)
                      setAiModel(preset.defaultModel)
                    }}
                  >
                    {preset.label}
                  </Button>
                ))}
              </div>
            </div>
            <label className="block text-sm font-semibold md:col-span-2">
              Base URL
              <input
                type="url"
                required
                value={aiBaseUrl}
                onChange={(e) => setAiBaseUrl(e.target.value)}
                className={`${field} mt-1`}
                placeholder="https://api.openai.com/v1"
              />
            </label>
          </>
        )}

        {(aiChoice === 'openai-compatible' || aiChoice === 'anthropic') && (
          <label className="block text-sm font-semibold md:col-span-2">
            {t('Clé API', 'API Key')} {currentAiPolicy?.apiKeyRef && <span className="font-normal text-brand">· {t('déjà enregistrée', 'already configured')} ({currentAiPolicy.apiKeyRef})</span>}
            <input
              type="password"
              autoComplete="off"
              value={aiApiKey}
              onChange={(e) => setAiApiKey(e.target.value)}
              className={`${field} mt-1`}
              placeholder={currentAiPolicy?.apiKeyRef ? '•••••••• (laisser vide pour conserver la clé existante)' : 'Collez votre clé API (ex. sk-...)'}
            />
          </label>
        )}

        <div className="flex flex-wrap items-center gap-2 md:col-span-2">
          <Button type="submit" disabled={aiBusy}>{aiBusy ? t('Enregistrement…', 'Saving…') : t('Enregistrer la config IA', 'Save AI config')}</Button>
          {(aiChoice === 'openai-compatible' || aiChoice === 'anthropic') && currentAiPolicy?.apiKeyRef && (
            <Button
              type="button"
              variant="outline"
              disabled={aiBusy}
              onClick={async () => {
                setAiBusy(true)
                try {
                  await deleteAIKey(aiChoice)
                  setAiNotice(t('Clé API supprimée.', 'API key deleted.'))
                } catch (err) {
                  setAiNotice(formatAmplifyError(err, 'Impossible de supprimer la clé API.'))
                } finally {
                  setAiBusy(false)
                }
              }}
            >
              <Trash2 size={15} /> {t('Supprimer la clé', 'Delete key')}
            </Button>
          )}
        </div>
      </form>
      {aiNotice && <p role="status" className="mt-3 rounded-lg bg-tint p-2.5 text-sm text-brand">{aiNotice}</p>}
    </div>

    <div className="mt-4 grid gap-4 xl:grid-cols-2">
      <div className="min-w-0 space-y-4 rounded-xl border border-line bg-soft p-4">
        <div><h3 className="font-display text-2xl">{t('Connecter une source', 'Connect a source')}</h3><p className="mt-1 text-sm text-muted">{t('GitHub est actif via la mutation Amplify connectGitHub. LinkedIn, Facebook et Instagram sont des stubs (non implémenté).', 'GitHub is enabled via the Amplify connectGitHub mutation. LinkedIn, Facebook and Instagram are stubs (not implemented).')}</p></div>
        <form className="space-y-3" onSubmit={async (e) => {
          e.preventDefault()
          if (!selected) return
          if (isSocialStub(selected.id)) {
            setNotice(`${selected.name} : non implémenté (aucun scraping actif).`)
            return
          }
          if (selected.id === 'github' && oauthCode.trim() && isDataConfigured) {
            try {
              const { data, errors } = await client.mutations.connectGitHub({ code: oauthCode.trim() })
              if (errors?.length || !data) throw new Error(errors?.[0]?.message || 'Échec de connexion GitHub.')
              connect('github', alias.trim() || 'GitHub connecté')
              setNotice(t('GitHub connecté via Amplify.', 'GitHub connected via Amplify.'))
              setChoice(''); setAlias(''); setOauthCode('')
            } catch (err) {
              setNotice(formatAmplifyError(err, 'Impossible de connecter GitHub.'))
            }
            return
          }
          if (!connect(selected.id, alias.trim())) return
          setNotice(t(`${selected.name} a été ajouté.`, `${selected.name} was added.`))
          setChoice(''); setAlias(''); setOauthCode('')
        }}>
          <label className="block text-sm font-semibold">{t('Fournisseur', 'Provider')}<select required value={choice} className={`${field} mt-1`} onChange={(e) => { setChoice(e.target.value as ProviderId | ''); setAlias(''); setOauthCode(''); setNotice('') }}><option value="">{t('Choisir une source', 'Choose a source')}</option>{groups.map(([group, name]) => <optgroup key={group} label={name}>{providers.filter((item) => item.group === group).map((item) => {
            const stub = isSocialStub(item.id)
            return <option key={item.id} value={item.id} disabled={stub || connections[item.id] !== undefined || !isAllowed(policies[item.id], scraper)}>{item.name}{stub ? ' · non implémenté' : connections[item.id] !== undefined ? t(' · ajouté', ' · added') : !isAllowed(policies[item.id], scraper) ? t(' · indisponible', ' · unavailable') : ''}</option>
          })}</optgroup>)}</select></label>
          {selected && !isSocialStub(selected.id) && <label className="block text-sm font-semibold">{selected.group === 'ai' ? t('Nom de l’espace IA (facultatif)', 'AI workspace name (optional)') : t('Nom du profil (facultatif)', 'Profile name (optional)')}<input maxLength={80} value={alias} onChange={(e) => setAlias(e.target.value)} className={`${field} mt-1`} placeholder={t('Ex. Mon espace de travail', 'E.g. My workspace')} /></label>}
          {selected?.id === 'github' && <label className="block text-sm font-semibold">{t('Code OAuth GitHub (facultatif)', 'GitHub OAuth code (optional)')}<input value={oauthCode} onChange={(e) => setOauthCode(e.target.value)} className={`${field} mt-1`} placeholder="code retourné par GitHub OAuth" /></label>}
          <Button type="submit" disabled={!selected || isSocialStub(selected.id) || connections[selected.id] !== undefined || !isAllowed(policies[selected.id], scraper)}><Plus size={17} /> {t('Connecter', 'Connect')}</Button>
        </form>
        <div className="border-t border-line pt-3"><h4 className="text-sm font-semibold">{t('Sources ajoutées', 'Added sources')} ({linked.length})</h4>
          {linked.length ? <ul className="mt-2 divide-y divide-line">{linked.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><div className="flex min-w-0 items-center gap-2"><span className="size-2 shrink-0 rounded-full" style={{ background: item.color }} /><div className="min-w-0"><strong>{item.name}</strong><p className="break-words text-muted">{connections[item.id] && `${connections[item.id]} · `}{isAllowed(policies[item.id], scraper) ? t('Connectée', 'Connected') : t('Bloquée par la politique', 'Blocked by policy')}</p></div></div><Button variant="ghost" aria-label={t(`Retirer ${item.name}`, `Remove ${item.name}`)} onClick={() => { void disconnect(item.id); setNotice(t(`${item.name} a été retiré.`, `${item.name} was removed.`)) }}>{t('Retirer', 'Remove')}</Button></li>)}</ul> : <p className="mt-2 text-sm text-muted">{t('Aucune source connectée.', 'No sources connected.')}</p>}
          {notice && <p role="status" className="mt-2 text-sm text-brand">{notice}</p>}
        </div>
      </div>
      <div className="min-w-0 space-y-4 rounded-xl border border-line bg-soft p-4">
        <div><h3 className="font-display text-2xl">{t('Conversations IA (import ZIP/JSON)', 'AI conversations (ZIP/JSON import)')}</h3><p className="mt-1 text-sm text-muted">{t('Importez vos exports existants sans connecter de compte.', 'Import your existing exports without connecting an account.')}</p></div>
        <section className="rounded-lg border border-line bg-panel p-3">
          <h4 className="text-sm font-semibold">{t('Import export LinkedIn (ZIP)', 'LinkedIn export import (ZIP)')}</h4>
          <p className="mt-1 text-sm text-muted">{t('Importez l’archive ZIP officielle LinkedIn. Les données rejoignent le même pipeline d’import que les exports IA.', 'Import the official LinkedIn ZIP export. It uses the same import pipeline as AI exports.')}</p>
        </section>
        <label className="block text-sm font-semibold">{t('Assistant d’origine', 'Source assistant')}<select value={origin} className={`${field} mt-1`} onChange={(e) => setOrigin(e.target.value as ProviderId)}>{providers.filter((item) => item.group === 'ai').map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <div className="flex flex-wrap gap-2"><label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-line bg-tint px-3 text-sm font-semibold text-brand focus-within:ring-2 focus-within:ring-brand focus-within:ring-offset-2 hover:border-brand"><Upload size={17} /> {busy ? t('Lecture…', 'Reading…') : t('Importer un fichier', 'Import file')}<input type="file" className="sr-only" accept=".json,.txt,.md,.zip" disabled={busy} onChange={importFile} /></label><Button variant="outline" disabled={!conversations.length} onClick={() => downloadJson('sira-conversations.json', { format: 'sira-conversations-v1', conversations: conversations.map(({ title, content, provider }) => ({ title, content, provider })) })}><ArrowDownToLine size={17} /> {t('Exporter en JSON', 'Export as JSON')}</Button></div>
        <p className="flex items-start gap-2 text-sm text-muted"><CircleHelp size={16} className="mt-0.5 shrink-0" />{t('TXT, Markdown, JSON SIRA/compatible (ex. ChatGPT/Claude) ou ZIP LinkedIn officiel.', 'TXT, Markdown, SIRA/compatible JSON (e.g. ChatGPT/Claude), or official LinkedIn ZIP.')}</p>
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
