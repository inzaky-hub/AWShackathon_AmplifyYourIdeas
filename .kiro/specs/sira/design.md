# Design Document

## Overview

Sira is a proof-based career documentation web app deployed as a React/TypeScript SPA on AWS Amplify Hosting. Users capture raw career evidence (Markdown notes, photos, GitHub commits, AI exports), extract structured entities from it via a deterministic Lambda-based engine, validate those entities into a personal knowledge graph, and produce targeted CVs with a live WYSIWYG editor — all within a single AWS account on Amplify free tier.

### System Architecture

```mermaid
graph TB
    subgraph Browser["Browser (React SPA)"]
        UI["React 18 + Vite\nComponents / Pages"]
        ZS["Zustand Stores\n(cvStore, graphStore)"]
        D3["D3.js Graph\nVisualizer"]
        RPR["react-pdf/renderer\n(client PDF)"]
    end

    subgraph Amplify["AWS Amplify Hosting (CDN)"]
        SPA["SPA Bundle\n(S3 + CloudFront)"]
    end

    subgraph Auth["Amazon Cognito"]
        UP["User Pool\n(email + password)"]
    end

    subgraph API["AWS AppSync (GraphQL)"]
        GQL["GraphQL API\n+ Subscriptions"]
        RES["VTL / JS Resolvers"]
    end

    subgraph DB["Amazon DynamoDB"]
        TBL["SiraMain\nSingle-table"]
    end

    subgraph Storage["Amazon S3"]
        S3B["sira-uploads\n(proofs, exports, PDFs)"]
    end

    subgraph Compute["AWS Lambda (Node.js 20)"]
        EE["extraction-engine"]
        OCR["ocr-processor"]
        GHP["github-provider"]
        ZIP["zip-parser"]
        CVG["cv-generator\n(Puppeteer)"]
    end

    subgraph Services["AWS Services"]
        TXT["AWS Textract\n(async OCR)"]
        KMS["AWS KMS\n(token encryption)"]
        SES["Amazon SES\n(Cognito emails)"]
        CW["CloudWatch Logs\n(auth events)"]
    end

    Browser --> Amplify
    Browser -->|"Amplify Auth SDK"| Auth
    Browser -->|"Amplify API SDK"| API
    API --> RES
    RES -->|"DynamoDB SDK"| DB
    API -->|"Lambda invoke"| Compute
    Compute --> DB
    Compute --> Storage
    Compute --> TXT
    Compute --> KMS
    Browser -->|"presigned URL"| Storage
    Auth --> SES
    Auth --> CW
```

### Data Flow Narrative

**Proof ingestion**: The browser uploads files directly to S3 via a Cognito-signed presigned URL, then calls the `createProof` AppSync mutation. For Markdown and manual entries the mutation body carries the text; for photos/ZIPs the mutation carries only the S3 key. AppSync resolvers write the PROOF record to DynamoDB and invoke the appropriate Lambda function asynchronously.

**Entity extraction**: Each Lambda reads the proof content (from DynamoDB text field or by parsing the S3 object), runs the deterministic extraction engine, and writes VALIDATION_QUEUE_ITEM records to DynamoDB. AppSync subscriptions push new queue items to the browser in real time.

**Validation → graph**: When the user confirms an entity, the browser calls the `confirmEntity` mutation. The AppSync resolver writes a NODE record (and optionally an EDGE record) to DynamoDB and fires the `onNodeAdded` subscription. The D3 visualizer reacts to the subscription and adds the node without a page reload.

**CV generation**: The CV editor stores all state in the Zustand `cvStore`. On every edit the browser re-renders the react-pdf/renderer tree for the live preview. On "Export PDF" the renderer serializes to a Blob and triggers a download. For ATS mode the browser calls the `exportCV` mutation, AppSync invokes the `cv-generator` Lambda, which renders HTML via Puppeteer and writes the PDF to S3; AppSync returns a 15-minute presigned URL for download.

---

## Architecture

The system follows a three-tier architecture: a React SPA hosted on Amplify Hosting communicates through AppSync GraphQL to a set of Lambda functions and DynamoDB. All compute runs serverless; there are no always-on EC2 or container instances. The browser performs all CV preview rendering client-side via react-pdf/renderer, keeping Lambda invocations minimal and within free tier.

The design separates concerns into five bounded contexts:
- **Identity** — Cognito User Pool, session management, auth flows
- **Evidence** — Proof ingestion (Markdown, photo, GitHub, ZIP), OCR, extraction engine, validation queue
- **Knowledge Graph** — Node/Edge storage, AppSync traversal queries, D3 visualizer
- **Career Output** — CV editor state machine, template rendering, PDF generation, version management
- **Provider Registry** — pluggable external data source adapters, admin activation

## Frontend Architecture

### Component Hierarchy

```
App
├── AuthGuard                      ← Cognito session gate
│   └── AppShell
│       ├── Sidebar (240px fixed)
│       │   ├── NavItem × n
│       │   └── ValidationQueueBadge
│       ├── MainWorkspace (flex-1)
│       │   ├── Dashboard
│       │   │   ├── ProofGrid
│       │   │   │   └── ProofCard × n
│       │   │   └── QuickEntryShortcut
│       │   ├── ProofCapture
│       │   │   ├── MarkdownEditor (CodeMirror 6)
│       │   │   ├── PhotoUpload (dropzone)
│       │   │   └── ManualEntryForm
│       │   ├── ValidationQueue
│       │   │   ├── EntityCard × n
│       │   │   └── BatchReviewToolbar
│       │   ├── GraphView
│       │   │   ├── GraphVisualizer (D3 canvas)
│       │   │   └── GraphListView (table fallback)
│       │   ├── OfferDiagnostic
│       │   │   ├── OfferInput
│       │   │   └── DiagnosticReport
│       │   ├── CVEditor
│       │   │   ├── SectionTree (left pane)
│       │   │   │   ├── SectionItem × n (draggable)
│       │   │   │   │   └── EntryItem × n (draggable)
│       │   │   │   └── AddSectionButton
│       │   │   ├── CVPreview (right pane, react-pdf/renderer)
│       │   │   │   └── CVTemplate (Minimal | Modern | Compact)
│       │   │   └── CVToolbar
│       │   │       ├── TemplateSelector
│       │   │       ├── TypographyControls
│       │   │       ├── ColorPicker
│       │   │       ├── ATSModeToggle
│       │   │       └── ExportPDFButton
│       │   ├── Settings
│       │   └── Admin
│       └── RightPanel (300px fixed, contextual)
│           ├── NodeDetailPanel
│           ├── ProofBadgePanel
│           └── CVVersionDrawer
└── AuthScreens (unauthenticated)
    ├── SignIn
    ├── SignUp
    ├── VerifyEmailPending
    ├── PasswordResetRequest
    └── PasswordResetForm
```

