import { useState } from 'react'

const MAX_CHARS = 5000

interface OfferInputProps {
  onSubmit: (offerText: string) => void
  isLoading: boolean
  hasGraph: boolean
}

export function OfferInput({ onSubmit, isLoading, hasGraph }: OfferInputProps) {
  const [text, setText] = useState('')
  const charCount = text.length
  const isOverLimit = charCount > MAX_CHARS
  const isEmpty = text.trim().length === 0

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!isEmpty && !isOverLimit && !isLoading && hasGraph) {
      onSubmit(text.trim())
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
      {/* Empty graph warning */}
      {!hasGraph && (
        <div className="flex items-start gap-2 px-3 py-2.5 rounded-md bg-surface-container border border-outline" role="alert">
          <span className="material-symbols-outlined text-[16px] text-on-surface-variant mt-0.5" aria-hidden="true">info</span>
          <p className="font-body text-body-sm text-on-surface-variant">
            Votre graphe est vide — ajoutez et validez des preuves avant de lancer un diagnostic.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        <label htmlFor="offer-text" className="font-label text-label-lg text-on-surface">
          Texte de l&apos;offre d&apos;emploi
        </label>
        <textarea
          id="offer-text"
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="Copiez-collez le texte complet de l'offre d'emploi ici..."
          rows={12}
          className={`w-full px-4 py-3 bg-surface-container-low border rounded-md font-body text-body-md text-on-surface placeholder:text-on-surface-variant resize-none focus:outline-none focus:bg-surface transition-colors duration-state-change ${
            isOverLimit
              ? 'border-error focus:border-error focus:ring-2 focus:ring-error-container'
              : 'border-outline-variant focus:border-primary focus:ring-2 focus:ring-primary-container'
          }`}
          disabled={isLoading}
          aria-describedby="char-count"
        />
        <div className="flex items-center justify-between">
          <span
            id="char-count"
            className={`font-label text-label-md tabular-nums ${isOverLimit ? 'text-error' : 'text-on-surface-variant'}`}
          >
            {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()}
          </span>
          {isOverLimit && (
            <span className="font-label text-label-md text-error">
              Trop long de {(charCount - MAX_CHARS).toLocaleString()} caractères
            </span>
          )}
        </div>
      </div>

      <button
        type="submit"
        disabled={isEmpty || isOverLimit || isLoading || !hasGraph}
        className="self-start inline-flex items-center gap-2 px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {isLoading ? (
          <>
            <span className="material-symbols-outlined text-[18px] animate-spin" aria-hidden="true">progress_activity</span>
            Analyse en cours...
          </>
        ) : (
          <>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">search</span>
            Analyser l&apos;offre
          </>
        )}
      </button>
    </form>
  )
}
