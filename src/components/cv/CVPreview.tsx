import { useEffect, useRef, useState, createElement } from 'react'
import { pdf, type DocumentProps } from '@react-pdf/renderer'
import type { ReactElement } from 'react'
import { getTemplate } from './templates'
import type { CVDocument } from '../../types/domain'

// ── CVPreview component ──────────────────────────────────────────

interface CVPreviewProps {
  document: CVDocument
  onClickEntry?: (entryId: string, field: string) => void
  scale?: number
}

export function CVPreview({ document: cvDoc, onClickEntry: _onClickEntry, scale }: CVPreviewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [pdfUrl, setPdfUrl] = useState<string | null>(null)
  const [isRendering, setIsRendering] = useState(false)
  const renderTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Re-render PDF when document changes (debounced 300ms)
  useEffect(() => {
    if (renderTimeoutRef.current) clearTimeout(renderTimeoutRef.current)
    renderTimeoutRef.current = setTimeout(async () => {
      setIsRendering(true)
      try {
        const Template = getTemplate(cvDoc.template)
        const element = createElement(Template, { doc: cvDoc }) as ReactElement<DocumentProps>
        const blob = await pdf(element).toBlob()
        const url = URL.createObjectURL(blob)
        setPdfUrl(prev => {
          if (prev) URL.revokeObjectURL(prev)
          return url
        })
      } catch (err) {
        console.error('PDF render error:', err)
      } finally {
        setIsRendering(false)
      }
    }, 300)

    return () => {
      if (renderTimeoutRef.current) clearTimeout(renderTimeoutRef.current)
    }
  }, [cvDoc])

  // Cleanup blob URL on unmount
  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div ref={containerRef} className="relative w-full h-full bg-surface-container flex flex-col items-center overflow-auto py-4">
      {/* Loading overlay */}
      {isRendering && (
        <div className="absolute inset-0 flex items-center justify-center bg-surface/60 z-10">
          <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-surface border border-outline shadow-card">
            <span className="material-symbols-outlined text-[16px] text-primary animate-spin" aria-hidden="true">progress_activity</span>
            <span className="font-label text-label-md text-on-surface-variant">Rendu PDF…</span>
          </div>
        </div>
      )}

      {/* PDF iframe preview */}
      {pdfUrl ? (
        <div
          className="bg-surface shadow-card-md rounded-sm"
          style={{
            width: '595pt',
            minHeight: '842pt',
            transform: scale ? `scale(${scale})` : undefined,
            transformOrigin: 'top center',
          }}
        >
          <iframe
            src={`${pdfUrl}#toolbar=0&navpanes=0&scrollbar=0`}
            title="Aperçu du CV"
            className="w-full border-0 rounded-sm"
            style={{ height: '842pt' }}
          />
        </div>
      ) : (
        <div
          className="bg-surface shadow-card-md rounded-sm flex items-center justify-center"
          style={{ width: '595pt', minHeight: '842pt' }}
        >
          <div className="text-center p-8">
            <span className="material-symbols-outlined text-[48px] text-on-surface-variant" aria-hidden="true">article</span>
            <p className="font-body text-body-md text-on-surface-variant mt-2">
              Ajoutez des sections pour voir l'aperçu de votre CV
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
