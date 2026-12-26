import { create } from 'zustand'
import { nanoid } from 'nanoid'
import type { CVDocument, CVSection, CVEntry, Typography, TemplateId, SectionType, GraphNode, OfferDiagnosticResult } from '../types/domain'

const DEFAULT_DOCUMENT: CVDocument = {
  ownerId: '',
  template: 'minimal',
  sections: [],
  typography: { fontFamily: 'Inter', bodyFontSizePt: 11, lineSpacing: 'normal' },
  accentColor: '#0071E3',
  atsMode: false,
  updatedAt: new Date().toISOString(),
}

interface CVStore {
  document: CVDocument
  isDirty: boolean
  activeEntryId: string | null
  activeField: string | null

  // Document-level
  setOwner: (ownerId: string) => void
  setTemplate: (template: TemplateId) => void
  setTypography: (patch: Partial<Typography>) => void
  setAccentColor: (hex: string) => void
  toggleATSMode: () => void
  loadDocument: (doc: CVDocument) => void
  loadVersion: (snapshot: CVDocument) => void
  markClean: () => void

  // Sections
  addSection: (type: SectionType) => string
  removeSection: (sectionId: string) => void
  updateSection: (sectionId: string, patch: Partial<Omit<CVSection, 'entries'>>) => void
  toggleSectionVisibility: (sectionId: string) => void
  reorderSections: (from: number, to: number) => void

  // Entries
  addEntry: (sectionId: string, entry?: Partial<CVEntry>) => string
  removeEntry: (sectionId: string, entryId: string) => void
  updateEntry: (sectionId: string, entryId: string, patch: Partial<CVEntry>) => void
  reorderEntries: (sectionId: string, from: number, to: number) => void
  populateFromGraph: (sectionId: string, nodes: GraphNode[]) => void
  linkProof: (entryId: string, proofId: string) => void
  loadDiagnosticResult: (result: OfferDiagnosticResult) => void

  // Active editing
  setActive: (entryId: string | null, field?: string | null) => void
}

function arrayMove<T>(arr: T[], from: number, to: number): T[] {
  const result = [...arr]
  const [item] = result.splice(from, 1)
  result.splice(to, 0, item)
  return result
}

function touch(state: CVStore): Partial<CVStore> {
  return { isDirty: true, document: { ...state.document, updatedAt: new Date().toISOString() } }
}