### State Management

Zustand is used for client-side state that must be shared across the component tree without prop drilling. Two stores:

**`cvStore`** — owns the entire CV editor state machine:
```typescript
interface CVStore {
  document: CVDocument;
  isDirty: boolean;
  activeEntryId: string | null;
  updateSection: (sectionId: string, patch: Partial<CVSection>) => void;
  reorderSections: (from: number, to: number) => void;
  reorderEntries: (sectionId: string, from: number, to: number) => void;
  setTemplate: (template: TemplateId) => void;
  setTypography: (patch: Partial<Typography>) => void;
  setAccentColor: (hex: string) => void;
  toggleATSMode: () => void;
  loadVersion: (snapshot: CVDocument) => void;
}
```

**`graphStore`** — caches the knowledge graph for D3 rendering:
```typescript
interface GraphStore {
  nodes: Node[];
  edges: Edge[];
  selectedNodeId: string | null;
  addNode: (node: Node) => void;
  addEdge: (edge: Edge) => void;
  removeNode: (nodeId: string) => void;
  setSelected: (nodeId: string | null) => void;
}
```

AppSync subscription events (via Amplify API real-time) write directly into these stores. All DynamoDB persistence goes through AppSync mutations; the stores are purely the in-browser projection of server state.

### Routing

React Router v6 with `createBrowserRouter`. All routes under `/` are wrapped in `AuthGuard` which checks the Cognito session and redirects to `/sign-in` if absent.

| Path | Component | Notes |
|------|-----------|-------|
| `/sign-in` | SignIn | Public |
| `/sign-up` | SignUp | Public |
| `/verify-email` | VerifyEmailPending | Public |
| `/reset-password` | PasswordResetRequest | Public |
| `/reset-password/confirm` | PasswordResetForm | Public |
| `/` | Dashboard | Protected |
| `/capture` | ProofCapture | Protected |
| `/queue` | ValidationQueue | Protected |
| `/graph` | GraphView | Protected |
| `/diagnostic` | OfferDiagnostic | Protected |
| `/cv` | CVEditor | Protected |
| `/settings` | Settings | Protected |
| `/admin` | Admin | Protected + admin role check |

---

## Backend Architecture

### Lambda Functions

| Function | Trigger | Input | Output | Key Logic |
|----------|---------|-------|--------|-----------|
| `extraction-engine` | AppSync mutation `createProof` | `{ proofId, text, ownerId }` | Writes VQ items to DynamoDB | Tokenize → regex → dictionary → confidence score → dedup → batch write |
| `ocr-processor` | S3 event `ObjectCreated` under `proofs/` | S3 event record | Updates PROOF with extracted text; triggers extraction-engine | Textract `StartDocumentTextDetection` → poll `GetDocumentTextDetection` → flatten lines |
| `github-provider` | AppSync mutation `connectGitHub` | `{ code, ownerId }` | Writes PROOF + VQ items; stores encrypted token | OAuth exchange → GitHub REST `/user`, `/user/repos`, `/user/events` → normalize → extraction-engine |
| `zip-parser` | S3 event `ObjectCreated` under `exports/` | S3 event record | Writes VQ items via extraction-engine | Decompress ZIP → detect schema → parse JSON conversations → flatten text segments → extraction-engine |
| `cv-generator` | AppSync mutation `exportCV` | `{ cvDocument, ownerId }` | Writes PDF to S3; returns presigned URL | Render Handlebars HTML template → Puppeteer PDF → S3 PutObject → presigned URL |

### AppSync Schema (Key Types and Resolvers)

The full schema is maintained in `amplify/data/resource.ts`. Resolvers are JavaScript (not VTL) pipeline resolvers. Key resolver patterns:

**Owner filtering** — every list/get resolver appends a `FilterExpression` on `ownerId = :sub` using the Cognito sub from the request identity, enforced by the `@auth(rules: [{allow: owner}])` directive.

**Subscription authorization** — `onValidationQueueUpdate(userId)` and `onNodeAdded(userId)` subscriptions verify that `userId == context.identity.sub` before establishing the WebSocket channel.

**Transaction resolver** — `confirmEntity` uses a DynamoDB `TransactWriteItems` call: (1) delete VQ item, (2) put NODE record, (3) conditionally put EDGE record if edge data is supplied. The transaction is atomic; if any step fails, the VQ item remains and an error is returned.

**Edge integrity resolver** — `createEdge` performs a `ConditionExpression: attribute_exists(PK)` check on both source and target nodes before writing the EDGE record. On failure it returns `{ __typename: "GraphQLError", message: "Referenced node does not exist." }`.

### DynamoDB Table Design

**Table**: `SiraMain` — single table, PAY_PER_REQUEST billing.

**Primary key**: `PK` (string) + `SK` (string)

**GSI-1**: `GSI1PK` (string) + `GSI1SK` (string) — projects: ALL

