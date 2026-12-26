// ── Core domain types ───────────────────────────────────────────

export type NodeType = 'Person' | 'Skill' | 'Project' | 'Experience' | 'Training' | 'ProofRef' | 'Client' | 'Technology'
export type EdgeLabel = 'proves' | 'belongs_to' | 'learned_in' | 'used_in' | 'employed_by' | 'trained_at'
export type ProofType = 'markdown' | 'photo' | 'github' | 'zip' | 'manual'
export type ProofStatus = 'pending' | 'extracting' | 'extracted' | 'ocr_empty' | 'ocr_failed' | 'extraction_failed'
export type EntityType = 'Technology' | 'Skill' | 'Client' | 'Date_Range' | 'Amount'
export type VQStatus = 'pending' | 'confirmed' | 'rejected'
export type TemplateId = 'minimal' | 'modern' | 'compact'
export type LineSpacing = 'compact' | 'normal' | 'relaxed'
export type FontFamily = 'Inter' | 'Lato' | 'Merriweather'
export type SectionType = 'Summary' | 'Experience' | 'Education' | 'Skills' | 'Projects' | 'Certifications' | 'Languages' | 'Custom'
export type DiagnosticStatus = 'proven' | 'to_confirm' | 'missing'

export interface GraphNode {
  id: string
  ownerId: string
  type: NodeType
  label: string
  properties: Record<string, unknown>
  createdAt: string
  confirmedAt: string
  sourceProofId?: string
}

export interface GraphEdge {
  id: string
  ownerId: string
  sourceNodeId: string
  targetNodeId: string
  label: EdgeLabel
  createdAt: string
}

export interface Proof {
  id: string
  ownerId: string
  type: ProofType
  status: ProofStatus
  title: string
  s3Key?: string
  extractedText?: string
  createdAt: string
}

export interface ValidationQueueItem {
  id: string
  ownerId: string
  entityType: EntityType
  value: string
  editedValue?: string
  originalValue?: string
  confidence: number
  sourceProofId: string
  sourceExcerpt?: string
  status: VQStatus
  createdAt: string
}

export interface CVEntry {
  id: string
  title: string
  subtitle?: string
  startDate?: string
  endDate?: string
  description?: string
  sourceNodeId?: string
  linkedProofIds: string[]
}

export interface CVSection {
  id: string
  type: SectionType
  heading: string
  visible: boolean
  entries: CVEntry[]
}

export interface Typography {
  fontFamily: FontFamily
  bodyFontSizePt: number
  lineSpacing: LineSpacing
}

export interface CVDocument {
  ownerId: string
  template: TemplateId
  sections: CVSection[]
  typography: Typography
  accentColor: string
  atsMode: boolean
  updatedAt: string
}

export interface CVVersion {
  id: string
  ownerId: string
  name: string
  notes?: string
  snapshot: CVDocument
  createdAt: string
}

export interface DiagnosticKeyword {
  keyword: string
  status: DiagnosticStatus
  supportingProofTitles: string[]
}

export interface OfferDiagnosticResult {
  id: string
  ownerId: string
  offerText: string
  keywords: DiagnosticKeyword[]
  createdAt: string
}