export const useCVStore = create<CVStore>((set, get) => ({
  document: DEFAULT_DOCUMENT,
  isDirty: false,
  activeEntryId: null,
  activeField: null,

  setOwner: (ownerId) => set(s => ({ document: { ...s.document, ownerId } })),

  setTemplate: (template) => set(s => ({
    ...touch(s),
    document: { ...s.document, template },
  })),

  setTypography: (patch) => set(s => ({
    ...touch(s),
    document: { ...s.document, typography: { ...s.document.typography, ...patch } },
  })),

  setAccentColor: (hex) => set(s => ({
    ...touch(s),
    document: { ...s.document, accentColor: hex },
  })),

  toggleATSMode: () => set(s => ({
    ...touch(s),
    document: { ...s.document, atsMode: !s.document.atsMode },
  })),

  loadDocument: (doc) => set({ document: doc, isDirty: false }),
  loadVersion: (snapshot) => set({ document: snapshot, isDirty: false }),
  markClean: () => set({ isDirty: false }),

  addSection: (type) => {
    const id = nanoid()
    set(s => ({
      ...touch(s),
      document: {
        ...s.document,
        sections: [...s.document.sections, { id, type, heading: type, visible: true, entries: [] }],
      },
      activeEntryId: null,
    }))
    return id
  },

  removeSection: (sectionId) => set(s => ({
    ...touch(s),
    document: { ...s.document, sections: s.document.sections.filter(sec => sec.id !== sectionId) },
  })),

  updateSection: (sectionId, patch) => set(s => ({
    ...touch(s),
    document: {
      ...s.document,
      sections: s.document.sections.map(sec => sec.id === sectionId ? { ...sec, ...patch } : sec),
    },
  })),

  toggleSectionVisibility: (sectionId) => set(s => ({
    ...touch(s),
    document: {
      ...s.document,
      sections: s.document.sections.map(sec => sec.id === sectionId ? { ...sec, visible: !sec.visible } : sec),
    },
  })),

  reorderSections: (from, to) => set(s => ({
    ...touch(s),
    document: { ...s.document, sections: arrayMove(s.document.sections, from, to) },
  })),

  addEntry: (sectionId, entry = {}) => {
    const id = nanoid()
    const newEntry: CVEntry = { id, title: '', linkedProofIds: [], ...entry }
    set(s => ({
      ...touch(s),
      document: {
        ...s.document,
        sections: s.document.sections.map(sec =>
          sec.id === sectionId ? { ...sec, entries: [...sec.entries, newEntry] } : sec
        ),
      },
      activeEntryId: id,
    }))
    return id
  },

  removeEntry: (sectionId, entryId) => set(s => ({
    ...touch(s),
    document: {
      ...s.document,
      sections: s.document.sections.map(sec =>
        sec.id === sectionId ? { ...sec, entries: sec.entries.filter(e => e.id !== entryId) } : sec
      ),
    },
    activeEntryId: get().activeEntryId === entryId ? null : get().activeEntryId,
  })),

  updateEntry: (sectionId, entryId, patch) => set(s => ({
    ...touch(s),
    document: {
      ...s.document,
      sections: s.document.sections.map(sec =>
        sec.id === sectionId
          ? { ...sec, entries: sec.entries.map(e => e.id === entryId ? { ...e, ...patch } : e) }
          : sec
      ),
    },
  })),

  reorderEntries: (sectionId, from, to) => set(s => ({
    ...touch(s),
    document: {
      ...s.document,
      sections: s.document.sections.map(sec =>
        sec.id === sectionId ? { ...sec, entries: arrayMove(sec.entries, from, to) } : sec
      ),
    },
  })),

  populateFromGraph: (sectionId, nodes) => {
    const entries: CVEntry[] = nodes.map(node => ({
      id: nanoid(),
      title: node.label,
      subtitle: (node.properties?.organization as string) ?? undefined,
      startDate: (node.properties?.startDate as string) ?? undefined,
      endDate: (node.properties?.endDate as string) ?? undefined,
      description: undefined,
      sourceNodeId: node.id,
      linkedProofIds: [],
    }))
    set(s => ({
      ...touch(s),
      document: {
        ...s.document,
        sections: s.document.sections.map(sec =>
          sec.id === sectionId ? { ...sec, entries: [...sec.entries, ...entries] } : sec
        ),
      },
    }))
  },

  linkProof: (entryId, proofId) => set(s => ({
    ...touch(s),
    document: {
      ...s.document,
      sections: s.document.sections.map(sec => ({
        ...sec,
        entries: sec.entries.map(e =>
          e.id === entryId && !e.linkedProofIds.includes(proofId)
            ? { ...e, linkedProofIds: [...e.linkedProofIds, proofId] }
            : e
        ),
      })),
    },
  })),

  loadDiagnosticResult: (result) => {
    // Create CV entries from proven + to_confirm keywords
    const provenKeywords = result.keywords
      .filter(k => k.status === 'proven' || k.status === 'to_confirm')
      .map(k => k.keyword)

    if (provenKeywords.length === 0) return

    set(s => {
      const sections = [...s.document.sections]

      // Find existing Skills section or create one
      let skillsSectionIdx = sections.findIndex(sec => sec.type === 'Skills')
      if (skillsSectionIdx === -1) {
        sections.push({
          id: nanoid(),
          type: 'Skills',
          heading: 'Compétences',
          visible: true,
          entries: [],
        })
        skillsSectionIdx = sections.length - 1
      }

      // Add entries for each proven keyword (avoid duplicates)
      const existingTitles = new Set(
        sections[skillsSectionIdx].entries.map(e => e.title.toLowerCase())
      )

      const newEntries: CVEntry[] = provenKeywords
        .filter(kw => !existingTitles.has(kw.toLowerCase()))
        .map(kw => ({
          id: nanoid(),
          title: kw,
          linkedProofIds: [],
        }))

      if (newEntries.length > 0) {
        sections[skillsSectionIdx] = {
          ...sections[skillsSectionIdx],
          entries: [...sections[skillsSectionIdx].entries, ...newEntries],
        }
      }

      return {
        isDirty: true,
        document: {
          ...s.document,
          sections,
          updatedAt: new Date().toISOString(),
        },
      }
    })
  },

  setActive: (entryId, field = null) => set({ activeEntryId: entryId, activeField: field }),
}))

// Auto-save to localStorage (debounced 500ms)
let saveTimer: ReturnType<typeof setTimeout> | null = null
useCVStore.subscribe(state => {
  if (!state.isDirty) return
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem('sira_cv_draft', JSON.stringify(state.document))
    } catch { /* storage full — ignore */ }
  }, 500)
})

// Restore from localStorage on first load
const savedDraft = localStorage.getItem('sira_cv_draft')
if (savedDraft) {
  try {
    const doc = JSON.parse(savedDraft) as CVDocument
    useCVStore.getState().loadDocument(doc)
  } catch { /* corrupt — ignore */ }
}
