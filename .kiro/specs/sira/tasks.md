# Implementation Plan: Sira

## Overview

Sira is a proof-based career documentation SPA built with React 18 + TypeScript + Vite + Tailwind CSS deployed on AWS Amplify Gen 2 (free tier). The implementation proceeds in 12 phases: project bootstrap → Amplify backend → proof ingestion → extraction & validation → knowledge graph → provider architecture → AI export → job offer diagnostic → CV editor → settings & security → property-based tests → polish & deployment.

Each task targets at most 2 hours of focused coding work. Tasks within the same phase that share no file dependencies can run in parallel.

---

## Tasks

- [x] 1. Bootstrap Amplify Gen 2 project with React + TypeScript + Vite
  - Run `npm create amplify@latest` to scaffold the project inside the workspace root
  - Choose React + TypeScript + Vite as the frontend template
  - Verify that `amplify/` directory, `vite.config.ts`, `tsconfig.json`, and `package.json` are generated
  - Install peer dependencies: `@aws-amplify/ui-react`, `aws-amplify`
  - Add `amplify_outputs.json` to `.gitignore`
  - _Requirements: 19.1, 19.2_

- [x] 2. Configure Tailwind CSS with design-system tokens
  - Install Tailwind CSS v3 and its Vite plugin (`tailwindcss`, `postcss`, `autoprefixer`)
  - Create `tailwind.config.ts` extending the default theme with:
    - Colors: `primary: '#0071E3'`, `bg-page: '#F5F5F7'`, `surface: '#FFFFFF'`, `surface-secondary: '#F2F2F7'`
    - Border radii: `sm: '10px'`, `md: '12px'`, `lg: '16px'`
    - Box shadow: `card: '0 1px 3px rgba(0,0,0,0.08)'`
    - Font families: `sans: ['Inter', 'sans-serif']`, `mono: ['Source Code Pro', 'monospace']`
  - Add Google Fonts import for Inter and Source Code Pro to `index.html`
  - Add `@import url('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined')` to `index.css`
  - Verify Tailwind JIT purges `src/**/*.{ts,tsx}`
  - _Requirements: 18.2_

- [x] 3. Build AppShell three-column layout
  - Create `src/components/layout/AppShell.tsx` with a three-column CSS grid: `240px | 1fr | 300px`
  - Create `src/components/layout/Sidebar.tsx` (fixed 240px left column, `bg-white`, `border-r`)
  - Create `src/components/layout/MainWorkspace.tsx` (flex-1 scrollable center column)
  - Create `src/components/layout/RightPanel.tsx` (fixed 300px right column, hidden when empty)
  - Add `ValidationQueueBadge` placeholder in sidebar (badge count, links to `/queue`)
  - Add `NavItem` component with active state highlight using `#0071E3` left border
  - Wire navigation items: Dashboard, Capture, Queue, Graph, Diagnostic, CV, Settings, Admin
  - _Requirements: 18.3_

- [x] 4. Configure Amplify Auth (Cognito user pool)
  - Edit `amplify/auth/resource.ts` to define user pool with:
    - `loginWith: { email: true }`
    - Password policy: min 8, max 128, requireUppercase, requireLowercase, requireDigits
    - Account lockout: `preventUserExistenceErrors: true`
    - SES-verified sender for verification emails
  - Set `userAttributes: { email: { required: true } }`
  - Set `multifactor: { mode: 'OPTIONAL', totp: false, sms: false }`
  - Export `auth` from `amplify/backend.ts`
  - _Requirements: 1.1, 1.2, 1.5, 1.10, 1.15_

- [x] 5. Implement auth screens and routing
  - Install `react-router-dom` v6 and configure `createBrowserRouter` in `src/main.tsx`
  - Create `src/components/auth/AuthGuard.tsx` — checks Cognito session via `fetchAuthSession`, redirects to `/sign-in` if unauthenticated
  - Implement `src/pages/auth/SignIn.tsx` — email + password form, React Hook Form + Zod, error messages per Requirements 1.6, 1.8, 1.9, 1.10, 1.11
  - Implement `src/pages/auth/SignUp.tsx` — email + password form, error messages per Requirements 1.3, 1.4, 1.5
  - Implement `src/pages/auth/VerifyEmailPending.tsx` — static screen with resend link (Requirements 1.6, 1.7)
  - Implement `src/pages/auth/PasswordResetRequest.tsx` — email field, ambiguous confirmation message (Requirement 1.14)
  - Implement `src/pages/auth/PasswordResetForm.tsx` — new password + confirm, error message per Requirement 1.13
  - Apply ARIA `aria-describedby` to all form error messages (Requirement 18.6)
  - Apply `focus:ring-2 focus:ring-[#0071E3]` to all interactive elements (Requirement 18.5)
  - _Requirements: 1.1–1.15, 18.5, 18.6_

- [x] 6. Define AppSync GraphQL schema
  - Create `amplify/data/resource.ts` with all types from design.md: `Node`, `Edge`, `Proof`, `ValidationQueueItem`, `CVDocument`, `CVSection`, `CVEntry`, `CVVersion`, `ProviderConfig`, `UserProviderToken`, `OfferDiagnosticResult`
  - Add `@auth(rules: [{ allow: owner, ownerField: "ownerId" }])` to every model
  - Define mutations: `createProof`, `confirmEntity`, `rejectEntity`, `createEdge`, `deleteNode`, `connectGitHub`, `exportCV`, `runDiagnostic`, `saveVersion`, `deleteVersion`
  - Define queries: `getNode`, `getRelatedNodes`, `listProofs`, `listValidationQueue`, `getCVDocument`, `listCVVersions`, `listProviders`
  - Define subscriptions: `onValidationQueueUpdate(userId)`, `onNodeAdded(userId)`
  - Export `data` from `amplify/backend.ts`
  - _Requirements: 10.1–10.6, 16.1, 16.3_