```
Access patterns and their DynamoDB operations:

Get user profile               → GetItem PK=USER#<sub> SK=PROFILE
List user proofs (paginated)   → Query GSI1PK=USER#<sub> SK begins_with "PROOF#"
Get proof by id                → GetItem PK=USER#<sub> SK=PROOF#<id>
Get node by id                 → GetItem PK=USER#<sub> SK=NODE#<id>
List nodes by type             → Query GSI1PK=USER#<sub>#NODES GSI1SK begins_with "<type>#"
Get edge                       → GetItem PK=NODE#<srcId> SK=EDGE#<label>#<tgtId>
Get all edges from node        → Query PK=NODE#<srcId> SK begins_with "EDGE#"
List validation queue          → Query PK=USER#<sub> SK begins_with "VQ#"
Get current CV                 → GetItem PK=USER#<sub> SK=CV#CURRENT
List CV versions               → Query GSI1PK=USER#<sub>#CVVERSIONS (sorted by date)
Get provider config            → GetItem PK=PROVIDER#<id> SK=CONFIG
Get user provider token        → GetItem PK=USER#<sub> SK=PROVIDER#<id>#TOKEN
```

**Capacity planning**: Free tier provides 25 RCU + 25 WCU provisioned, or unlimited PAY_PER_REQUEST up to 200M requests/month free. The app uses PAY_PER_REQUEST. For 100 concurrent users each performing 10 ops/second, peak write throughput is ~1,000 WCU — well within free tier for the hackathon validation period.

---

## Components and Interfaces

### Frontend Component Contracts

Key component interfaces exposed across the component boundary:

```typescript
// GraphVisualizer — D3 force-directed canvas
interface GraphVisualizerProps {
  nodes: Node[];
  edges: Edge[];
  selectedNodeId: string | null;
  onNodeClick: (nodeId: string) => void;
  onNodeDoubleClick: (nodeId: string) => void;
}

// EntityCard — single validation queue item
interface EntityCardProps {
  item: ValidationQueueItem;
  onConfirm: (id: string, editedValue?: string) => void;
  onReject: (id: string) => void;
}

// CVPreview — react-pdf/renderer live preview
interface CVPreviewProps {
  document: CVDocument;
  onClickEntry?: (entryId: string, field: string) => void;
  scale?: number;  // defaults to containerWidth / 595
}

// ProofBadge — proof count indicator on CV entries
interface ProofBadgeProps {
  count: number;
  linkedProofIds: string[];
  onOpen: () => void;
}

// ProofStrength — traffic-light indicator
interface ProofStrengthProps {
  status: "green" | "amber" | "red";
}

// OfferInput — job offer paste area
interface OfferInputProps {
  onSubmit: (offerText: string) => void;
  isLoading: boolean;
  maxLength: 5000;
}

// DiagnosticReport — results display
interface DiagnosticReportProps {
  result: OfferDiagnosticResult;
  onCreateTargetedCV: (diagnosticId: string) => void;
}
```

### AppSync Resolver Contracts

Each AppSync resolver follows a pipeline pattern with two stages: (1) an authorization stage that extracts `context.identity.sub` and validates ownership, and (2) a data stage that performs the DynamoDB operation.

```typescript
// Resolver request template signature (JS resolvers)
interface ResolverContext {
  identity: { sub: string; username: string };
  args: Record<string, unknown>;
  source: Record<string, unknown> | null;
}

// Standard owner-filter pattern used by all list resolvers
function buildOwnerFilter(sub: string): DynamoDB.FilterExpression {
  return {
    expression: "ownerId = :sub",
    expressionValues: { ":sub": { S: sub } }
  };
}
```

### Lambda Handler Contracts

```typescript
// extraction-engine
interface ExtractionEngineEvent {
  proofId: string;
  text: string;
  ownerId: string;
}
interface ExtractionEngineResult {
  itemsCreated: number;
  proofId: string;
}

// ocr-processor (triggered by S3 event — no custom contract)
// Reads S3 key from event.Records[0].s3, writes back to DynamoDB

// github-provider
interface GitHubProviderEvent {
  code: string;        // OAuth authorization code
  ownerId: string;
  csrfState: string;
}
interface GitHubProviderResult {
  success: boolean;
  itemsQueued: number;
}

// cv-generator
interface CVGeneratorEvent {
  document: CVDocument;
  ownerId: string;
  exportDate: string;  // ISO 8601 date for filename
  lastName: string;
}
interface CVGeneratorResult {
  presignedUrl: string;  // 15-min TTL GET URL
  s3Key: string;
}
```

## Data Models

