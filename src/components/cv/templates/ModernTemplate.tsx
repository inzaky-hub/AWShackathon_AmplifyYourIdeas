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

const LEFT_TYPES = new Set(['Skills', 'Languages', 'Certifications', 'Summary'])

function buildStyles(doc: CVDocument) {
  const fs = doc.typography.bodyFontSizePt
  const lh = { compact: 1.3, normal: 1.5, relaxed: 1.7 }[doc.typography.lineSpacing]
  const accent = doc.atsMode ? '#1D1D1F' : doc.accentColor
  const leftBg = doc.atsMode ? '#FFFFFF' : '#F9F9FB'
  return StyleSheet.create({
    page:       { fontFamily: 'Inter', fontSize: fs, color: '#1D1D1F', flexDirection: 'row', lineHeight: lh },
    left:       { width: '34%', backgroundColor: leftBg, padding: 28, borderRightWidth: 1, borderRightColor: '#E5E5EA' },
    right:      { flex: 1, padding: 32 },
    secTitleL:  { fontSize: fs, fontWeight: 700, color: accent, marginTop: 18, marginBottom: 6, borderBottomWidth: 1, borderBottomColor: accent, paddingBottom: 2 },
    secTitleR:  { fontSize: fs + 1, fontWeight: 600, color: accent, marginTop: 16, marginBottom: 6, borderBottomWidth: 1, borderBottomColor: '#E5E5EA', paddingBottom: 2 },
    entryTitle: { fontSize: fs, fontWeight: 600, color: '#1D1D1F' },
    entryMeta:  { fontSize: fs - 1, color: '#6E6E73' },
    entryDesc:  { fontSize: fs - 1, color: '#3D3D3F', marginTop: 2 },
    entryRow:   { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 },
    entryBlock: { marginBottom: 10 },
    skillTag:   { fontSize: fs - 1, color: '#3D3D3F', paddingVertical: 1 },
    summary:    { fontSize: fs, color: '#3D3D3F' },
  })
}

function LeftSection({ section, styles }: { section: CVSection; styles: ReturnType<typeof buildStyles> }) {
  if (!section.visible || section.entries.length === 0) return null
  return (
    <View>
      <Text style={styles.secTitleL}>{escapeText(section.heading)}</Text>
      {section.type === 'Summary'
        ? section.entries.map(e => <Text key={e.id} style={styles.summary}>{escapeText(e.description ?? e.title)}</Text>)
        : section.entries.map(e => <Text key={e.id} style={styles.skillTag}>{escapeText(e.title)}</Text>)
      }
    </View>
  )
}

function RightSection({ section, styles }: { section: CVSection; styles: ReturnType<typeof buildStyles> }) {
  if (!section.visible || section.entries.length === 0) return null
  return (
    <View>
      <Text style={styles.secTitleR}>{escapeText(section.heading)}</Text>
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

export function ModernTemplate({ doc }: TemplateProps) {
  const styles = buildStyles(doc)
  const leftSections  = doc.sections.filter(s => LEFT_TYPES.has(s.type))
  const rightSections = doc.sections.filter(s => !LEFT_TYPES.has(s.type))
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.left}>
          {leftSections.map(s => <LeftSection key={s.id} section={s} styles={styles} />)}
        </View>
        <View style={styles.right}>
          {rightSections.map(s => <RightSection key={s.id} section={s} styles={styles} />)}
        </View>
      </Page>
    </Document>
  )
}