- [-] 7. Configure DynamoDB single-table and GSIs
  - Add custom CDK overrides in `amplify/backend.ts` to:
    - Set table name to `SiraMain` and billing mode to `PAY_PER_REQUEST`
    - Add GSI-1: `GSI1PK` (hash) + `GSI1SK` (range), projection `ALL`
  - Write a DynamoDB access-pattern comment block documenting all 12 access patterns from design.md
  - _Requirements: 10.1, 17.4_

- [-] 8. Configure S3 bucket and presigned URL helper
  - Edit `amplify/storage/resource.ts` to define bucket `sira-uploads` with:
    - `BlockPublicAccess: true` for all four settings
    - Allowed paths: `proofs/{entity_id}/*`, `exports/{entity_id}/*`, `pdfs/{entity_id}/*`
    - Auth access: `['read', 'write', 'delete']` for owners
  - Create `src/lib/s3Presign.ts` — `getPresignedUploadUrl(key, contentType)` using Amplify Storage SDK
  - _Requirements: 3.2, 16.4_

- [x] 9. Set up Zustand stores (cvStore and graphStore)
  - Install `zustand`
  - Create `src/stores/cvStore.ts` implementing the full `CVStore` interface from design.md: `document`, `isDirty`, `activeEntryId`, `updateSection`, `reorderSections`, `reorderEntries`, `setTemplate`, `setTypography`, `setAccentColor`, `toggleATSMode`, `loadVersion`, `updateEntry`
  - Create `src/stores/graphStore.ts` implementing `GraphStore`: `nodes`, `edges`, `selectedNodeId`, `addNode`, `addEdge`, `removeNode`, `setSelected`
  - Persist `cvStore.document` to `localStorage` with debounce (500ms) as an auto-save fallback
  - _Requirements: 13.1, 11.6_

- [ ] 10. Implement Markdown editor (Proof capture — markdown type)
  - Install `@codemirror/lang-markdown`, `@codemirror/view`, `@codemirror/state`, `react-markdown`
  - Create `src/components/capture/MarkdownEditor.tsx`:
    - CodeMirror 6 editor on the left, `react-markdown` live preview on the right
    - Preview updates within 300ms of last keystroke (debounce)
    - Enforce 10,000-character limit with inline message (Requirement 2.5)
    - Ctrl+S / Cmd+S triggers save
  - On save: validate ≥ 10 characters (Requirement 2.4), call `createProof` mutation with `type: "markdown"` and full text body
  - Display success toast "Proof saved" and clear editor
  - _Requirements: 2.1–2.8_

- [ ] 11. Implement photo/document upload (Proof capture — photo type)
  - Install `react-dropzone`
  - Create `src/components/capture/PhotoUpload.tsx`:
    - Accept JPEG, PNG, PDF; reject others with message from Requirement 3.7
    - Reject files > 10 MB before S3 upload with message from Requirement 3.6
    - Show upload progress bar; on completion call `createProof` mutation with `type: "photo"` and `s3Key`
  - _Requirements: 3.1–3.3, 3.6–3.7_

- [ ] 12. Implement quick manual entry form
  - Create `src/components/capture/ManualEntryForm.tsx` with React Hook Form + Zod:
    - Fields: `type` (select: Experience | Training | Skill), `title` (required), `description` (optional), `startDate` (required, YYYY-MM-DD), `endDate` (optional, YYYY-MM-DD)
    - Zod refinement: if `type == Experience` and both dates provided, assert `endDate >= startDate` (Requirement 6.4)
    - Validate `startDate` is a valid calendar date (Requirement 6.6)
    - Show field-level errors with `aria-describedby` links
  - On submit call `createProof` mutation with `type: "manual"` and form payload
  - _Requirements: 6.1–6.6_

- [ ] 13. Implement OCR processor Lambda
  - Create `amplify/functions/ocr-processor/handler.ts`:
    - Triggered by S3 `ObjectCreated` event under `proofs/`
    - Read `ocrPagesUsed` from DynamoDB for the owner; if ≥ 100, update Proof status to `"ocr-failed"` with quota message and exit (Requirement 3.9–3.10)
    - Call `Textract.startDocumentTextDetection` → poll `getDocumentTextDetection` until `JobStatus == SUCCEEDED` or timeout
    - If no text detected, set Proof status `"ocr-empty"` (Requirement 3.4)
    - If Textract error, set Proof status `"ocr-failed"` (Requirement 3.5)
    - On success: concatenate lines, update PROOF record with `extractedText`, increment `ocrPagesUsed`, invoke `extraction-engine` Lambda
  - _Requirements: 3.3–3.5, 3.9–3.10, 17.5_

- [ ] 14. Implement Extraction Engine (Lambda + browser mirror)
  - Create `src/lib/extractionEngine.ts` implementing the 9-step algorithm from design.md exactly:
    1. NFC normalize + CRLF → LF
    2. Tokenize on `/[\s,;:()\[\]{}<>"'\`\/\\]+/`
    3. Technology extraction against `keywords/technology.json` (confidence 0.95)
    4. Skill extraction against `keywords/skill.json` (confidence 0.90)
    5. Date range extraction via regex (confidence 0.80)
    6. Amount extraction via regex (confidence 0.80)
    7. Client heuristic (title-case sequences, confidence 0.60)
    8. Deduplication (group by `type + lowercase(value)`, keep highest confidence)
    9. Annotate each entity with `nanoid()`, `sourceProofId`, `sourceExcerpt` (±50/+150 chars)
  - Create `keywords/technology.json` (400+ entries) and `keywords/skill.json` (200+ entries) in a shared location
  - Create `amplify/functions/extraction-engine/handler.ts` that imports `extractionEngine.ts`, accepts `ExtractionEngineEvent`, batch-writes VQ items to DynamoDB, and returns `{ itemsCreated, proofId }`
  - Publish AppSync subscription event after batch write so the browser receives new VQ items in real time
  - _Requirements: 8.1–8.6_

