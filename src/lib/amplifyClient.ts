import { generateClient } from 'aws-amplify/data'
import outputs from '../../amplify_outputs.json'

const rawOutputs = outputs as Record<string, unknown>

export const isAuthConfigured = Boolean(rawOutputs && rawOutputs.auth)
export const isDataConfigured = Boolean(rawOutputs && rawOutputs.data)
export const isStorageConfigured = Boolean(rawOutputs && rawOutputs.storage)

export const DATA_NOT_CONFIGURED_MESSAGE =
  'Le backend Amplify Data n’est pas encore configuré dans amplify_outputs.json. Exécutez « npx ampx sandbox » pour générer les identifiants AWS.'

// Types alignés exactement sur amplify/data/resource.ts (sans importer les ressources Node/CDK côté navigateur).
export type ProofType = 'markdown' | 'photo' | 'github' | 'zip' | 'manual'
export type ProofStatus = 'pending' | 'extracting' | 'extracted' | 'ocr_empty' | 'ocr_failed' | 'extraction_failed'
export type GraphNodeType = 'Person' | 'Skill' | 'Project' | 'Experience' | 'Training' | 'ProofRef' | 'Client' | 'Technology'
export type GraphEdgeLabel = 'proves' | 'belongs_to' | 'learned_in' | 'used_in' | 'employed_by' | 'trained_at'
export type ValidationEntityType = 'Technology' | 'Skill' | 'Client' | 'Date_Range' | 'Amount'
export type ValidationStatus = 'pending' | 'confirmed' | 'rejected'
export type CVTemplateId = 'minimal' | 'modern' | 'compact'
export type ProviderState = 'active' | 'inactive'
export type ProviderMode = 'api' | 'scraper'

export type ProofRecord = {
  id: string
  type?: ProofType | null
  title: string
  status?: ProofStatus | null
  extractedText?: string | null
  s3Key?: string | null
  ocrPages?: number | null
  createdAt?: string | null
  updatedAt?: string | null
}

export type GraphNodeRecord = {
  id: string
  type?: GraphNodeType | null
  label: string
  properties?: string | Record<string, unknown> | null
  confirmedAt?: string | null
  sourceProofId?: string | null
  createdAt?: string | null
  updatedAt?: string | null
}

export type GraphEdgeRecord = {
  id: string
  sourceNodeId: string
  targetNodeId: string
  label?: GraphEdgeLabel | null
  createdAt?: string | null
  updatedAt?: string | null
}

export type ValidationQueueItemRecord = {
  id: string
  entityType?: ValidationEntityType | null
  value: string
  editedValue?: string | null
  originalValue?: string | null
  confidence: number
  sourceProofId: string
  sourceExcerpt?: string | null
  status?: ValidationStatus | null
  createdAt?: string | null
  updatedAt?: string | null
}

export type CVDocumentRecord = {
  id: string
  templateId?: CVTemplateId | null
  sections?: string | Record<string, unknown> | null
  typography?: string | Record<string, unknown> | null
  accentColor?: string | null
  atsMode?: boolean | null
  createdAt?: string | null
  updatedAt?: string | null
}

export type CVVersionRecord = {
  id: string
  name: string
  notes?: string | null
  snapshot: string | Record<string, unknown>
  createdAt?: string | null
  updatedAt?: string | null
}

export type OfferDiagnosticRecord = {
  id: string
  offerText: string
  keywords?: string | unknown[] | null
  createdAt?: string | null
  updatedAt?: string | null
}

export type ProviderConfigRecord = {
  id: string
  providerId: string
  displayName: string
  state?: ProviderState | null
  enabled?: boolean | null
  mode?: ProviderMode | null
  apiKeyRef?: string | null
  baseUrl?: string | null
  model?: string | null
  createdAt?: string | null
  updatedAt?: string | null
}

type GraphQLErrorItem = { message: string }
type ListResult<T> = Promise<{ data: T[]; errors?: GraphQLErrorItem[] }>
type SingleResult<T> = Promise<{ data: T | null; errors?: GraphQLErrorItem[] }>

interface ModelOps<T> {
  list: (args?: { limit?: number }) => ListResult<T>
  get: (args: { id: string }) => SingleResult<T>
  create: (args: Partial<T>) => SingleResult<T>
  update: (args: Partial<T> & { id: string }) => SingleResult<T>
  delete: (args: { id: string }) => SingleResult<T>
}

export interface SiraDataClient {
  models: {
    Proof: ModelOps<ProofRecord>
    GraphNode: ModelOps<GraphNodeRecord>
    GraphEdge: ModelOps<GraphEdgeRecord>
    ValidationQueueItem: ModelOps<ValidationQueueItemRecord>
    CVDocument: ModelOps<CVDocumentRecord>
    CVVersion: ModelOps<CVVersionRecord>
    OfferDiagnostic: ModelOps<OfferDiagnosticRecord>
    ProviderConfig: ModelOps<ProviderConfigRecord>
  }
  mutations: {
    confirmEntity: (args: { id: string; editedValue?: string }) => SingleResult<GraphNodeRecord>
    runDiagnostic: (args: { offerText: string }) => SingleResult<OfferDiagnosticRecord>
    connectGitHub: (args: { code: string; csrfState?: string }) => SingleResult<boolean>
    disconnectGitHub: (args: { unused?: boolean }) => SingleResult<boolean>
    exportCV: (args: { documentJson: string; exportDate: string; lastName: string }) => SingleResult<string>
    deleteAccount: (args: { ownerId: string }) => SingleResult<boolean>
    saveAIProviderKey: (args: { providerId: string; apiKey?: string; baseUrl?: string; model?: string; enabled?: boolean }) => SingleResult<string>
    deleteAIProviderKey: (args: { providerId: string }) => SingleResult<boolean>
  }
}

/**
 * Client GraphQL Amplify Gen 2 typé selon amplify/data/resource.ts.
 * Note : amplify/data/resource.ts exporte `typeof schema` (ModelSchema) et non `ClientSchema<typeof schema>`,
 * et importe les ressources Lambda qui utilisent `process` (Node). Ce typage miroir évite toute erreur côté navigateur
 * sans modifier amplify/.
 */
export const client = generateClient() as unknown as SiraDataClient

export function parseJsonObject(value: unknown): Record<string, unknown> {
  if (!value) return {}
  if (typeof value === 'string') {
    try {
      const parsed: unknown = JSON.parse(value)
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : {}
    } catch {
      return {}
    }
  }
  return typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

export function formatAmplifyError(err: unknown, fallback = 'Erreur de communication avec le backend Amplify.'): string {
  if (err instanceof Error && err.message) return err.message
  if (err && typeof err === 'object' && 'errors' in err && Array.isArray((err as { errors?: unknown[] }).errors)) {
    const first = (err as { errors: { message?: string }[] }).errors[0]
    if (first?.message) return first.message
  }
  return fallback
}
