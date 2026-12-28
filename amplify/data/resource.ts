import { a, defineData } from '@aws-amplify/backend';
import { confirmEntityFn } from '../functions/confirm-entity/resource';
import { offerDiagnosticFn } from '../functions/offer-diagnostic/resource';
import { githubProviderFn } from '../functions/github-provider/resource';
import { cvGeneratorFn } from '../functions/cv-generator/resource';
import { accountDeletionFn } from '../functions/account-deletion/resource';
import { aiKeyManagerFn } from '../functions/ai-key-manager/resource';
import { promoteUserFn }       from '../functions/promote-user/resource';

const schema = a.schema({

  // ── Proof (evidence items) ──────────────────────────────────────
  Proof: a.model({
    type:          a.enum(['markdown', 'photo', 'github', 'zip', 'manual']),
    title:         a.string().required(),
    status:        a.enum(['pending', 'extracting', 'extracted', 'ocr_empty', 'ocr_failed', 'extraction_failed']),
    extractedText: a.string(),
    s3Key:         a.string(),
    ocrPages:      a.integer().default(0),
  }).authorization(allow => [allow.owner()]),

  // ── Knowledge Graph Node ────────────────────────────────────────
  GraphNode: a.model({
    type:        a.enum(['Person', 'Skill', 'Project', 'Experience', 'Training', 'ProofRef', 'Client', 'Technology']),
    label:       a.string().required(),
    properties:  a.json(),
    confirmedAt: a.datetime(),
    sourceProofId: a.string(),
  }).authorization(allow => [allow.owner()]),

  // ── Knowledge Graph Edge ────────────────────────────────────────
  GraphEdge: a.model({
    sourceNodeId: a.string().required(),
    targetNodeId: a.string().required(),
    label:        a.enum(['proves', 'belongs_to', 'learned_in', 'used_in', 'employed_by', 'trained_at']),
  }).authorization(allow => [allow.owner()]),

  // ── Validation Queue Item ───────────────────────────────────────
  ValidationQueueItem: a.model({
    entityType:    a.enum(['Technology', 'Skill', 'Client', 'Date_Range', 'Amount']),
    value:         a.string().required(),
    editedValue:   a.string(),
    originalValue: a.string(),
    confidence:    a.float().required(),
    sourceProofId: a.string().required(),
    sourceExcerpt: a.string(),
    status:        a.enum(['pending', 'confirmed', 'rejected']),
  }).authorization(allow => [allow.owner()]),

  // ── CV Document ─────────────────────────────────────────────────
  CVDocument: a.model({
    templateId:  a.enum(['minimal', 'modern', 'compact']),
    sections:    a.json(),
    typography:  a.json(),
    accentColor: a.string().default('#0071E3'),
    atsMode:     a.boolean().default(false),
  }).authorization(allow => [allow.owner()]),

  // ── CV Version ──────────────────────────────────────────────────
  CVVersion: a.model({
    name:     a.string().required(),
    notes:    a.string(),
    snapshot: a.json().required(),
  }).authorization(allow => [allow.owner()]),

  // ── Offer Diagnostic ────────────────────────────────────────────
  OfferDiagnostic: a.model({
    offerText: a.string().required(),
    keywords:  a.json(),
  }).authorization(allow => [allow.owner()]),

  // ── Custom Mutations ────────────────────────────────────────────

  /**
   * confirmEntity — atomic transaction resolver:
   *   1. Authorize (identity.sub == item.owner)
   *   2. Delete the ValidationQueueItem
   *   3. Put a new GraphNode
   * Returns the created GraphNode, or null on error.
   */
  confirmEntity: a
    .mutation()
    .arguments({
      id: a.string().required(),
      editedValue: a.string(),
    })
    .returns(a.ref('GraphNode'))
    .authorization(allow => [allow.authenticated()])
    .handler(a.handler.function(confirmEntityFn)),

  /**
   * runDiagnostic — matches offer keywords against the user's Knowledge Graph.
   * Returns an OfferDiagnostic record with proven/to_confirm/missing status per keyword.
   */
  runDiagnostic: a
    .mutation()
    .arguments({ offerText: a.string().required() })
    .returns(a.ref('OfferDiagnostic'))
    .authorization(allow => [allow.authenticated()])
    .handler(a.handler.function(offerDiagnosticFn)),

  /**
   * connectGitHub — exchanges a GitHub OAuth code for an access token,
   * fetches repos, normalises them into VQ items and creates a Proof record.
   * Returns true on success.
   */
  connectGitHub: a
    .mutation()
    .arguments({ code: a.string().required(), csrfState: a.string() })
    .returns(a.boolean())
    .authorization(allow => [allow.authenticated()])
    .handler(a.handler.function(githubProviderFn)),

  /**
   * disconnectGitHub — removes the stored GitHub token for the calling user.
   */
  disconnectGitHub: a
    .mutation()
    .arguments({ unused: a.boolean() })
    .returns(a.boolean())
    .authorization(allow => [allow.authenticated()])
    .handler(a.handler.function(githubProviderFn)),

  /**
   * exportCV — renders an ATS-safe PDF via Puppeteer and returns a 15-min
   * presigned S3 GET URL.  Used only when ATS mode is active; non-ATS export
   * is performed client-side by @react-pdf/renderer.
   */
  exportCV: a
    .mutation()
    .arguments({
      documentJson: a.string().required(), // JSON-serialised CVDocument
      exportDate:   a.string().required(), // ISO 8601 date e.g. "2025-01-15"
      lastName:     a.string().required(),
    })
    .returns(a.string())                   // presigned URL
    .authorization(allow => [allow.authenticated()])
    .handler(a.handler.function(cvGeneratorFn)),

  /**
   * deleteAccount — permanently deletes all data for the calling user:
   *   DynamoDB records (PK-based + GSI1 owner scan), S3 objects under
   *   proofs/<sub>/, exports/<sub>/, pdfs/<sub>/, and the Cognito user.
   * ownerId is passed explicitly from the client so the resolver can
   * forward it; the Lambda verifies it matches identity.sub.
   * Requirement 16.6: completes within 30 seconds.
   */
  deleteAccount: a
    .mutation()
    .arguments({ ownerId: a.string().required() })
    .returns(a.boolean())
    .authorization(allow => [allow.authenticated()])
    .handler(a.handler.function(accountDeletionFn)),

  /**
   * saveAIProviderKey — chiffre et stocke la clé API IA fournie par l'utilisateur (KMS + DynamoDB).
   * Retourne uniquement une référence opaque (jamais la clé en clair).
   */
  saveAIProviderKey: a
    .mutation()
    .arguments({
      providerId: a.string().required(),
      apiKey:     a.string(),
      baseUrl:    a.string(),
      model:      a.string(),
      enabled:    a.boolean(),
    })
    .returns(a.string())
    .authorization(allow => [allow.authenticated()])
    .handler(a.handler.function(aiKeyManagerFn)),

  /**
   * deleteAIProviderKey — supprime la clé API IA chiffrée d'un provider pour l'utilisateur courant.
   */
  deleteAIProviderKey: a
    .mutation()
    .arguments({
      providerId: a.string().required(),
    })
    .returns(a.boolean())
    .authorization(allow => [allow.authenticated()])
    .handler(a.handler.function(aiKeyManagerFn)),


  /**
   * promoteUserToAdmin — ajoute un utilisateur au groupe Cognito "Admin".
   * Réservé aux membres du groupe Admin.
   */
  promoteUserToAdmin: a
    .mutation()
    .arguments({ email: a.string().required() })
    .returns(a.boolean())
    .authorization(allow => [allow.group('Admin')])
    .handler(a.handler.function(promoteUserFn)),

  // ── Provider Config (admin-managed) ─────────────────────────────
  ProviderConfig: a.model({
    providerId:   a.string().required(),
    displayName:  a.string().required(),
    state:        a.enum(['active', 'inactive']),
    enabled:      a.boolean().default(false),
    mode:         a.enum(['api', 'scraper']),
    apiKeyRef:    a.string(),
    baseUrl:      a.string(),
    model:        a.string(),
  }).authorization(allow => [allow.group('Admin')]),

});

export type Schema = typeof schema;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