- [ ] 15. Implement Validation Queue UI
  - Create `src/components/queue/EntityCard.tsx`:
    - Display entity type badge, extracted value, confidence bar, `sourceExcerpt` (up to 200 chars)
    - Inline edit field (shown on pencil-click); on edit, store `originalValue` alongside edited value
    - Confirm button → `confirmEntity` mutation; Reject button → `rejectEntity` mutation
    - Both buttons render within 2 seconds of action (Requirement 9.2)
  - Create `src/components/queue/BatchReviewToolbar.tsx` — "Confirm all" / "Reject all" buttons visible when queue is non-empty (Requirement 9.6)
  - Create `src/pages/ValidationQueue.tsx` — lists all `EntityCard`s, subscribe to `onValidationQueueUpdate` via Amplify API real-time
  - _Requirements: 9.1–9.7_

- [ ] 16. Implement confirmEntity AppSync resolver (transaction)
  - Write JS pipeline resolver for `confirmEntity` mutation in `amplify/data/resource.ts`:
    - Stage 1: authorize (`context.identity.sub == item.ownerId`)
    - Stage 2: `TransactWriteItems`: (1) delete VQ item, (2) put NODE record, (3) conditionally put EDGE record if edge data supplied
    - Return error if transaction fails (VQ item remains)
  - Implement `createEdge` resolver with `ConditionExpression: attribute_exists(PK)` on both nodes; return GraphQL error on violation (Requirement 10.5)
  - After successful `confirmEntity`, fire `onNodeAdded` subscription
  - _Requirements: 9.2, 10.4–10.5_

- [ ] 17. Implement D3 Graph Visualizer
  - Install `d3` and `@types/d3`
  - Create `src/components/graph/GraphVisualizer.tsx`:
    - `useRef` canvas; mount D3 force simulation (`forceLink`, `forceManyBody`, `forceCenter`) in `useEffect`
    - Node colors from Requirement 11.2 (Skill `#0071E3`, Project `#34C759`, Experience `#FF9500`, Training `#AF52DE`, Client `#5AC8FA`, Technology `#8E8E93`, Proof `#FFFFFF` with border)
    - Pan via pointer drag, zoom via mouse wheel, range 25–400% (Requirement 11.4)
    - On click → dispatch `graphStore.setSelected(nodeId)`, show detail panel within 300ms (Requirement 11.3)
    - On double-click → navigate to node detail route
    - Subscribe to `onNodeAdded`; on event call `graphStore.addNode()` → D3 simulation restarts (Requirement 11.6)
    - Center initial viewport on Person node at 100% when > 200 nodes (Requirement 11.5)
  - Wrap in `ErrorBoundary` (design.md error handling)
  - _Requirements: 11.1–11.6_

- [ ] 18. Implement Graph list-view fallback
  - Create `src/components/graph/GraphListView.tsx`:
    - Renders all Nodes and Edges as an accessible `<table>` with `<thead>`, `<th scope="col">`, `<td>`
    - Columns: ID, Type, Label, Edge count
    - Add "List view" toggle button above `GraphVisualizer`; toggling swaps between canvas and table
  - _Requirements: 18.7_

- [ ] 19. Implement Node detail panel
  - Create `src/components/graph/NodeDetailPanel.tsx` shown in `RightPanel` when `graphStore.selectedNodeId` is set:
    - Display label, type badge, `createdAt`, `confirmedAt`
    - List all first-degree edges grouped by edge label
    - Show linked Proof count with link to proof list
  - _Requirements: 11.3_

- [ ] 20. Implement Provider interface and ProviderRegistry
  - Create `src/lib/providers/ProviderInterface.ts` exporting the `Provider` interface from design.md (`authenticate`, `fetchData`, `parse`)
  - Create `amplify/functions/github-provider/providers/ProviderRegistry.ts` implementing singleton `ProviderRegistry` with `register`, `getActive`, `getForUser`
  - Implement auto-discovery: the registry `import`s all `*.provider.ts` files in the `providers/` directory at module load time (Node.js `fs.readdirSync` at cold start)
  - _Requirements: 7.1–7.2, 7.8_

- [ ] 21. Implement GitHub OAuth flow (Lambda + frontend)
  - Create `amplify/functions/github-provider/handler.ts`:
    - Accept `GitHubProviderEvent` (`code`, `ownerId`, `csrfState`)
    - Exchange code for access token via `POST https://github.com/login/oauth/access_token`
    - Encrypt token with KMS (`KMS.encrypt`), store in DynamoDB as `UserProviderToken`
    - Fetch `/user`, `/user/repos` (paginated), `/user/events` (3-year window)
    - Check `X-RateLimit-Remaining`; if 0, back off until `X-RateLimit-Reset`
    - Normalize fetched data → call extraction engine → batch-write VQ items
    - Publish AppSync subscription event
  - Create `src/pages/GitHubCallback.tsx` — receives `?code=` and `?state=` from GitHub redirect, calls `connectGitHub` mutation, redirects to `/settings`
  - Add GitHub OAuth redirect URI to Amplify environment config
  - _Requirements: 4.1–4.8_