```typescript
// ── Core domain types ──────────────────────────────────────────────

type NodeType =
  | "Person"
  | "Skill"
  | "Project"
  | "Experience"
  | "Training"
  | "Proof"
  | "Client"
  | "Technology";

type EdgeLabel =
  | "proves"
  | "belongs_to"
  | "learned_in"
  | "used_in"
  | "employed_by"
  | "trained_at";

interface Node {
  id: string;             // nanoid, UUID-safe
  ownerId: string;        // Cognito sub
  type: NodeType;
  label: string;
  properties: Record<string, unknown>; // type-specific extras (dateRange, language, etc.)
  createdAt: string;      // ISO 8601
  confirmedAt: string;    // ISO 8601 — when user confirmed from VQ
}

interface Edge {
  sourceNodeId: string;
  targetNodeId: string;
  label: EdgeLabel;
  ownerId: string;
  createdAt: string;
}

// ── Proof ──────────────────────────────────────────────────────────

type ProofType = "markdown" | "photo" | "github" | "zip" | "manual";
type ProofStatus =
  | "pending"
  | "extracting"
  | "extracted"
  | "ocr-empty"
  | "ocr-failed"
  | "extraction-failed";

interface Proof {
  id: string;
  ownerId: string;
  type: ProofType;
  status: ProofStatus;
  title: string;
  s3Key?: string;         // set for photo, zip, github
  extractedText?: string; // populated after OCR or parsing
  createdAt: string;
}

// ── Validation Queue ───────────────────────────────────────────────

type EntityType = "Technology" | "Skill" | "Client" | "Date_Range" | "Amount";
type VQItemStatus = "pending" | "confirmed" | "rejected";

interface ValidationQueueItem {
  id: string;
  ownerId: string;
  entityType: EntityType;
  value: string;
  confidence: number;      // [0.0, 1.0]
  sourceProofId: string;
  sourceExcerpt: string;   // up to 200 chars from proof text
  originalValue?: string;  // set when user edits before confirming
  status: VQItemStatus;
  createdAt: string;
}

// ── CV Document ────────────────────────────────────────────────────

type SectionType =
  | "Summary"
  | "Experience"
  | "Education"
  | "Skills"
  | "Projects"
  | "Certifications"
  | "Languages"
  | "Custom";

type TemplateId = "minimal" | "modern" | "compact";
type LineSpacing = "compact" | "normal" | "relaxed";
type FontFamily = "Inter" | "Lato" | "Merriweather";

interface CVEntry {
  id: string;
  title: string;           // required
  subtitle?: string;       // company / institution
  startDate?: string;      // YYYY-MM-DD or "YYYY"
  endDate?: string;        // YYYY-MM-DD, "YYYY", or "Present"
  description?: string;    // bullet-formatted Markdown
  sourceNodeId?: string;   // set when populated from graph
  linkedProofIds: string[];
}

interface CVSection {
  id: string;
  type: SectionType;
  heading: string;
  visible: boolean;
  entries: CVEntry[];
}

interface Typography {
  fontFamily: FontFamily;
  bodyFontSizePt: number;  // 10–14
  lineSpacing: LineSpacing;
}

interface CVDocument {
  ownerId: string;
  template: TemplateId;
  sections: CVSection[];
  typography: Typography;
  accentColor: string;     // #RRGGBB
  atsMode: boolean;
  updatedAt: string;
}

// ── CV Version ─────────────────────────────────────────────────────

interface CVVersion {
  id: string;
  ownerId: string;
  name: string;            // max 60 chars
  notes?: string;
  snapshot: CVDocument;    // deep copy of CVDocument at save time
  createdAt: string;
}

// ── Provider ───────────────────────────────────────────────────────

type ProviderState = "active" | "inactive";
type ProviderMode = "api" | "scraper";

interface ProviderConfig {
  id: string;
  displayName: string;
  state: ProviderState;
  mode: ProviderMode;
  createdAt: string;
}

interface UserProviderToken {
  ownerId: string;
  providerId: string;
  encryptedToken: string;  // KMS-encrypted ciphertext blob (base64)
  createdAt: string;
  expiresAt?: string;
}

// ── Offer Diagnostic ───────────────────────────────────────────────

type DiagnosticStatus = "proven" | "to-confirm" | "missing";

interface DiagnosticKeyword {
  keyword: string;
  status: DiagnosticStatus;
  supportingProofTitles: string[]; // non-empty only for "proven"
}

interface OfferDiagnosticResult {
  id: string;
  ownerId: string;
  offerText: string;
  keywords: DiagnosticKeyword[];
  createdAt: string;
}
```

---

## CV Editor Design

### Split-Pane Layout

The CV Editor uses a two-column layout within the `MainWorkspace` area. The left pane (`SectionTree`, ~340px) holds the section and entry list; the right pane (`CVPreview`, flex-1) renders the live react-pdf/renderer output scaled to fill its container.

```
┌─────────────────────────────────────────────────────────────────┐
│  CVToolbar (template, typography, color, ATS toggle, Export)    │
├──────────────────────────┬──────────────────────────────────────┤
│  SectionTree             │  CVPreview (react-pdf/renderer)       │
│  ┌──────────────────┐    │  ┌────────────────────────────────┐  │
│  │ ≡ Experience ✓   │    │  │  John Smith                    │  │
│  │  ├─ Entry 1      │    │  │  ─────────────────────────────  │  │
│  │  └─ Entry 2      │    │  │  Experience                     │  │
│  │ ≡ Skills   ✓     │    │  │   Sr. Engineer  2022–Present    │  │
│  │  └─ Entry 1      │    │  │   • Built microservices...      │  │
│  │ ≡ Education ✓    │    │  └────────────────────────────────┘  │
│  └──────────────────┘    │                                       │
│  [+ Add Section]         │                                       │
└──────────────────────────┴───────────────────────────────────────┘
```

**Preview scaling**: `CVPreview` renders at A4 width (595pt) inside a container that may be narrower. A CSS `transform: scale(containerWidth / 595)` with `transform-origin: top left` applies pixel-perfect scaling without reflowing the PDF content. The scale factor recalculates on ResizeObserver events.

### Inline Editing Implementation

Clicking any text element in `CVPreview` fires an `onClickEntry` event carrying the `entryId` and `fieldName`. `CVEditor` sets `activeEntryId` and `activeField` in local state, which causes `SectionTree` to open and scroll to the matching `EntryEditor` component. The entry editor uses uncontrolled `<textarea>` / `<input>` elements whose `defaultValue` is set from the store; on blur or Ctrl+S the value is committed to `cvStore` via `updateEntry`. The preview re-renders within the 300ms budget because the store update triggers a React re-render of the `CVPreview` subtree.

### Drag-and-Drop

Section and entry reordering use `@dnd-kit/core` with the `useSortable` hook. Each `SectionItem` and `EntryItem` registers as a sortable draggable. On `DragEndEvent`, the `reorderSections` or `reorderEntries` action is dispatched to `cvStore`, which produces a new sections array using `arrayMove`. React re-renders the preview within 200ms. Keyboard alternative: `Alt+Arrow Up` / `Alt+Arrow Down` on a focused section or entry dispatch the same actions.

### Template System

Each template is a React component exported from `src/components/cv/templates/`:

```typescript
// Template contract
interface CVTemplateProps {
  document: CVDocument;
  onClickEntry?: (entryId: string, field: string) => void;
}

// Three implementations
export const MinimalTemplate: React.FC<CVTemplateProps>  // single-column
export const ModernTemplate: React.FC<CVTemplateProps>   // two-column, icons
export const CompactTemplate: React.FC<CVTemplateProps>  // dense single-column
```

`TemplateSelector` in the toolbar calls `cvStore.setTemplate(id)`. `CVPreview` reads `document.template` and renders the corresponding component. No content is modified; only the layout component swaps. This satisfies the content-preservation requirement (PBT-11).

### PDF Generation

**Client-side path** (primary — all templates except ATS mode):
1. `CVPreview` already renders via `@react-pdf/renderer`'s `PDFViewer` for preview.
2. On "Export PDF", `pdf(document)` from `@react-pdf/renderer` returns a `Blob`.
3. `URL.createObjectURL(blob)` → `<a download="...">` programmatic click → browser download.
4. Filename: `${lastName}_CV_${isoDate}.pdf`.

**Lambda fallback path** (ATS mode):
1. Browser calls `exportCV` mutation with the serialized `CVDocument`.
2. `cv-generator` Lambda reads the payload, renders a Handlebars HTML template with ATS-safe CSS (no colors, no SVG icons, single column, Inter only).
3. Puppeteer (headless Chrome Lambda layer) prints to PDF with `format: 'A4'`, `printBackground: false`.
4. Lambda writes the PDF to `s3://sira-uploads/pdfs/<ownerId>/<timestamp>.pdf`.
5. Lambda returns a 15-minute presigned GET URL.
6. Browser opens the URL; browser triggers download via `Content-Disposition: attachment`.

**Font embedding**: `@react-pdf/renderer` embeds Inter and Merriweather (registered via `Font.register`) as TTF subsets in the client-side PDF. The Lambda layer bundles `inter.ttf` and `merriweather-regular.ttf` for Puppeteer.

---

## Entity Extraction Engine

The extraction engine runs identically in the Lambda (`extraction-engine/handler.ts`) and in the browser preview (`src/lib/extractionEngine.ts`). The browser copy is used only for real-time feedback; the Lambda copy produces the authoritative VQ items.

### Algorithm (Step-by-Step)

```
Input:  text: string (up to 10,000 chars), proofId: string
Output: ValidationQueueItem[]

Step 1 — Normalize
  normalized = text.normalize("NFC").replace(/\r\n/g, "\n")

Step 2 — Tokenize
  tokens = split on /[\s,;:()\[\]{}<>"'`\/\\]+/
  tokens = tokens.filter(t => t.length > 0)

Step 3 — Technology extraction
  For each token t:
    key = t.toLowerCase()
    If TECHNOLOGY_DICT.has(key):
      emit Entity{ type: "Technology", value: TECHNOLOGY_DICT.get(key).canonical,
                   confidence: 0.95, startOffset: indexOf(t) }

Step 4 — Skill extraction
  For each token t:
    If SKILL_DICT.has(t.toLowerCase()):
      emit Entity{ type: "Skill", value: SKILL_DICT.get(t.toLowerCase()).canonical,
                   confidence: 0.90 }

Step 5 — Date range extraction
  pattern = /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|
              Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|
              Dec(?:ember)?)\s+(\d{4})\b
              |\b(\d{4})-(\d{2})-(\d{2})\b/gi
  For each match m:
    emit Entity{ type: "Date_Range", value: m[0], confidence: 0.80 }

Step 6 — Amount extraction
  pattern = /\b\d[\d\s,]*(?:€|\$|£|USD|EUR|GBP|k|M|%)\b/gi
  For each match m:
    emit Entity{ type: "Amount", value: m[0].trim(), confidence: 0.80 }

Step 7 — Client extraction (heuristic)
  For each sequence of 1–4 consecutive title-cased tokens not in TECHNOLOGY_DICT or SKILL_DICT:
    If not a known stop phrase (the, in, at, for, ...):
      emit Entity{ type: "Client", value: tokens.join(" "), confidence: 0.60 }

Step 8 — Deduplication
  Group entities by (type, value.toLowerCase())
  Within each group: keep the entity with highest confidence score
  If tie: keep the first occurrence

Step 9 — Annotate
  Each surviving entity gets: id = nanoid(), sourceProofId = proofId,
  sourceExcerpt = text.slice(max(0, startOffset-50), startOffset+150).trim()
```

### Confidence Score Assignment

| Match type | Score |
|-----------|-------|
| Technology — exact dictionary key | 0.95 |
| Skill — exact dictionary key | 0.90 |
| Date_Range — regex match | 0.80 |
| Amount — regex match | 0.80 |
| Client — heuristic (title-case sequence) | 0.60 |

### Dictionary Files

- `keywords/technology.json` — 400+ entries: `{ "react": { "canonical": "React", "category": "framework" }, ... }`
- `keywords/skill.json` — 200+ entries: `{ "leadership": { "canonical": "Leadership" }, ... }`
- Both files are bundled in the Lambda layer (read once at cold start, cached in module scope).

---

## Provider Architecture

### Provider Interface

```typescript
interface RawProviderData {
  items: Array<{
    type: "node" | "edge";
    payload: Record<string, unknown>;
  }>;
}

interface Provider {
  id: string;
  displayName: string;
  authenticate(): Promise<string>;         // returns access token
  fetchData(token: string): Promise<RawProviderData>;
  parse(raw: RawProviderData): {
    nodes: Omit<Node, "id" | "createdAt" | "confirmedAt">[];
    edges: Omit<Edge, "createdAt">[];
    vqItems: Omit<ValidationQueueItem, "id" | "createdAt">[];
  };
}
```

### Provider Registry

```typescript
class ProviderRegistry {
  private static instance: ProviderRegistry;
  private providers: Map<string, Provider> = new Map();

