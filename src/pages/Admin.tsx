import { useState, useEffect } from 'react'
import { generateClient } from 'aws-amplify/data'
import { ProviderRegistry } from '../lib/providers/ProviderRegistry'

// Auto-register all providers on import
import '../lib/providers/github.provider'
import '../lib/providers/linkedin.provider'
import '../lib/providers/credyl.provider'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const client = generateClient<any>()

type ProviderState = 'active' | 'inactive'
type ProviderMode = 'api' | 'scraper'

interface ProviderDisplay {
  id: string
  displayName: string
  mode: ProviderMode
  state: ProviderState
  isUpdating: boolean
}

const MODE_LABELS: Record<ProviderMode, string> = {
  api:     'API',
  scraper: 'Scraper',
}

const MODE_COLORS: Record<ProviderMode, string> = {
  api:     'bg-primary-container text-on-primary-container',
  scraper: 'bg-surface-container text-on-surface-variant',
}

const PROVIDER_DESCRIPTIONS: Record<string, string> = {
  github:  "Importe repos publics, langages et activité via l'API GitHub.",
  linkedin: "Importation LinkedIn — non disponible en MVP. Activation requise.",
  credyl:  "Importation Credyl — non disponible en MVP. Activation requise.",
}

export function Admin() {
  const [providers, setProviders] = useState<ProviderDisplay[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const all = ProviderRegistry.getInstance().getAll()
    const list: ProviderDisplay[] = all.map(({ provider, state }) => ({
      id: provider.id,
      displayName: provider.displayName,
      mode: provider.mode,
      state,
      isUpdating: false,
    }))
    setProviders(list)
    setIsLoading(false)
  }, [])

  const handleToggle = async (providerId: string, currentState: ProviderState) => {
    const newState: ProviderState = currentState === 'active' ? 'inactive' : 'active'

    // Optimistic update — mark as updating
    setProviders(prev => prev.map(p =>
      p.id === providerId ? { ...p, isUpdating: true } : p
    ))

    try {
      // Update client-side registry
      ProviderRegistry.getInstance().setState(providerId, newState)

      // Persist to DynamoDB via AppSync
      const existing = await client.models.ProviderConfig.list({
        filter: { providerId: { eq: providerId } }
      })

      if (existing.data?.length > 0) {
        await client.models.ProviderConfig.update({
          id: existing.data[0].id,
          state: newState,
        })
      } else {
        const entry = ProviderRegistry.getInstance().getAll().find(p => p.provider.id === providerId)
        if (entry) {
          await client.models.ProviderConfig.create({
            providerId,
            displayName: entry.provider.displayName,
            state: newState,
            mode: entry.provider.mode,
          })
        }
      }

      setProviders(prev => prev.map(p =>
        p.id === providerId ? { ...p, state: newState, isUpdating: false } : p
      ))
    } catch (err) {
      console.error('Failed to update provider state:', err)
      // Revert optimistic update
      ProviderRegistry.getInstance().setState(providerId, currentState)
      setProviders(prev => prev.map(p =>
        p.id === providerId ? { ...p, isUpdating: false } : p
      ))
    }
  }

  return (
    <div className="flex-1 px-gutter-md lg:px-gutter-xl py-gutter-md flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-md text-on-surface">Administration</h1>
        <p className="font-body text-body-sm text-on-surface-variant mt-1">
          Gérez les sources de données connectées à Sira.
        </p>
      </header>

      {/* Providers section */}
      <section className="flex flex-col gap-gutter-sm">
        <h2 className="font-title text-title-md text-on-surface">Fournisseurs de données</h2>
        <p className="font-body text-body-sm text-on-surface-variant">
          Activez ou désactivez les sources depuis lesquelles les utilisateurs peuvent importer des données.
          Le mode <span className="font-label text-label-md">Scraper</span> requiert une activation explicite et des identifiants utilisateur.
        </p>

        {isLoading ? (
          <div className="flex items-center gap-2 py-4">
            <span
              className="material-symbols-outlined text-[20px] text-on-surface-variant animate-spin"
              aria-hidden="true"
            >
              progress_activity
            </span>
            <span className="font-body text-body-sm text-on-surface-variant">Chargement…</span>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {providers.map(provider => (
              <div
                key={provider.id}
                className="bg-surface border border-outline rounded-lg p-gutter-md flex items-center gap-gutter-md shadow-card"
              >
                {/* Provider icon */}
                <div className="w-10 h-10 rounded-md bg-surface-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px] text-on-surface-variant" aria-hidden="true">
                    {provider.id === 'github' ? 'code' : 'link'}
                  </span>
                </div>

                {/* Provider info */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-title text-title-md text-on-surface">{provider.displayName}</span>
                    <span className={`px-1.5 py-0.5 rounded font-label text-label-sm ${MODE_COLORS[provider.mode]}`}>
                      {MODE_LABELS[provider.mode]}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
                    {PROVIDER_DESCRIPTIONS[provider.id] ?? 'Fournisseur tiers.'}
                  </p>
                </div>

                {/* State badge + toggle */}
                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-full font-label text-label-md ${
                      provider.state === 'active'
                        ? 'bg-[#E8F5E9] text-[#2E7D32]'
                        : 'bg-surface-container text-on-surface-variant'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[12px]" aria-hidden="true">
                      {provider.state === 'active' ? 'check_circle' : 'radio_button_unchecked'}
                    </span>
                    {provider.state === 'active' ? 'Actif' : 'Inactif'}
                  </span>

                  {/* Toggle switch */}
                  <button
                    type="button"
                    onClick={() => handleToggle(provider.id, provider.state)}
                    disabled={provider.isUpdating}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-state-change disabled:opacity-50 ${
                      provider.state === 'active'
                        ? 'bg-primary'
                        : 'bg-surface-container border border-outline'
                    }`}
                    aria-label={`${provider.state === 'active' ? 'Désactiver' : 'Activer'} ${provider.displayName}`}
                    role="switch"
                    aria-checked={provider.state === 'active'}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-surface shadow-card transition-transform duration-state-change ${
                        provider.state === 'active' ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Compliance note */}
      <div className="flex items-start gap-2 px-3 py-2.5 rounded-md bg-surface-container border border-outline">
        <span className="material-symbols-outlined text-[16px] text-on-surface-variant mt-0.5" aria-hidden="true">
          info
        </span>
        <div>
          <p className="font-label text-label-md text-on-surface">Note de conformité</p>
          <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
            Les fournisseurs en mode Scraper ne sont pas implémentés dans cette version MVP.
            Leur activation est une décision de conformité — l'outil est prêt à les accueillir,
            l'activation est contrôlée par l'administrateur.
          </p>
        </div>
      </div>
    </div>
  )
}
