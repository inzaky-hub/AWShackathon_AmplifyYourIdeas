import { Document, Page, Text, View, StyleSheet, Font } from '@react-pdf/renderer'
import type { CVDocument, CVSection } from '../../../types/domain'
import { escapeText, formatDateRange } from './helpers'

Font.register({
  family: 'Inter',
  fonts: [
    { src: 'https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuLyfAZ9hiJ-Ek-_EeA.woff', fontWeight: 400 },
    { src: 'https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuI6fAZ9hiJ-Ek-_EeA.woff', fontWeight: 600 },
    { src: 'https://fonts.gstatic.com/s/inter/v13/UcCO3FwrK3iLTeHuS_fvQtMwCp50KnMw2boKoduKmMEVuFCfAZ9hiJ-Ek-_EeA.woff', fontWeight: 700 },
  ],
})

interface TemplateProps { doc: CVDocument }

function buildStyles(doc: CVDocument) {
  const fs = Math.min(doc.typography.bodyFontSizePt, 10)
  const lh = { compact: 1.2, normal: 1.35, relaxed: 1.5 }[doc.typography.lineSpacing]
  const accent = doc.atsMode ? '#1D1D1F' : doc.accentColor
  return StyleSheet.create({
    page:       { fontFamily: 'Inter', fontSize: fs, color: '#1D1D1F', paddingTop: 28, paddingBottom: 28, paddingHorizontal: 36, lineHeight: lh },
    secTitle:   { fontSize: fs, fontWeight: 700, color: accent, marginTop: 8, marginBottom: 3, borderBottomWidth: 0.5, borderBottomColor: accent, paddingBottom: 1 },
    entryTitle: { fontSize: fs, fontWeight: 600, color: '#1D1D1F' },
    entryMeta:  { fontSize: fs - 1, color: '#6E6E73' },
    entryDesc:  { fontSize: fs - 1, color: '#3D3D3F', marginTop: 1 },
    entryRow:   { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 1 },
    entryBlock: { marginBottom: 5 },
    skillRow:   { flexDirection: 'row', flexWrap: 'wrap', marginTop: 2 },
    skillTag:   { backgroundColor: doc.atsMode ? 'transparent' : '#F2F2F7', borderRadius: 2, paddingHorizontal: 4, paddingVertical: 1, fontSize: fs - 1, marginRight: 3, marginBottom: 3 },
    summary:    { fontSize: fs, color: '#3D3D3F' },
  })
}

function Section({ section, styles }: { section: CVSection; styles: ReturnType<typeof buildStyles> }) {
  if (!section.visible || section.entries.length === 0) return null
  if (section.type === 'Summary') return (
    <View>
      <Text style={styles.secTitle}>{escapeText(section.heading)}</Text>
      {section.entries.map(e => <Text key={e.id} style={styles.summary}>{escapeText(e.description ?? e.title)}</Text>)}
    </View>
  )
  if (section.type === 'Skills') return (
    <View>
      <Text style={styles.secTitle}>{escapeText(section.heading)}</Text>
      <View style={styles.skillRow}>
        {section.entries.map(e => <View key={e.id} style={styles.skillTag}><Text>{escapeText(e.title)}</Text></View>)}
      </View>
    </View>
  )
  return (
    <View>
      <Text style={styles.secTitle}>{escapeText(section.heading)}</Text>
      {section.entries.map(e => (
        <View key={e.id} style={styles.entryBlock}>
          <View style={styles.entryRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.entryTitle}>{escapeText(e.title)}</Text>
              {e.subtitle && <Text style={styles.entryMeta}>{escapeText(e.subtitle)}</Text>}
            </View>
            {(e.startDate ?? e.endDate) && <Text style={styles.entryMeta}>{formatDateRange(e.startDate, e.endDate)}</Text>}
          </View>
          {e.description && <Text style={styles.entryDesc}>{escapeText(e.description)}</Text>}
        </View>
      ))}
    </View>
  )
}

export function CompactTemplate({ doc }: TemplateProps) {
  const styles = buildStyles(doc)
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {doc.sections.map(s => <Section key={s.id} section={s} styles={styles} />)}
      </Page>
    </Document>
  )
}
