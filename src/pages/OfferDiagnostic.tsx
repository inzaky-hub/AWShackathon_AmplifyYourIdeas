import { useState } from 'react'
import { OfferInput } from '../components/diagnostic/OfferInput'
import { DiagnosticReport } from '../components/diagnostic/DiagnosticReport'
import { generateClient } from 'aws-amplify/data'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const client = generateClient<any>()

interface DiagnosticResult {
  id: string
  keywords: Array<{
    keyword: string
    status: 'proven' | 'to_confirm' | 'missing'
    supportingProofTitles: string[]
  }>
  createdAt: string
}

export function OfferDiagnostic() {
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState<DiagnosticResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  // For MVP, assume graph has nodes (will be replaced with real check in task 38)
  const hasGraph = true

  const handleSubmit = async (offerText: string) => {
    setIsLoading(true)
    setError(null)
    setResult(null)

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const response = await (client as any).mutations.runDiagnostic({ offerText })
      if (response.errors?.length) {
        throw new Error(response.errors[0].message)
      }
      const data = response.data
      setResult({
        id: data.id,
        keywords: (data.keywords ?? []).map((k: {
          keyword: string
          status: string
          supportingProofTitles?: string[]
        }) => ({
          keyword: k.keyword,
          status: k.status as 'proven' | 'to_confirm' | 'missing',
          supportingProofTitles: k.supportingProofTitles ?? [],
        })),
        createdAt: data.createdAt ?? new Date().toISOString(),
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Une erreur est survenue.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCreateTargetedCV = (diagnosticId: string) => {
    // Navigate to CV editor with diagnostic pre-loaded (task 38)
    console.log('Create targeted CV from diagnostic:', diagnosticId)
    window.location.href = `/cv?diagnosticId=${diagnosticId}`
  }

  return (
    <div className="flex-1 px-gutter-md lg:px-gutter-xl py-gutter-md flex flex-col gap-gutter-lg">
      <header>
        <h1 className="font-headline text-headline-md text-on-surface">Analyse d&apos;offre</h1>
        <p className="font-body text-body-sm text-on-surface-variant mt-1">
          Collez une offre d&apos;emploi pour voir quelles compétences de votre graphe correspondent.
        </p>
      </header>

      <div className="bg-surface border border-outline rounded-lg p-gutter-lg shadow-card">
        <OfferInput
          onSubmit={handleSubmit}
          isLoading={isLoading}
          hasGraph={hasGraph}
        />
      </div>

      {error && (
        <div className="flex items-center gap-2 px-3 py-2.5 rounded-md bg-error-container border border-error/20" role="alert">
          <span className="material-symbols-outlined text-[16px] text-error" aria-hidden="true">error</span>
          <span className="font-body text-body-sm text-on-error-container">{error}</span>
        </div>
      )}

      {result && (
        <DiagnosticReport
          result={result}
          onCreateTargetedCV={handleCreateTargetedCV}
        />
      )}
    </div>
  )
}