  static getInstance(): ProviderRegistry { ... }

  register(provider: Provider): void {
    this.providers.set(provider.id, provider);
  }

  async getActive(ownerId: string): Promise<Provider[]> {
    // 1. Fetch all PROVIDER_CONFIG items from DynamoDB
    // 2. Filter to state == "active"
    // 3. Return Provider instances for those IDs
  }

  async getForUser(providerId: string, ownerId: string): Promise<Provider | null> {
    const config = await this.fetchConfig(providerId);
    if (config.state !== "active") return null;
    return this.providers.get(providerId) ?? null;
  }
}
```

**Auto-discovery**: Each provider file in `amplify/functions/github-provider/providers/` calls `ProviderRegistry.getInstance().register(new MyProvider())` at module load time. The Lambda handler imports all files in that directory at cold start. Adding a new provider requires only dropping a new file — no other module changes.

### GitHub Provider Flow

```
1. Browser                  2. GitHub              3. Lambda (github-provider)
   │                            │                        │
   │── redirect ──────────────▶ │ /login/oauth/authorize │
   │                            │ (scope: read:user,     │
   │                            │  public_repo, state=X) │
   │◀── redirect with code ──── │                        │
   │                            │                        │
   │── connectGitHub(code) ─────────────────────────────▶│
   │                            │                        │── POST /login/oauth/access_token
   │                            │◀───────────────────────│── access_token
   │                            │                        │── KMS encrypt token
   │                            │                        │── DynamoDB put USER_PROVIDER_TOKEN
   │                            │                        │── GET /user
   │                            │                        │── GET /user/repos (paginated)
   │                            │                        │── GET /user/events (3yr window)
   │                            │                        │── normalize → VQ items
   │                            │                        │── DynamoDB batch write VQ items
   │◀── subscription push ─────────────────────────────── │── AppSync subscription publish
```

**Rate limit handling**: After each GitHub API response the Lambda checks `X-RateLimit-Remaining`. If it reaches 0 the Lambda pauses until `X-RateLimit-Reset` (Unix timestamp in the header) using `setTimeout`. Because Lambda max duration is 15 minutes, a large repository set may require the Lambda to write a "resume cursor" to DynamoDB and exit; a Step Functions state machine (future work) would handle multi-invocation resumption, but for MVP the Lambda re-attempts on 403 with exponential backoff up to the timeout.

---

## Security Architecture

### Authentication Flow

```
SignUp  → Cognito User Pool → SES verification email
         User clicks link  → account confirmed
SignIn  → Cognito authFlow: USER_SRP_AUTH
         → Cognito returns: id_token, access_token, refresh_token
         → Amplify stores tokens in localStorage (httpOnly not available for SPA)
         → access_token sent as Bearer in AppSync Authorization header
```

All AppSync resolvers receive `context.identity.sub` (the Cognito user sub) from the JWT and enforce the owner filter. No resolver trusts a client-supplied `ownerId` field.

### Data Isolation

The DynamoDB single-table design co-locates all user data under `PK = USER#<sub>`. Resolvers use:
```
FilterExpression: "ownerId = :sub"
ExpressionAttributeValues: { ":sub": context.identity.sub }
```
This is applied at the AppSync JS resolver layer before the DynamoDB call. The `@auth(rules: [{allow: owner, ownerField: "ownerId"}])` Amplify directive generates this pattern automatically.

### Token Encryption

OAuth tokens (GitHub) are never stored plaintext. The flow:
1. Lambda calls `KMS.encrypt({ KeyId: CMK_ARN, Plaintext: token })` → ciphertext blob.
2. Base64-encode the ciphertext blob → store as `encryptedToken` string in DynamoDB.
3. On fetch, Lambda calls `KMS.decrypt({ CiphertextBlob: base64decode(encryptedToken) })` → plaintext token in Lambda memory only.
4. The CMK ARN is an environment variable on the Lambda; IAM policy allows only the Lambda execution role to call `kms:Encrypt` / `kms:Decrypt` on that CMK.

### S3 Access

```
Bucket policy: { "Effect": "Deny", "Principal": "*", "Action": "s3:GetObject",
                 "Condition": { "StringNotEquals": { "aws:PrincipalArn": ["<lambdaRole>"] } } }
BlockPublicAccess: { BlockPublicAcls: true, IgnorePublicAcls: true,
                     BlockPublicPolicy: true, RestrictPublicBuckets: true }
```

Browser uploads use presigned PUT URLs generated by AppSync resolver (Amplify Storage SDK generates them using the authenticated Cognito identity). Browser downloads use presigned GET URLs with 15-minute TTL generated by Lambda.

### CloudWatch Logging

Authentication events (login, logout, failed login, password reset request) are logged by a Cognito post-authentication Lambda trigger with structured JSON:
```json
{ "eventType": "login", "userId": "<sub>", "timestamp": "2025-01-01T00:00:00Z",
  "success": true }
```
PII masking: email addresses are never logged. The `userId` field is the opaque Cognito sub, not the email. CloudWatch log group has a 90-day retention policy.

---

## Error Handling

### Per-Service Failure Modes