- [ ] 22. Implement Admin panel (provider toggle UI)
  - Create `src/pages/Admin.tsx` — lists all providers from `listProviders` query:
    - Display name, mode badge (api/scraper), state toggle (active/inactive)
    - Toggling calls `updateProviderState` mutation; change takes effect within 5 seconds (Requirement 7.3)
    - Show "This provider is currently unavailable" to non-admin users when inactive (Requirement 7.4)
    - Pre-populate LinkedIn and Credyl slots with `state: "inactive"` and no functionality (Requirement 7.7)
  - Gate route `/admin` with an admin role check (Cognito group `admins`)
  - _Requirements: 7.3–7.7_

- [ ] 23. Implement ZIP upload UI and S3 upload
  - Create `src/components/capture/ZipUpload.tsx`:
    - Accept `.zip` files; reject > 50 MB before S3 upload with message from Requirement 5.6
    - Upload to `exports/{userId}/{timestamp}.zip` via presigned PUT URL
    - Call `createProof` mutation with `type: "zip"` and `s3Key`
    - Display in-app notification "Export processed — X entities found" on completion (Requirement 5.7)
  - _Requirements: 5.1, 5.6–5.7_

- [ ] 24. Implement ZIP parser Lambda
  - Create `amplify/functions/zip-parser/handler.ts`:
    - Triggered by S3 `ObjectCreated` under `exports/`
    - Decompress ZIP using Node.js `yauzl` or `adm-zip`
    - Detect schema: ChatGPT (`conversations.json` at root) vs Claude (`conversations/*.json`)
    - If neither matches, update Proof status with error message from Requirement 5.5
    - Parse each conversation's user + assistant messages, omit empty content
    - Pass concatenated text to extraction engine Lambda via invoke
  - _Requirements: 5.2–5.5_

- [ ] 25. Implement Offer Diagnostic Lambda
  - Create `amplify/functions/offer-diagnostic/handler.ts`:
    - Accept `{ offerText, ownerId }`
    - Validate 1–5,000 character length (Requirement 12.1)
    - Run same extraction engine on `offerText` to get requirement keywords
    - For each keyword:
      - Query DynamoDB `GSI1PK=USER#<sub>#NODES` to find matching Node
      - If node found and has at least one linked Proof → `"proven"`
      - If node found but no Proof linked → `"to-confirm"`
      - If no node found → `"missing"`
    - Write `OfferDiagnosticResult` to DynamoDB and return to AppSync
    - Complete within 10 seconds for ≤ 5,000 chars against ≤ 10,000 nodes (Requirement 12.5)
  - _Requirements: 12.1–12.5_

- [ ] 26. Implement Offer Diagnostic UI
  - Create `src/components/diagnostic/OfferInput.tsx`:
    - Paste textarea with 5,000-character limit and character counter
    - Validate empty graph state (Requirement 12.7) — show guard message
    - Validate length bounds with message from Requirement 12.6
    - Submit button calls `runDiagnostic` mutation; show spinner while pending
  - Create `src/components/diagnostic/DiagnosticReport.tsx`:
    - List keywords grouped by status: "proven" (green badge), "to-confirm" (amber), "missing" (red)
    - For "proven" keywords show supporting Proof titles
    - "Create Targeted CV" button emits `onCreateTargetedCV(diagnosticId)` (links to Requirement 13.17)
  - _Requirements: 12.3–12.7_

- [ ] 27. Implement CVDocument data model and cvStore actions
  - Ensure `src/stores/cvStore.ts` has the full set of actions needed by the editor:
    - `addSection(type: SectionType)` — inserts at bottom, opens immediately (Requirement 13.9)
    - `removeSection(sectionId)`, `toggleSectionVisibility(sectionId)` (Requirement 13.10)
    - `addEntry(sectionId, entry)`, `removeEntry(sectionId, entryId)`, `updateEntry(sectionId, entryId, patch)`
    - `reorderSections(from, to)`, `reorderEntries(sectionId, from, to)` using `arrayMove`
    - `populateFromGraph(sectionId, nodes[])` — creates CV_Entries from Node data (Requirement 13.12)
    - `linkProof(entryId, proofId)`, `unlinkProof(entryId, proofId)`
    - `loadDiagnosticResult(diagnosticId)` — sets targeted CV mode (Requirement 13.17)
  - Persist document to AppSync on every change (debounced 2s) via `updateCVDocument` mutation
  - _Requirements: 13.4–13.5, 13.9–13.17_

- [ ] 28. Build SectionTree component
  - Create `src/components/cv/SectionTree.tsx`:
    - Renders list of `SectionItem` components, each containing list of `EntryItem` components
    - `SectionItem`: section heading (editable inline), visibility toggle eye icon, delete button, drag handle
    - `EntryItem`: entry title + subtitle (truncated), drag handle, delete button
    - "Add Section" button at bottom (Requirement 13.9)
    - "Populate from graph" button on each section (Requirement 13.12)
    - Keyboard: Alt+Arrow Up / Alt+Arrow Down on focused item dispatches reorder actions (Requirement 18.8)
  - _Requirements: 13.5, 13.8–13.12, 18.8_

- [ ] 29. Build CVPreview with react-pdf/renderer
  - Install `@react-pdf/renderer`
  - Create `src/components/cv/CVPreview.tsx`:
    - Renders `<PDFViewer>` at A4 width (595pt) inside a `ResizeObserver`-aware container
    - Apply `transform: scale(containerWidth / 595)` with `transform-origin: top left` (design.md)
    - Accept `onClickEntry` callback; each text element in the PDF fires it with `entryId` + `fieldName`
    - Re-render within 300ms of store change (Requirement 13.1)
  - Register Inter, Lato, Merriweather TTF via `Font.register` for client-side embedding (design.md PDF generation)
  - _Requirements: 13.1–13.2, 15.1–15.3_

