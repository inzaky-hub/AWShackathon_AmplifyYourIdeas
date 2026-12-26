import { useState } from 'react'
import { EntityCard } from '../components/queue/EntityCard'
import { extractEntities } from '../lib/extractionEngine'
import type { ValidationQueueItem } from '../types/domain'
import { nanoid } from 'nanoid'

// Sample data for demo (will be replaced by AppSync queries in task 16)
const SAMPLE_ITEMS: ValidationQueueItem[] = [
  { id: nanoid(), ownerId: 'demo', entityType: 'Technology', value: 'React', confidence: 0.95, sourceProofId: 'proof-1', sourceExcerpt: 'J ai developpe une application avec React et TypeScript pour la gestion des flux de tresorerie.', status: 'pending', createdAt: new Date().toISOString() },
  { id: nanoid(), ownerId: 'demo', entityType: 'Skill', value: 'Analyse', confidence: 0.90, sourceProofId: 'proof-1', sourceExcerpt: 'Analyse financiere approfondie des comptes clients avec cartographie des flux.', status: 'pending', createdAt: new Date().toISOString() },
  { id: nanoid(), ownerId: 'demo', entityType: 'Client', value: 'Horizon', confidence: 0.60, sourceProofId: 'proof-1', sourceExcerpt: 'Reunion avec Horizon Consulting pour la revue des objectifs Q4 2026.', status: 'pending', createdAt: new Date().toISOString() },
  { id: nanoid(), ownerId: 'demo', entityType: 'Date_Range', value: 'novembre 2026', confidence: 0.80, sourceProofId: 'proof-2', sourceExcerpt: 'Formation suivie en novembre 2026 sur la modelisation financiere avancee.', status: 'pending', createdAt: new Date().toISOString() },
  { id: nanoid(), ownerId: 'demo', entityType: 'Amount', value: '18 %', confidence: 0.80, sourceProofId: 'proof-3', sourceExcerpt: 'Extension de perimetre de +18 % sur le contrat renouvele avec le client B2B.', status: 'pending', createdAt: new Date().toISOString() },
]

export function ValidationQueue() {
  const [items, setItems] = useState<ValidationQueueItem[]>(SAMPLE_ITEMS)
  const [confirmed, setConfirmed] = useState(0)
  const [rejected, setRejected] = useState(0)

  // Test extraction with a sample text
  const [testText, setTestText] = useState('')
  const [testLoading, setTestLoading] = useState(false)

  const handleConfirm = async (id: string, editedValue?: string) => {
    setItems(prev => prev.filter(item => item.id !== id))
    if (editedValue) console.log(`Confirmed with edit: ${editedValue}`)
    setConfirmed(c => c + 1)
    // TODO task 16: call AppSync confirmEntity mutation
  }

  const handleReject = async (id: string) => {
    setItems(prev => prev.filter(item => item.id !== id))
    setRejected(r => r + 1)
    // TODO task 16: call AppSync rejectEntity mutation
  }

  const handleConfirmAll = async () => {
    setConfirmed(c => c + items.length)
    setItems([])
  }

  const handleRejectAll = async () => {
    setRejected(r => r + items.length)
    setItems([])
  }

  const handleTest = async () => {
    if (!testText.trim()) return
    setTestLoading(true)
    try {
      const extracted = await extractEntities(testText, 'test-proof')
      const newItems: ValidationQueueItem[] = extracted.map(e => ({
        id: nanoid(),
        ownerId: 'demo',
        entityType: e.entityType,
        value: e.value,
        confidence: e.confidence,
        sourceProofId: e.sourceProofId,
        sourceExcerpt: e.sourceExcerpt ?? '',
        status: 'pending',
        createdAt: new Date().toISOString(),
      }))
      setItems(prev => [...prev, ...newItems])
    } finally {
      setTestLoading(false)
    }
  }

  return (
    <div className="flex-1 px-gutter-md lg:px-gutter-xl py-gutter-md flex flex-col gap-gutter-lg">
      <header className="flex items-center justify-between gap-gutter-md">
        <div>
          <h1 className="font-headline text-headline-md text-on-surface">File de validation</h1>
          <p className="font-body text-body-sm text-on-surface-variant mt-0.5">
            {items.length > 0 ? `${items.length} entite${items.length > 1 ? 's' : ''} a confirmer` : 'File vide'}
            {(confirmed + rejected) > 0 && ` — ${confirmed} validee${confirmed > 1 ? 's' : ''}, ${rejected} ignoree${rejected > 1 ? 's' : ''}`}
          </p>
        </div>
        {items.length > 0 && (
          <div className="flex items-center gap-gutter-sm">
            <button type="button" onClick={handleConfirmAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 transition-opacity">
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">done_all</span>
              Tout valider
            </button>
            <button type="button" onClick={handleRejectAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-container text-on-surface-variant font-label text-label-lg hover:text-on-surface transition-colors">
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">remove_done</span>
              Tout ignorer
            </button>
          </div>
        )}
      </header>

      {/* Extraction test tool */}
      <div className="bg-surface border border-outline rounded-lg p-gutter-md shadow-card">
        <h2 className="font-title text-title-md text-on-surface mb-3">Tester l extraction</h2>
        <div className="flex flex-col gap-2">
          <textarea
            value={testText}
            onChange={e => setTestText(e.target.value)}
            rows={3}
            placeholder="Collez un texte pour voir les entites extraites (technologies, competences, clients, dates, montants)..."
            className="px-3 py-2 rounded border border-outline bg-surface-container-low font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary-container resize-none transition-colors"
          />
          <button type="button" onClick={handleTest} disabled={testLoading || !testText.trim()}
            className="self-start inline-flex items-center gap-1.5 px-4 py-2 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 disabled:opacity-50 transition-opacity">
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">search</span>
            {testLoading ? 'Extraction...' : 'Extraire les entites'}
          </button>
        </div>
      </div>

      {/* Queue */}
      {items.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <span className="material-symbols-outlined text-[48px] text-on-surface-variant" aria-hidden="true">task_alt</span>
            <p className="font-headline text-headline-md text-on-surface-variant mt-3">File vide</p>
            <p className="font-body text-body-sm text-on-surface-variant mt-1">Capturez des preuves pour voir des entites apparaitre ici.</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
          {items.map(item => (
            <EntityCard key={item.id} item={item} onConfirm={handleConfirm} onReject={handleReject} />
          ))}
        </div>
      )}
    </div>
  )
}