| Service | Failure Mode | Recovery Strategy |
|---------|-------------|-------------------|
| Cognito | Sign-in fails | Display "Incorrect email or password"; lock after 5 attempts for 15 min |
| Cognito | Verification link expired | Display "This verification link has expired — request a new one" with resend button |
| AppSync | Mutation timeout (>5s) | Amplify API retry with exponential backoff (3 attempts); display toast "Save failed — retrying…" |
| AppSync | Authorization error (403) | Log out user, redirect to sign-in with message "Session expired" |
| DynamoDB | Throttled write | AppSync resolver catches `ProvisionedThroughputExceededException`, returns GraphQL error; client retries after 1s |
| Lambda | Cold start delay | UI shows a spinner; Lambda timeout is 30s for extraction, 60s for GitHub fetch, 15min for cv-generator |
| Lambda | Unhandled exception | Lambda writes `{ status: "extraction-failed" }` to the PROOF record; UI displays retry button |
| Textract | No text detected | OCR Lambda sets `status: "ocr-empty"`; UI shows "No text was detected in this file" |
| Textract | API error | OCR Lambda sets `status: "ocr-failed"`; UI shows "Text extraction failed — you can add notes manually" with manual text input |
| Textract | Quota exhausted | OCR Lambda checks `ocrPagesUsed >= 100` before calling Textract; blocks with quota message |
| S3 | Upload fails (network) | Amplify Storage SDK retries 3 times with exponential backoff; on final failure shows "Upload failed — please try again" |
| S3 | Presigned URL expired | Lambda generates a fresh URL; client fetches the latest URL from AppSync before attempting download |
| GitHub API | 401 Unauthorized | Delete stored token, show "GitHub connection expired — please reconnect" with re-auth button |
| GitHub API | 403 Rate limited | Queue remaining fetches; resume after `X-RateLimit-Reset` timestamp |
| Puppeteer (Lambda) | PDF render timeout | cv-generator Lambda has 15-min timeout; on timeout returns GraphQL error "PDF generation timed out — try with fewer sections" |
| Extraction Engine | Empty result | No VQ items written; Proof status set to "extracted" with zero count; UI shows "No entities found" |

### Client-Side Error Boundaries

A React `ErrorBoundary` wraps each top-level page component. On unhandled render error it shows a "Something went wrong" fallback with a "Reload page" button, preventing a blank screen. The D3 canvas (`GraphVisualizer`) has an additional boundary because D3 mutations outside React's reconciler can produce errors that React cannot recover from normally.

### Form Validation Strategy

All forms use React Hook Form with Zod schemas. Validation runs on blur (not on every keystroke) to minimize noise. On submit, all fields are re-validated. ARIA `aria-describedby` links each field's error message element, satisfying WCAG 2.1 AA and Requirement 18.6.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Entity Extraction Idempotence

*For any* Proof text string, running the Extraction_Engine twice on the same input (with no shared mutable state between runs) produces identical output sets on both invocations. The number, type, value, and confidence of extracted entities must not change between runs.

**Validates: Requirements 8.1, 8.3**

### Property 2: Confidence Score Invariant

*For any* Proof text string, every entity produced by the Extraction_Engine has a confidence score `s` satisfying `0.0 <= s <= 1.0`. No input may cause the engine to produce a score outside this closed interval.

**Validates: Requirements 8.4**

### Property 3: Technology Deduplication Normalization

*For any* Proof text string, the Extraction_Engine produces at most one Technology entity per normalized (lowercase) technology name. If the input text contains the same technology in multiple cases ("React", "react", "REACT"), the output contains exactly one Technology entity for that name.

**Validates: Requirements 8.5**

### Property 4: CV Serialization Round-Trip

*For any* valid CVDocument state with at least one visible CVSection, the text extracted from the PDF produced by the CV_Generator must contain every visible CVSection heading string and every CVEntry title string from the input state. No visible heading or title may be absent from the extracted PDF text.

**Validates: Requirements 15.1, 15.2, 15.3, 13.16**

### Property 5: Markdown Escaping Safety

