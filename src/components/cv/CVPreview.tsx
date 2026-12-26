import { useEffect, useRef, useState } from 'react'
import { Document, Page, Text, View, StyleSheet, Font, pdf } from '@react-pdf/renderer'
import type { CVDocument, CVSection } from '../../types/domain'

// Register fonts
Font.register({
  family: 'Inter',
  fonts: [
    { src: 'https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiJ-Ek-_EeA.woff', fontWeight: 400 },
    { src: 'https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuGKYAZ9hiJ-Ek-_EeA.woff', fontWeight: 500 },
    { src: 'https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuI6fAZ9hiJ-Ek-_EeA.woff', fontWeight: 600 },
    { src: 'https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuFCfAZ9hiJ-Ek-_EeA.woff', fontWeight: 700 },
  ],
})

// ── Minimal template styles ──────────────────────────────────────

function makeStyles(doc: CVDocument) {
  const fontSize = doc.typography.bodyFontSizePt
  const lineHeight = { compact: 1.3, normal: 1.5, relaxed: 1.7 }[doc.typography.lineSpacing]
  const accent = doc.atsMode ? '#1D1D1F' : doc.accentColor

  return StyleSheet.create({
    page: {
      fontFamily: 'Inter',
      fontSize: fontSize,
      color: '#1D1D1F',
      paddingTop: 40,
      paddingBottom: 40,
      paddingLeft: 48,
      paddingRight: 48,
      lineHeight,
    },
    name: {
      fontSize: fontSize + 10,
      fontWeight: 700,
      color: '#1D1D1F',
      marginBottom: 4,
    },
    contact: {
      fontSize: fontSize - 1,
      color: '#6E6E73',
      marginBottom: 20,
    },
    sectionTitle: {
      fontSize: fontSize + 1,
      fontWeight: 600,
      color: accent,
      borderBottomWidth: 1,
      borderBottomColor: '#E5E5EA',
      paddingBottom: 2,
      marginBottom: 8,
      marginTop: 14,
    },
    entryTitle: {
      fontSize: fontSize,
      fontWeight: 600,
      color: '#1D1D1F',
    },
    entrySubtitle: {
      fontSize: fontSize - 1,
      color: '#6E6E73',
    },
    entryDate: {
      fontSize: fontSize - 1,
      color: '#6E6E73',
    },
    entryDescription: {
      fontSize: fontSize - 1,
      color: '#3D3D3F',
      marginTop: 2,
    },
    entryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: 6,
    },
    skillPill: {
      backgroundColor: doc.atsMode ? 'transparent' : '#F2F2F7',
      borderRadius: 4,
      paddingHorizontal: 6,
      paddingVertical: 2,
      marginRight: 4,
      marginBottom: 4,
    },
    skillsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginTop: 2,
    },
    summaryText: {
      fontSize: fontSize,
      color: '#3D3D3F',
      marginBottom: 4,
    },
  })
}

// ── CV Document renderer ─────────────────────────────────────────

function formatDateRange(start?: string, end?: string): string {
  if (!start) return ''
  const fmt = (d: string) => {
    const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc']
    const parts = d.split('-')
    if (parts.length >= 2) return `${months[parseInt(parts[1], 10) - 1]} ${parts[0]}`
    return d
  }
  return end ? `${fmt(start)} – ${end === 'Present' ? 'Présent' : fmt(end)}` : fmt(start)
}

function escapeText(text?: string): string {
  if (!text) return ''
  return text.replace(/[*_[\]#`]/g, c => `\\${c}`)
}

function CVSectionView({ section, styles }: { section: CVSection; styles: ReturnType<typeof makeStyles> }) {
  if (!section.visible || section.entries.length === 0) return null

  if (section.type === 'Skills') {
    return (
      <View>
        <Text style={styles.sectionTitle}>{escapeText(section.heading)}</Text>
        <View style={styles.skillsRow}>
          {section.entries.map(entry => (
            <View key={entry.id} style={styles.skillPill}>
              <Text style={{ fontSize: (styles.entryTitle.fontSize as number) - 1, color: '#1D1D1F' }}>
                {escapeText(entry.title)}
              </Text>
            </View>
          ))}
        </View>
      </View>
    )
  }

  if (section.type === 'Summary') {
    return (
      <View>
        <Text style={styles.sectionTitle}>{escapeText(section.heading)}</Text>
        {section.entries.map(entry => (
          <Text key={entry.id} style={styles.summaryText}>{escapeText(entry.description ?? entry.title)}</Text>
        ))}
      </View>
    )
  }

  return (
    <View>
      <Text style={styles.sectionTitle}>{escapeText(section.heading)}</Text>
      {section.entries.map(entry => (
        <View key={entry.id} style={{ marginBottom: 8 }}>
          <View style={styles.entryRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.entryTitle}>{escapeText(entry.title)}</Text>
              {entry.subtitle && <Text style={styles.entrySubtitle}>{escapeText(entry.subtitle)}</Text>}
            </View>
            {(entry.startDate ?? entry.endDate) && (
              <Text style={styles.entryDate}>
                {formatDateRange(entry.startDate, entry.endDate)}
              </Text>
            )}
          </View>
          {entry.description && (
            <Text style={styles.entryDescription}>{escapeText(entry.description)}</Text>
          )}
        </View>
      ))}
    </View>
  )
}

function CVPdfDocument({ doc }: { doc: CVDocument }) {
  const styles = makeStyles(doc)
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {doc.sections.map(section => (
          <CVSectionView key={section.id} section={section} styles={styles} />
        ))}
      </Page>
    </Document>
  )
}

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
        const blob = await pdf(<CVPdfDocument doc={cvDoc} />).toBlob()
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