- [ ] 30. Implement Minimal CV template
  - Create `src/components/cv/templates/MinimalTemplate.tsx` satisfying `CVTemplateProps` interface from design.md:
    - Single-column layout
    - Plain typography, no icons
    - Render all visible sections in order; skip hidden sections
    - Escape Markdown-sensitive chars (`*`, `_`, `[`, `]`, `#`, `` ` ``) in all user-supplied field values before inserting into rendered output (Requirement 15.4)
  - _Requirements: 13.3, 15.1–15.4_

- [ ] 31. Implement Modern CV template
  - Create `src/components/cv/templates/ModernTemplate.tsx`:
    - Two-column layout (personal + summary left, sections right)
    - Section icons from Material Symbols Outlined
    - Apply accent color from `cvStore.document.accentColor`
    - Apply selected Typography settings
    - Escape Markdown-sensitive chars in all user-supplied values (Requirement 15.4)
  - _Requirements: 13.3, 15.4_

- [ ] 32. Implement Compact CV template
  - Create `src/components/cv/templates/CompactTemplate.tsx`:
    - Dense single-column layout optimized for one-page CVs
    - Reduced padding/margins vs Minimal
    - Escape Markdown-sensitive chars in all user-supplied values (Requirement 15.4)
  - _Requirements: 13.3, 15.4_

- [ ] 33. Implement inline click-to-edit in CVPreview
  - In `CVPreview.tsx`, intercept clicks on text elements and fire `onClickEntry(entryId, fieldName)`
  - In `CVEditor.tsx`, receive the event and set `activeEntryId` + `activeField` in local state
  - Scroll `SectionTree` to the matching `EntryEditor` and open it
  - `EntryEditor` uses uncontrolled `<textarea>` / `<input>` with `defaultValue` from store; on blur or Ctrl+S commit via `updateEntry` action
  - Preview re-renders within 300ms budget (Requirement 13.1–13.2)
  - _Requirements: 13.2, 13.11_

- [ ] 34. Implement @dnd-kit drag-and-drop for sections and entries
  - Install `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities`
  - Wrap `SectionTree` in `<DndContext>` and `<SortableContext>`
  - Each `SectionItem` and `EntryItem` uses `useSortable`
  - On `DragEndEvent` for sections: dispatch `reorderSections(from, to)` to cvStore
  - On `DragEndEvent` for entries: dispatch `reorderEntries(sectionId, from, to)` to cvStore
  - Preview update within 200ms (Requirement 13.5)
  - _Requirements: 13.5, 18.8_

- [ ] 35. Implement CVToolbar (typography, color, ATS toggle, export)
  - Create `src/components/cv/CVToolbar.tsx`:
    - **TemplateSelector**: 3-button group (Minimal / Modern / Compact); on click dispatch `setTemplate(id)`, apply within 500ms (Requirement 13.4)
    - **Typography controls**: `<select>` for font family (Inter, Lato, Merriweather), range slider 10–14pt, `<select>` for line spacing compact/normal/relaxed (Requirement 13.6)
    - **ColorPicker**: 6 preset swatches + hex `<input>` validated against `/#[0-9A-Fa-f]{6}/`; on invalid input display message from Requirement 13.7 and retain previous valid color
    - **ATSModeToggle**: checkbox toggle; when active show banner text from Requirement 13.15
    - **ExportPDFButton**: triggers export flow (task 36)
  - _Requirements: 13.4, 13.6, 13.7, 13.15_

- [ ] 36. Implement CV PDF export (client-side + ATS Lambda fallback)
  - **Client-side path** (non-ATS mode):
    - In `CVToolbar`, on "Export PDF" click: call `pdf(document)` from `@react-pdf/renderer` → `Blob`
    - `URL.createObjectURL(blob)` → programmatic `<a download>` click
    - Filename: `${lastName}_CV_${isoDate}.pdf` (Requirement 13.16)
  - **Lambda path** (ATS mode):
    - Create `amplify/functions/cv-generator/handler.ts`:
      - Accept `CVGeneratorEvent` (`document`, `ownerId`, `exportDate`, `lastName`)
      - Render ATS-safe HTML via Handlebars template (single column, Inter only, no colors, no SVG icons)
      - Render to PDF via Puppeteer (`format: 'A4'`, `printBackground: false`)
      - Write PDF to `pdfs/<ownerId>/<timestamp>.pdf`
      - Return 15-min presigned GET URL
    - In browser: call `exportCV` mutation; on response open presigned URL with `Content-Disposition: attachment`
    - Both paths complete within 15 seconds (Requirement 17.3)
  - _Requirements: 13.16, 15.1–15.5, 17.3_

- [ ] 37. Implement "Populate from graph" and Proof badge/strength
  - **Populate from graph** (`SectionTree` button per section):
    - Query `listNodes(type)` matching section type
    - Show selectable list modal; on confirm call `cvStore.populateFromGraph`
    - Create CV_Entries pre-filled: `title = node.label`, `dateRange = node.properties.dateRange`, `description = proofExcerpt` (up to 150 chars) (Requirement 13.12)
  - **ProofBadge** (`src/components/cv/ProofBadge.tsx`):
    - Show count badge on entries with `linkedProofIds.length > 0`
    - On click: open `RightPanel > ProofBadgePanel` listing proof titles and types (Requirement 13.13)
  - **ProofStrength** (`src/components/cv/ProofStrength.tsx`):
    - Green: entry backed by ≥ 1 Proof
    - Amber: populated from graph but node has fewer proofs than linked edges
    - Red: no proof linked (Requirement 13.14)
  - _Requirements: 13.12–13.14_

- [ ] 38. Implement "Targeted CV" mode
  - In `CVEditor.tsx`, show "Targeted CV" button when `listDiagnosticResults` returns ≥ 1 result (Requirement 13.17)
  - On click: show modal to select a diagnostic result
  - On selection: call `cvStore.loadDiagnosticResult(diagnosticId)`:
    - Auto-select Knowledge_Graph Nodes classified as "proven" or "to-confirm"
    - Create CV_Entries ordered proven → to-confirm
    - Preserve any manually added entries (do not replace them)
  - _Requirements: 13.17_

- [ ] 39. Implement CV Version management
  - Create `src/components/cv/CVVersionDrawer.tsx` (shown in `RightPanel`):
    - List all saved CV_Versions with name, `createdAt` (formatted "DD MMM YYYY"), optional notes (Requirement 14.2)
    - "Save version" button: prompt for name (max 60 chars) + optional notes → `saveVersion` mutation (Requirement 14.1)
    - "Restore" button: if `isDirty`, show confirmation prompt text from Requirement 14.3
    - "Duplicate" button: creates copy with name `"[original] — copy"` at top of list (Requirement 14.4)
    - "Delete" button: show confirmation prompt from Requirement 14.5; on confirm call `deleteVersion` mutation
  - Enforce 20-version limit: show message from Requirement 14.6 when limit reached
  - _Requirements: 14.1–14.6_

- [ ] 40. Implement Settings screen
  - Create `src/pages/Settings.tsx`:
    - **GitHub section**: show connected / disconnected status; "Connect GitHub" button (initiates OAuth flow); "Disconnect" button calls `disconnectGitHub` mutation (Requirement 4.6)
    - **Provider slots**: show LinkedIn and Credyl as "Coming soon" (Requirement 7.7)
    - **Textract quota**: show `ocrPagesUsed` / 100 for current month with reset date (Requirement 3.9)
    - **Account deletion**: "Delete account" button → confirmation modal; on confirm call `deleteAccount` mutation (Requirement 16.6)
  - _Requirements: 3.9, 4.6, 7.7, 16.6_

- [ ] 41. Implement KMS token encryption in Lambda
  - In `amplify/functions/github-provider/handler.ts`, add:
    - `KMS.encrypt({ KeyId: process.env.CMK_ARN, Plaintext: Buffer.from(token) })` → `CiphertextBlob`
    - Base64-encode `CiphertextBlob` → store as `encryptedToken`
    - On fetch: `KMS.decrypt({ CiphertextBlob: Buffer.from(encryptedToken, 'base64') })` → plaintext token in memory only
  - Add IAM policy granting Lambda execution role `kms:Encrypt` and `kms:Decrypt` on the CMK ARN only
  - Set `CMK_ARN` as a Lambda environment variable via `amplify/backend.ts`
  - _Requirements: 4.3, 16.2_

- [ ] 42. Implement CloudWatch auth event logging
  - Create Cognito post-authentication Lambda trigger `amplify/functions/auth-logger/handler.ts`:
    - Emit structured JSON: `{ eventType, userId: event.userName, timestamp, success }`
    - Never log email, password, session tokens, or OAuth tokens
    - Return event unmodified to allow Cognito to proceed
  - Set CloudWatch log group retention to 90 days via CDK override in `amplify/backend.ts`
  - _Requirements: 16.5_

- [ ] 43. Implement account deletion (cascade)
  - Create `amplify/functions/account-deletion/handler.ts`:
    - Query all DynamoDB items where `PK = USER#<sub>` or `ownerId = <sub>`
    - Batch delete all DynamoDB records
    - List and delete all S3 objects under `proofs/<sub>/`, `exports/<sub>/`, `pdfs/<sub>/`
    - Delete Cognito user via Admin API
    - Complete within 30 seconds (Requirement 16.6)
  - Wire to `deleteAccount` AppSync mutation resolver (Lambda invoke)
  - _Requirements: 16.6_

- [ ] 44. Checkpoint — verify core backend and auth
  - Ensure all tests pass, ask the user if questions arise.
  - Confirm Amplify sandbox deploys without errors
  - Manually smoke-test: sign up, verify email, sign in, sign out, reset password

- [ ] 45. Set up fast-check and Vitest for property-based tests
  - Install `vitest`, `@vitest/coverage-v8`, `fast-check`
  - Configure `vitest.config.ts` with `environment: 'node'` and `coverage.include: ['src/lib/**', 'src/stores/**']`
  - Create `src/lib/__tests__/`, `src/stores/__tests__/`, `src/models/__tests__/`, `src/resolvers/__tests__/` directories
  - Add `test` script to `package.json`: `vitest --run`
  - _Requirements: Testing Strategy (design.md)_

- [ ] 46. Write PBT-1: Entity Extraction Idempotence
  - [ ] 46.1 Implement property test for extraction idempotence
    - File: `src/lib/__tests__/extractionEngine.property.test.ts`
    - Use `fc.string()` as the arbitrary; run with `numRuns: 100`
    - Assert `extract(text)` deep-equals `extract(text)` (independent calls, no shared state)
    - **Property 1: Entity Extraction Idempotence**
    - **Validates: Requirements 8.1, 8.3**
  - _Requirements: 8.1, 8.3_

- [ ] 47. Write PBT-2: Confidence Score Bounds
  - [ ] 47.1 Implement property test for confidence score invariant
    - File: `src/lib/__tests__/extractionEngine.property.test.ts`
    - Use `fc.string()`; for every entity in `extract(text)`, assert `0.0 <= entity.confidence <= 1.0`
    - **Property 2: Confidence Score Invariant**
    - **Validates: Requirements 8.4**
  - _Requirements: 8.4_

- [ ] 48. Write PBT-3: Technology Deduplication Normalization
  - [ ] 48.1 Implement property test for dedup normalization invariant
    - File: `src/lib/__tests__/extractionEngine.property.test.ts`
    - Use `fc.string()`; extract tech entities; assert `count(distinct(lowercase(value))) == count(tech entities)`
    - **Property 3: Technology Deduplication Normalization**
    - **Validates: Requirements 8.5**
  - _Requirements: 8.5_

- [ ] 49. Write PBT-4: CV Serialization Round-Trip
  - [ ] 49.1 Implement property test for CV round-trip completeness
    - File: `src/lib/__tests__/cvSerializer.property.test.ts`
    - Install `pdf-parse` for in-process PDF text extraction
    - Generate arbitrary `CVDocument` with `fc.record` with ≥ 1 visible section
    - Render via `@react-pdf/renderer` in-process, extract text via `pdf-parse`
    - Assert every visible section heading and every entry title appears in extracted text
    - **Property 4: CV Serialization Round-Trip**
    - **Validates: Requirements 15.1, 15.2, 15.3, 13.16**
  - _Requirements: 15.1–15.3, 13.16_

- [ ] 50. Write PBT-5: Markdown Character Escaping Safety
  - [ ] 50.1 Implement property test for Markdown escaping safety
    - File: `src/lib/__tests__/cvSerializer.property.test.ts`
    - Use `fc.string()` biased toward Markdown-special chars (`*`, `_`, `[`, `]`, `#`, `` ` ``)
    - Escape the string via the CV serializer escape function; parse with `marked` or `remark`
    - Assert the parsed output contains no structural elements (headings, links, code blocks) originating from within the user value substring
    - **Property 5: Markdown Character Escaping Safety**
    - **Validates: Requirements 15.4**
  - _Requirements: 15.4_

- [ ] 51. Write PBT-6: Knowledge Graph Edge Reference Integrity
  - [ ] 51.1 Implement property test for edge integrity invariant
    - File: `src/models/__tests__/graph.property.test.ts`
    - Build an in-memory graph model; generate arbitrary sequences of `addNode`, `addEdge`, `deleteNode` with `fc.array(fc.oneof(...))`
    - After each operation assert: every edge's `sourceNodeId` and `targetNodeId` exist in the node set
    - **Property 6: Knowledge Graph Edge Reference Integrity**
    - **Validates: Requirements 10.4, 10.5**
  - _Requirements: 10.4–10.5_

- [ ] 52. Write PBT-7: Validation Queue Non-Bypass
  - [ ] 52.1 Implement property test for VQ non-bypass invariant
    - File: `src/models/__tests__/graph.property.test.ts`
    - Model: `confirmedIds: Set<string>`, `graphNodes: Set<string>`
    - Generate arbitrary event sequences: `extractEntity(id)`, `confirmEntity(id)`, `rejectEntity(id)`
    - Assert `graphNodes ⊆ confirmedIds` after every event
    - **Property 7: Validation Queue Non-Bypass**
    - **Validates: Requirements 9.7**
  - _Requirements: 9.7_

- [ ] 53. Write PBT-8: Offer Diagnostic Classification Completeness
  - [ ] 53.1 Implement property test for diagnostic partition invariant
    - File: `src/lib/__tests__/offerDiagnostic.property.test.ts`
    - Generate arbitrary offer text and graph state using `fc.record`
    - For every keyword in `extract(offerText)`, assert exactly one of `proven`, `to-confirm`, `missing` is true (mutually exclusive, exhaustive)
    - **Property 8: Offer Diagnostic Classification Completeness**
    - **Validates: Requirements 12.3**
  - _Requirements: 12.3_

- [ ] 54. Write PBT-9: Date Range Ordering Invariant
  - [ ] 54.1 Implement property test for date ordering invariant
    - File: `src/lib/__tests__/dateValidation.property.test.ts`
    - Use `fc.date()` for start and end; assert `validate(start, end)` returns accepted iff `start <= end`
    - Assert same-day entries (`start == end`) are always accepted
    - **Property 9: Date Range Ordering Invariant**
    - **Validates: Requirements 6.4**
  - _Requirements: 6.4_

- [ ] 55. Write PBT-10: User Data Isolation
  - [ ] 55.1 Implement property test for data isolation invariant
    - File: `src/resolvers/__tests__/dataIsolation.property.test.ts`
    - Mock AppSync resolver context with two distinct `identity.sub` values via `fc.record`
    - For each query type (`getNode`, `getRelatedNodes`, `listProofs`, `listCVVersions`), assert no item in User A's response has `ownerId == userB.sub`
    - **Property 10: User Data Isolation**
    - **Validates: Requirements 16.1, 16.3**
  - _Requirements: 16.1, 16.3_

- [ ] 56. Write PBT-11: CV Template Switch Content Preservation
  - [ ] 56.1 Implement property test for template switch invariant
    - File: `src/stores/__tests__/cvStore.property.test.ts`
    - Generate arbitrary `CVDocument` state and two template IDs using `fc.constantFrom('minimal','modern','compact')`
    - Apply `setTemplate(T2)`; assert sections, entries, field values, section order, and visibility flags are identical before and after
    - **Property 11: CV Template Switch Content Preservation**
    - **Validates: Requirements 13.4**
  - _Requirements: 13.4_

- [ ] 57. Write PBT-12: Section Reorder Permutation Invariant
  - [ ] 57.1 Implement property test for reorder permutation invariant
    - File: `src/stores/__tests__/cvStore.property.test.ts`
    - Generate arbitrary `CVDocument` and arbitrary sequence of `reorderSections` / `reorderEntries` operations
    - Assert `multiset(sections_after) == multiset(sections_before)` and same for entries within sections
    - **Property 12: Section Reorder Permutation Invariant**
    - **Validates: Requirements 13.5**
  - _Requirements: 13.5_

- [ ] 58. Write PBT-13: PDF Export Section Completeness
  - [ ] 58.1 Implement property test for PDF export section completeness
    - File: `src/lib/__tests__/cvSerializer.property.test.ts`
    - Generate arbitrary `CVDocument` with ≥ 1 visible section
    - Render PDF in-process, extract text via `pdf-parse`
    - Assert every visible section heading appears in extracted PDF text
    - **Property 13: PDF Export Section Completeness**
    - **Validates: Requirements 13.16**
  - _Requirements: 13.16_

- [ ] 59. Implement empty states for all screens
  - Add empty-state components for each page when there is no data:
    - Dashboard: "No proofs yet — start by capturing your first note"
    - ValidationQueue: "All caught up — no entities to review"
    - GraphView: "Your knowledge graph is empty — validate some entities to build it"
    - CVEditor: "Start building your CV — add a section or populate from your graph"
    - CVVersionDrawer: "No saved versions yet"
    - DiagnosticReport: (covered by Requirement 12.7 guard)
  - _Requirements: 12.7_

- [ ] 60. Implement loading states and skeleton screens
  - Create `src/components/ui/Skeleton.tsx` — animated gray placeholder blocks
  - Apply skeletons to: ProofGrid, ValidationQueue list, GraphView (spinner overlay), CVVersionDrawer list
  - Show skeleton during AppSync query pending states using `loading` flag from Amplify API
  - _Requirements: 17.1_

- [ ] 61. Implement React Error Boundaries
  - Create `src/components/ui/ErrorBoundary.tsx` with "Something went wrong" fallback and "Reload page" button
  - Wrap each top-level page component in `ErrorBoundary`
  - Add a second `ErrorBoundary` specifically around `GraphVisualizer` (D3 outside React reconciler)
  - _Requirements: Error Handling (design.md)_

- [ ] 62. Implement WCAG 2.1 AA audit and fixes
  - Install `axe-core` and `@axe-core/react` as devDependencies
  - Run axe in development mode on every page render; fix all violations with `impact: critical` or `impact: serious`
  - Verify: all images have `alt`, all form inputs have `<label>`, all interactive elements have visible focus ring (2px `#0071E3` outline), all error messages use `aria-describedby`
  - Verify color contrast: `#0071E3` on `#F5F5F7` passes AA large text; body text `#1D1D1F` on `#F5F5F7` passes AA
  - _Requirements: 18.1, 18.5, 18.6_

- [ ] 63. Implement responsive layout (mobile sidebar collapse)
  - In `AppShell.tsx`, add a hamburger button visible at `md` breakpoint and below
  - On mobile: sidebar overlays as a drawer (`position: fixed`, `z-50`); `RightPanel` hidden by default
  - Ensure all forms and tables remain usable at 375px viewport width
  - _Requirements: 18.3_

- [ ] 64. Configure Amplify CI/CD pipeline (GitHub → auto-deploy)
  - Push repository to a public GitHub repo (Requirement 19.3)
  - Connect Amplify Hosting to the GitHub repository via the Amplify console
  - Set the build command to `npm run build` and output directory to `dist`
  - Configure environment variables: `VITE_GITHUB_CLIENT_ID`, `CMK_ARN`
  - Enable automatic branch deploys for `main`
  - Verify the app is reachable via HTTPS at the Amplify-generated URL (Requirement 19.1)
  - _Requirements: 19.1–19.3_

- [ ] 65. Final checkpoint — ensure all tests pass, deploy, and validate
  - Run `vitest --run` and confirm all PBT and unit tests pass
  - Deploy to Amplify Hosting; verify HTTPS URL accessible (Requirement 19.1)
  - Confirm free-tier budget: check DynamoDB is PAY_PER_REQUEST, Lambda has no reserved concurrency, Textract quota tracking is active
  - Ensure all tests pass, ask the user if questions arise.

---

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- All tasks are strictly coding tasks; no deployment, UAT, or documentation tasks
- Checkpoints (tasks 44 and 65) are synchronization points — all prior tasks in the phase should pass before continuing
- The extraction engine (`src/lib/extractionEngine.ts`) is shared between Lambda and browser; keep it free of Node.js-only APIs
- The KMS CMK ARN must be provisioned once and stored as an Amplify environment variable before task 41
- The 20-version limit (Requirement 14.6) is enforced client-side in cvStore before the AppSync mutation fires
- PBT tasks (46–58) all depend on the implementation tasks they test; run them after the implementation is stable
- Property tests use `numRuns: 100` by default; increase to 1000 for CI regression detection

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2", "4"] },
    { "id": 2, "tasks": ["3", "5", "6"] },
    { "id": 3, "tasks": ["7", "8", "9"] },
    { "id": 4, "tasks": ["10", "11", "12", "13"] },
    { "id": 5, "tasks": ["14"] },
    { "id": 6, "tasks": ["15", "16", "23"] },
    { "id": 7, "tasks": ["17", "18", "19", "20", "24", "25"] },
    { "id": 8, "tasks": ["21", "26", "27"] },
    { "id": 9, "tasks": ["22", "28", "29"] },
    { "id": 10, "tasks": ["30", "31", "32"] },
    { "id": 11, "tasks": ["33", "34", "35"] },
    { "id": 12, "tasks": ["36", "37", "38", "39"] },
    { "id": 13, "tasks": ["40", "41", "42", "43"] },
    { "id": 14, "tasks": ["44"] },
    { "id": 15, "tasks": ["45"] },
    { "id": 16, "tasks": ["46.1", "47.1", "48.1", "54.1"] },
    { "id": 17, "tasks": ["49.1", "50.1", "51.1", "52.1", "53.1", "55.1", "56.1", "57.1", "58.1"] },
    { "id": 18, "tasks": ["59", "60", "61", "62", "63"] },
    { "id": 19, "tasks": ["64"] },
    { "id": 20, "tasks": ["65"] }
  ]
}
```