*For any* CVEntry field value containing arbitrary Unicode characters including Markdown-sensitive characters (`*`, `_`, `[`, `]`, `#`, `` ` ``), the intermediate Markdown produced by the CV_Generator must not generate structural Markdown elements (headings, links, code blocks, bold, italic) that originate from within the user-supplied field value substring.

**Validates: Requirements 15.4**

### Property 6: Knowledge Graph Edge Reference Integrity

*For any* sequence of add-node, add-edge, and delete-node operations applied to the Knowledge_Graph, every Edge in the resulting graph must reference source and target Node IDs that exist in the graph. The graph must never contain a dangling edge.

**Validates: Requirements 10.4, 10.5**

### Property 7: Validation Queue Non-Bypass

*For any* sequence of Proof submission and Entity extraction operations, every Node in the Knowledge_Graph must have a corresponding User confirmation event in the event log. No entity may enter the graph without an explicit confirmation.

**Validates: Requirements 9.7**

### Property 8: Offer Diagnostic Classification Completeness

*For any* job offer text and Knowledge_Graph state, every requirement keyword extracted from the offer must be classified into exactly one of the three statuses: "proven", "to-confirm", or "missing". No keyword may be unclassified or assigned multiple statuses.

**Validates: Requirements 12.3**

### Property 9: Date Range Ordering Invariant

*For any* manual entry of type "Experience" where both start and end dates are provided, if the entry is persisted then `start_date <= end_date` must hold. The system must reject entries where `end_date < start_date` and must accept same-day entries (`start_date == end_date`).

**Validates: Requirements 6.4**

### Property 10: User Data Isolation

*For any* pair of distinct Users (A, B) and any GraphQL query issued by User A, the response must contain zero Nodes, Edges, Proofs, or CVVersions with an `ownerId` equal to User B's Cognito sub. This invariant must hold for all query types.

**Validates: Requirements 16.1, 16.3**

### Property 11: CV Template Switch Content Preservation

*For any* valid CVDocument state and any pair of template IDs (T1, T2), switching from T1 to T2 must produce a CVDocument with identical CVSections, CVEntries, field values, section order, and hidden/visible flags. Only the `template` field may change.

**Validates: Requirements 13.4**

### Property 12: Section Reorder Permutation Invariant

*For any* valid CVDocument state and any reorder operation (section swap or entry swap within a section), the multiset of CVSection or CVEntry objects before the operation must equal the multiset after the operation. No section or entry may be created, duplicated, or dropped during a reorder.

**Validates: Requirements 13.5**

---

## Testing Strategy

### Dual Testing Approach

Both unit/example tests and property-based tests are required. They serve different purposes: unit tests verify concrete scenarios and integration points; property tests verify that universal invariants hold across a large generated input space.

### Property-Based Testing

**Library**: [fast-check](https://github.com/dubzzz/fast-check) (TypeScript, well-maintained, Vitest integration via `fc.test`).

**Configuration**: Each property test runs minimum 100 iterations (`numRuns: 100`). Tests are tagged with a comment referencing the design property:

```typescript
// Feature: sira, Property 1: Entity Extraction Idempotence
fc.test("extract is idempotent", fc.string(), (text) => {
  expect(extract(text)).toStrictEqual(extract(text));
});
```

**Arbitrary generators**:
- `fc.string()` for arbitrary proof text
- `fc.record({ ... })` for CVDocument, CVEntry, CVSection, Node, Edge structures
- `fc.array(fc.oneof(...))` for operation sequences (add-node, add-edge, delete-node)
- `fc.constantFrom("minimal", "modern", "compact")` for template IDs

**Properties to implement as PBT** (mapping to design properties above):
- Property 1 (idempotence) — `extractionEngine.ts`, pure function test
- Property 2 (confidence bounds) — `extractionEngine.ts`, invariant test
- Property 3 (deduplication) — `extractionEngine.ts`, invariant test
- Property 4 (round-trip) — `cvSerializer.ts` + in-process PDF text extraction via `pdf-parse`
- Property 5 (escaping safety) — `cvSerializer.ts`, safety test with Markdown parser
- Property 6 (edge integrity) — in-memory graph model, model-based test
- Property 7 (VQ non-bypass) — event log model, model-based test
- Property 8 (diagnostic completeness) — `offerDiagnostic.ts`, partition test
- Property 9 (date ordering) — `dateValidation.ts`, invariant with boundary cases
- Property 10 (data isolation) — mocked AppSync resolver with fake Cognito context
- Property 11 (template switch) — `cvStore.ts`, state transition test
- Property 12 (reorder permutation) — `cvStore.ts`, state transition test

### Unit / Example Tests

Vitest + React Testing Library for component tests. Focus areas:
- Auth form validation messages (exact string matching against requirement specs)
- Proof upload file type and size rejection paths
- Validation queue confirm / reject / edit flows
- CV editor toolbar actions (typography, color picker hex validation)
- Error boundary rendering
- Accessibility (axe-core integration via `jest-axe` equivalent for Vitest)

### Integration Tests

Vitest with `aws-sdk-mock` or Amplify sandbox (local DynamoDB via `dynamodb-local`):
- AppSync resolver owner-filter behavior
- DynamoDB transaction atomicity for `confirmEntity`
- OCR quota tracking (read + increment `ocrPagesUsed`)
- GitHub OAuth token exchange and KMS round-trip (mocked KMS)

### Test File Locations

```
src/
  lib/
    __tests__/
      extractionEngine.property.test.ts   ← PBT Properties 1–3
      cvSerializer.property.test.ts       ← PBT Properties 4–5
      offerDiagnostic.property.test.ts    ← PBT Property 8
      dateValidation.property.test.ts     ← PBT Property 9
  stores/
    __tests__/
      cvStore.property.test.ts            ← PBT Properties 11–12
  models/
    __tests__/
      graph.property.test.ts              ← PBT Properties 6–7
  resolvers/
    __tests__/
      dataIsolation.property.test.ts      ← PBT Property 10
```

---

## Free Tier Budget

All estimates assume the hackathon validation period (up to 100 concurrent users, light workloads). The free tier limits referenced are perpetual free tier unless noted.

| Service | Free Tier Limit | Estimated Usage | Headroom |
|---------|----------------|-----------------|----------|
| Amplify Hosting | 5 GB storage, 15 GB bandwidth/mo | ~50 MB SPA bundle, ~1 GB/mo bandwidth for 100 users | 93% headroom |
| AppSync | 250K query/mutation minutes/mo, 250K real-time updates/mo | ~50K queries/mo (100 users × 500 ops/day × 30 days) | 80% headroom |
| DynamoDB | 25 RCU + 25 WCU (provisioned) or 200M requests/mo (PAY_PER_REQUEST) | ~500K requests/mo | 99.75% headroom |
| Lambda | 1M requests/mo, 400,000 GB-seconds/mo | ~100K invocations/mo (100 users × 10 extraction ops/day × 30 days) | 90% headroom |
| S3 | 5 GB storage, 20K GET requests, 2K PUT requests/mo | ~1 GB storage, ~10K GET, ~2K PUT | Within limits |
| Textract | 100 pages/mo per user (tracked by app) | 100 users × 100 pages = 10,000 pages/mo → app enforces per-user limit | App-enforced |
| Cognito | 50,000 MAU | ~100 users | 99.8% headroom |
| KMS | 20,000 free API calls/mo | ~1K calls/mo (token encrypt/decrypt) | 95% headroom |
| SES | 3,000 messages/mo (sandbox → production request needed) | ~200 emails/mo (signups + resets) | Well within limit |
| CloudWatch Logs | 5 GB ingestion/mo | ~100 MB/mo (auth events) | 98% headroom |

**Risk**: Textract is charged per page beyond the first 100 pages/month of the free tier (not per-user; the per-user limit is enforced by the application logic, not by AWS). The app tracks `ocrPagesUsed` per user in DynamoDB and blocks further OCR when it reaches 100, keeping the account within 100 × 100 = 10,000 pages total — still within the account-level free tier of 1,000 pages/month. The per-user cap of 100 pages is intentionally conservative to prevent a single user from consuming the full account quota.

**Note on Textract free tier**: The AWS Textract free tier provides 1,000 pages/month for the first 3 months after first API call, then charges apply. For the hackathon MVP, the app must be used within that 3-month window or costs will be incurred. The Settings screen displays remaining quota transparently so users are aware.
