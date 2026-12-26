# Requirements Document

## Introduction

Sira is a web application that lets professionals build and prove their career path from scattered evidence. The core problem: most people's work history lives across WhatsApp notes, screenshots, emails, GitHub commits, and PDF invoices. When a job opportunity appears, they rebuild their CV from memory and lose most of the proof that would make them credible.

Sira solves this by turning raw evidence (notes, photos, code activity, AI conversation exports) into a validated knowledge graph of skills, projects, and experiences. From that graph, users build targeted CVs using a live WYSIWYG editor, run job offer diagnostics, and visualize their competency map — all backed by cited proof they explicitly validated.

The product targets any professional with a career to prove: freelancers, consultants, developers, salespeople, finance professionals, students, and artisans. The primary persona is someone whose evidence is scattered and who currently starts every CV from scratch.

The MVP is scoped for the AWS Amplify Hackathon (deadline: January 15, 2027), must run on Amplify free tier, and must use the AWS Amplify Agent Toolkit.

---

## Glossary

- **Sira**: The application described in this document.
- **User**: An authenticated person using Sira to document their career.
- **Admin**: A privileged operator who manages provider configurations and system toggles.
- **Proof**: A raw evidence item submitted by the User (note, photo, file, or data fetched from an external source).
- **Entity**: A structured piece of information extracted from a Proof (a skill name, a date range, a client name, a technology, an amount).
- **Knowledge_Graph**: The directed graph of validated Nodes and Edges owned by a User.
- **Node**: A vertex in the Knowledge_Graph. Types: Person, Skill, Project, Experience, Training, Proof, Client, Technology.
- **Edge**: A labeled relationship between two Nodes. Labels: proves, belongs_to, learned_in, used_in, employed_by, trained_at.
- **Extraction_Engine**: The Lambda-based component that applies regex and deterministic rules to extract Entities from Proof text.
- **Validation_Queue**: The list of extracted Entities awaiting User review before entering the Knowledge_Graph.
- **Provider**: A pluggable module that authenticates to an external data source, fetches data, and normalizes it into Nodes and Edges.
- **Provider_Registry**: The admin-controlled list of available Providers and their activation state.
- **GitHub_Provider**: The Provider that connects to GitHub via OAuth and the GitHub REST API.
- **OCR_Service**: The AWS Textract integration that converts image content into text.
- **CV_Editor**: The browser-based live WYSIWYG CV editing component that renders a split-pane preview and handles all editing, reordering, styling, and export interactions.
- **CV_Generator**: The Lambda function that renders a finalized CV as a PDF from CV_Editor state.
- **CV_Section**: A named block within a CV document. Allowed types: Summary, Experience, Education, Skills, Projects, Certifications, Languages, Custom.
- **CV_Entry**: A single item within a CV_Section with fields: title, subtitle, date range, and description.
- **CV_Version**: A named snapshot of the full CV_Editor state saved by the User for a specific job application.
- **Template**: A named CV layout that controls section order, column count, typography defaults, and icon set. Available templates: Minimal, Modern, Compact.
- **ATS_Mode**: A CV rendering mode that produces single-column, icon-free, plain-typography output optimized for applicant tracking systems.
- **Proof_Badge**: A UI element attached to a CV_Entry showing the count of Proofs that support it; clicking it opens the linked Proof list.
- **Proof_Strength**: A per-CV_Entry indicator derived from the count of Proofs linked to its source Knowledge_Graph Node. Values: green (at least one Proof linked to all required fields), amber (at least one Proof linked but not all fields covered), red (no Proof linked).
- **Targeted_CV**: A CV pre-populated by the system based on Knowledge_Graph Nodes classified as "proven" or "to-confirm" by a completed Job Offer Diagnostic.
- **Offer_Diagnostic**: The feature that analyzes a pasted job offer against the User's Knowledge_Graph and classifies each requirement as proven, to-confirm, or missing.
- **Graph_Visualizer**: The interactive frontend component that renders the Knowledge_Graph as a navigable node-link diagram.
- **ZIP_Export**: A compressed archive from an AI assistant (ChatGPT or Claude) containing conversation history in JSON format.
- **AppSync**: The AWS AppSync GraphQL API layer used for all client-server communication.
- **Cognito**: Amazon Cognito, the authentication service providing email-based sign-up and sign-in.
- **DynamoDB**: The NoSQL database storing all Nodes, Edges, CV_Versions, and configuration data.
- **S3**: The AWS S3 bucket used to store uploaded photos, ZIP_Exports, and generated PDF files.
- **Textract**: AWS Textract, the OCR service called by the OCR_Service component.

---

## Requirements

### Requirement 1: User Authentication

**User Story:** As a professional, I want to create an account and sign in with my email, so that my career data is private and tied to my identity.

#### Acceptance Criteria

1. THE Sira SHALL provide email and password registration via Cognito.
2. WHEN a User submits a registration form with an email address matching the RFC 5322 format and a password between 8 and 128 characters containing at least one uppercase letter, one lowercase letter, and one digit, THE Cognito SHALL create an account and send an email verification link to that address within 60 seconds.
3. WHEN a User submits a registration form with an email address that does not match the RFC 5322 format, THE Sira SHALL display the validation message "Please enter a valid email address" before submitting to Cognito.
4. WHEN a User submits a registration form with an email address already registered in Cognito, THE Sira SHALL display the message "An account with this email already exists."
5. WHEN a User submits a registration form with a password shorter than 8 characters or longer than 128 characters, THE Sira SHALL display the message "Password must be between 8 and 128 characters." and SHALL NOT submit the form to Cognito.
6. WHEN a User attempts to log in before clicking the email verification link, THE Sira SHALL display the message "Please verify your email address before signing in." and SHALL NOT issue a session token.
7. WHEN an email verification link is not clicked within 24 hours of being sent, THE Cognito SHALL mark the link as expired; WHEN a User clicks an expired verification link, THE Sira SHALL display the message "This verification link has expired — request a new one."
8. WHEN a User submits a login form with a registered email address and correct password, THE Cognito SHALL issue a session token and redirect the User to their dashboard within 2 seconds.
9. WHEN a User submits a login form with an incorrect password or an email address not found in Cognito, THE Sira SHALL display the message "Incorrect email or password" and SHALL NOT indicate which field is wrong.
10. WHEN a User submits a login form with an incorrect password 5 consecutive times for the same account, THE Sira SHALL lock that account for 15 minutes and display the message "Too many failed attempts — try again in 15 minutes."
11. WHEN a session token has been inactive for 24 consecutive hours, THE Sira SHALL redirect the User to the login page and display the message "Your session has expired. Please sign in again."
12. IF a User requests a password reset by submitting a registered email address, THEN THE Cognito SHALL send a password reset link to that address within 60 seconds; that link SHALL expire 15 minutes after being sent.
13. IF a User clicks a password reset link more than 15 minutes after it was sent, THEN THE Sira SHALL display the message "This reset link has expired — request a new one."
14. IF a User requests a password reset by submitting an email address not registered in Cognito, THEN THE Sira SHALL display the message "If that email is registered, a reset link has been sent" without revealing whether the address exists.
15. THE Sira SHALL enforce HTTPS for all authentication requests and SHALL refuse connections over plain HTTP.

---

### Requirement 2: Markdown Note Input

**User Story:** As a professional, I want to write notes directly in the app using Markdown, so that I can capture work memories in a structured, searchable format.

#### Acceptance Criteria

1. THE Sira SHALL provide an inline Markdown editor on the proof capture screen.
2. WHEN a User types in the Markdown editor, THE Sira SHALL render a live formatted preview of the output within 300ms of the last keystroke.
3. WHEN a User saves a note containing at least 10 characters by clicking the Save button or pressing Ctrl+S (Windows/Linux) or Cmd+S (macOS), THE Sira SHALL create a Proof of type "markdown", clear the editor, and add the new Proof to the User's proof list.
4. WHEN a User saves a note with fewer than 10 characters, THE Sira SHALL display the validation message "Note is too short — add more context." and SHALL NOT create a Proof.
5. WHEN a User types a note that reaches 10,000 characters, THE Sira SHALL prevent further input and display the message "Maximum note length reached (10,000 characters)."
6. THE Sira SHALL support the following Markdown elements: headings (H1–H3), bold, italic, unordered lists, ordered lists, inline code, and fenced code blocks.
7. WHEN a Proof of type "markdown" is saved, THE Extraction_Engine SHALL process its text content and populate the Validation_Queue with extracted Entities within 5 seconds.
8. IF the Extraction_Engine fails to process a saved Proof, THEN THE Sira SHALL retain the Proof in the proof list and display the message "Entity extraction failed for this note — you can retry from the proof detail screen."

---

### Requirement 3: Photo and Document Upload with OCR

**User Story:** As a professional, I want to upload photos of receipts, meeting notes, and documents, so that I can capture physical evidence of my work.

#### Acceptance Criteria

1. THE Sira SHALL accept image uploads in JPEG, PNG, and PDF formats with a maximum file size of 10 MB per file.
2. WHEN a User uploads a file in JPEG, PNG, or PDF format that does not exceed 10 MB, THE Sira SHALL store the file in S3 and create a Proof of type "photo".
3. WHEN a Proof of type "photo" is created, THE OCR_Service SHALL submit the file to Textract and retrieve the extracted text within 30 seconds.
4. IF Textract returns no text for an uploaded file, THEN THE OCR_Service SHALL set the Proof status to "ocr-empty" and display the message "No text was detected in this file."
5. IF Textract returns an error response for an uploaded file, THEN THE OCR_Service SHALL set the Proof status to "ocr-failed" and display the message "Text extraction failed — you can add notes manually."
6. WHEN a User uploads a file exceeding 10 MB, THE Sira SHALL reject the upload before sending it to S3 and display the message "File too large — maximum size is 10 MB."
7. WHEN a User uploads a file with an extension other than .jpg, .jpeg, .png, or .pdf, THE Sira SHALL reject the upload and display the message "Unsupported format — please upload JPEG, PNG, or PDF."
8. WHEN OCR text is extracted, THE Extraction_Engine SHALL process it and populate the Validation_Queue with extracted Entities.
9. THE Sira SHALL track Textract page usage per User per calendar month and display the remaining free-tier quota (100 pages/month) on the settings screen.
10. WHEN a User's Textract page quota for the current calendar month is exhausted, THE OCR_Service SHALL block further OCR requests for that User and display the message "OCR quota reached — resets on [first day of next month]" where the date is formatted as "DD MMM YYYY".

---

### Requirement 4: GitHub Integration

**User Story:** As a developer, I want to connect my GitHub account, so that my public repositories and contributions are automatically imported as career evidence.

#### Acceptance Criteria

1. THE GitHub_Provider SHALL authenticate using the GitHub OAuth 2.0 authorization code flow with PKCE.
2. WHEN a User initiates GitHub connection, THE GitHub_Provider SHALL redirect to GitHub's authorization page requesting scopes `read:user` and `public_repo`.
3. WHEN GitHub returns a valid authorization code, THE GitHub_Provider SHALL exchange it for an access token and store it encrypted at rest in DynamoDB using AWS KMS within 10 seconds.
4. WHEN a GitHub connection is established, THE GitHub_Provider SHALL fetch the User's public repositories (name, description, language, star count), commit activity for the last 3 years, and detected repository languages, and SHALL complete the fetch within 60 seconds.
5. THE GitHub_Provider SHALL normalize fetched data into Proof nodes of type "github", and Technology and Project Nodes, then add them to the Validation_Queue.
6. WHEN a User disconnects GitHub, THE Sira SHALL delete the stored access token from DynamoDB and remove all unvalidated GitHub Proofs from the Validation_Queue within 10 seconds.
7. IF the GitHub API returns a 401 response, THEN THE GitHub_Provider SHALL delete the stored token, display the message "GitHub connection expired — please reconnect," and present a re-authentication button.
8. IF the GitHub API returns a 403 response indicating rate limit exhaustion (X-RateLimit-Remaining: 0), THEN THE GitHub_Provider SHALL queue the remaining fetch operations and resume them after the timestamp in the X-RateLimit-Reset header.

---

### Requirement 5: AI Export (ChatGPT / Claude ZIP) Upload

**User Story:** As a professional who uses AI assistants, I want to upload my conversation export ZIP file, so that my work-related AI conversations are mined for career evidence.

#### Acceptance Criteria

1. THE Sira SHALL accept ZIP file uploads up to 50 MB.
2. WHEN a User uploads a ZIP file not exceeding 50 MB, THE Sira SHALL validate that it contains at least one JSON file matching the ChatGPT export schema (root-level `conversations.json`) or the Claude export schema (`conversations/*.json` files).
3. WHEN a valid ZIP_Export is detected, THE Sira SHALL parse each conversation's user and assistant messages into text segments, omitting messages with empty content.
4. WHEN parsed text segments are available, THE Extraction_Engine SHALL process them and populate the Validation_Queue with extracted Entities.
5. IF a ZIP file passes size validation but contains no JSON file matching either the ChatGPT or Claude schema, THEN THE Sira SHALL reject it and display the message "Unrecognized export format — only ChatGPT and Claude exports are supported."
6. WHEN a User uploads a ZIP file exceeding 50 MB, THE Sira SHALL reject it before decompression and display the message "File too large — maximum ZIP size is 50 MB."
7. THE Sira SHALL process ZIP_Export files asynchronously and display an in-app notification reading "Export processed — X entities found" when extraction is complete, where X is the count of entities added to the Validation_Queue.

---

### Requirement 6: Quick Manual Entry

**User Story:** As a professional, I want to add an experience, training, or skill directly via a short form, so that I can capture career facts without uploading documents.

#### Acceptance Criteria

1. THE Sira SHALL provide a quick-entry form with the following fields: type (one of: Experience, Training, Skill), title (text, required), description (text, optional), start date (required), and end date (optional).
2. WHEN a User submits the quick-entry form with the type, title, and start date fields populated, THE Sira SHALL create a Proof of type "manual" and add the resulting Entities directly to the Validation_Queue.
3. WHEN a User submits the quick-entry form with the title field empty, THE Sira SHALL display the validation message "Title is required." and SHALL NOT create a Proof.
4. WHEN a User submits a quick-entry of type "Experience" with both start date and end date provided, THE Sira SHALL validate that the end date is on or after the start date, and SHALL display "End date must be after start date" and reject the submission otherwise.
5. WHEN a User saves a quick-entry of type "Skill", THE Sira SHALL create a Skill Node and link it to the Manual Proof via a "proves" Edge.
6. WHEN a User submits a quick-entry with a start date value that is not a valid calendar date in YYYY-MM-DD format, THE Sira SHALL display the validation message "Start date must be a valid date (YYYY-MM-DD)." and reject the submission.

---

### Requirement 7: Social Network Provider Architecture

**User Story:** As an admin, I want a pluggable provider system, so that I can add or disable external data sources without modifying core application logic.

#### Acceptance Criteria

1. THE Provider_Registry SHALL define a Provider interface with three methods: `authenticate()`, `fetchData()`, and `parse()`.
2. THE Provider_Registry SHALL store each Provider's activation state (active / inactive), mode (api / scraper), and display name in DynamoDB.
3. WHEN an Admin sets a Provider's state to "active" in the admin panel, THE Provider_Registry SHALL allow Users to initiate connections to that Provider within 5 seconds of the state change.
4. WHEN an Admin sets a Provider's state to "inactive", THE Provider_Registry SHALL prevent new connections to that Provider and display the message "This provider is currently unavailable" to any User who attempts to connect.
5. THE Sira SHALL deploy the GitHub_Provider in "api" mode with activation state "active" at first launch.
6. WHERE a Provider operates in "scraper" mode, THE Provider_Registry SHALL require explicit Admin activation and SHALL require the User to supply their own credentials before fetching data.
7. THE Sira SHALL include Admin-visible provider slots for LinkedIn and Credyl with activation state "inactive" and no scraper logic implemented in the MVP.
8. WHEN a new Provider module is added to the codebase following the Provider interface contract, THE Provider_Registry SHALL discover and register it at application startup without requiring changes to any other module.

---

### Requirement 8: Entity Extraction

**User Story:** As a professional, I want entities (skills, technologies, dates, clients) extracted from my proofs automatically, so that I don't have to tag everything manually.

#### Acceptance Criteria

1. THE Extraction_Engine SHALL extract the following Entity types from Proof text: Technology (programming languages, frameworks, tools), Skill (competency nouns), Client (organization names), Date_Range (start and end dates expressed as ISO 8601 periods), and Amount (numeric values paired with a currency symbol or unit label).
2. THE Extraction_Engine SHALL apply regex patterns and a deterministic keyword dictionary; it SHALL NOT make any external API or LLM call during extraction.
3. WHEN the Extraction_Engine processes a Proof, THE Extraction_Engine SHALL complete extraction within 5 seconds for text inputs up to 10,000 characters.
4. WHEN the Extraction_Engine produces extracted Entities, THE Extraction_Engine SHALL assign each Entity a confidence score in the closed interval [0.0, 1.0] and SHALL record the identifier of the source Proof.
5. THE Extraction_Engine SHALL deduplicate Entities within a single Proof by normalizing Technology names to lowercase before comparison, retaining the instance with the higher confidence score when duplicates exist.
6. WHEN a Proof is deleted by a User, THE Extraction_Engine SHALL remove from the Validation_Queue all Entities whose only source Proof is the deleted one.

---

### Requirement 9: Human Validation of Extracted Entities

**User Story:** As a professional, I want to review every extracted entity before it enters my knowledge graph, so that my career data is accurate and I control what is recorded.

#### Acceptance Criteria

1. THE Sira SHALL present every extracted Entity in the Validation_Queue to the User before adding it to the Knowledge_Graph.
2. WHEN a User confirms an Entity, THE Sira SHALL add the corresponding Node and Edge to the Knowledge_Graph within 2 seconds and remove the Entity from the Validation_Queue.
3. WHEN a User rejects an Entity, THE Sira SHALL remove it from the Validation_Queue and SHALL NOT add it to the Knowledge_Graph.
4. WHEN a User edits an Entity's value in the Validation_Queue before confirming it, THE Sira SHALL use the edited value when creating the Node and SHALL record the original extracted value alongside the edited value for audit purposes.
5. THE Sira SHALL display, for each Entity in the Validation_Queue, the verbatim Proof text excerpt (up to 200 characters) that produced the Entity.
6. THE Sira SHALL allow the User to confirm, reject, or edit all Entities in the Validation_Queue in a single batch review session without navigating away from the queue screen.
7. THE Sira SHALL NOT add any Entity to the Knowledge_Graph without a recorded User confirmation action.

---

### Requirement 10: Knowledge Graph Storage and Traversal

**User Story:** As a professional, I want my validated career data stored as a queryable graph, so that the app can find relevant proof for any context.

#### Acceptance Criteria

1. THE Knowledge_Graph SHALL store Nodes and Edges in DynamoDB using a node-edge adjacency table pattern where each item contains: PK (node ID prefixed with `NODE#`), SK (edge label concatenated with `#` and the target node ID), and a data payload attribute containing the Node's or Edge's properties.
2. THE AppSync SHALL expose a GraphQL query `getNode(id: ID!)` that returns a Node and its first-degree Edges within 500ms for graphs up to 10,000 Nodes.
3. THE AppSync SHALL expose a GraphQL query `getRelatedNodes(id: ID!, edgeLabel: String!)` that returns all Nodes connected by the specified Edge label within 500ms for graphs up to 10,000 Nodes.
4. WHEN a Node is deleted, THE Knowledge_Graph SHALL remove all Edges referencing that Node as source or target within the same DynamoDB transaction.
5. THE Knowledge_Graph SHALL enforce that each Edge references valid source and target Node IDs; WHEN an AppSync mutation attempts to create an Edge with a non-existent source or target Node ID, THE AppSync SHALL return a GraphQL validation error with the message "Referenced node does not exist."
6. THE Sira SHALL scope all Knowledge_Graph queries to the authenticated User's Cognito sub; queries SHALL NOT return Nodes or Edges whose owner attribute does not match the requesting User's Cognito sub.

---

### Requirement 11: Graph Visualizer

**User Story:** As a professional, I want to see my knowledge graph as an interactive visual map, so that I can explore connections between my skills, projects, and experiences.

#### Acceptance Criteria

1. THE Graph_Visualizer SHALL render all validated Nodes and Edges as an interactive node-link diagram using a force-directed layout algorithm.
2. THE Graph_Visualizer SHALL display Nodes color-coded by type using the following hex values: Skill (`#0071E3` blue), Project (green `#34C759`), Experience (amber `#FF9500`), Training (purple `#AF52DE`), Client (teal `#5AC8FA`), Technology (gray `#8E8E93`), Proof (white `#FFFFFF` with a 1px `#C7C7CC` border).
3. WHEN a User clicks a Node, THE Graph_Visualizer SHALL display a detail panel within 300ms showing the Node's label, type, linked Proof count, and all first-degree connections by edge label.
4. THE Graph_Visualizer SHALL support pan interactions via pointer drag and zoom interactions via mouse wheel, with zoom range from 25% to 400%.
5. WHEN the Knowledge_Graph contains more than 200 Nodes, THE Graph_Visualizer SHALL apply a force-directed layout and render an initial viewport centered on the Person Node at 100% zoom.
6. THE Graph_Visualizer SHALL update in real time when a User confirms an Entity from the Validation_Queue, adding the new Node and Edge to the diagram within 1 second without requiring a full page reload.

---

### Requirement 12: Job Offer Diagnostic

**User Story:** As a professional, I want to paste a job offer and get a diagnostic of how well my graph matches it, so that I can decide whether to apply and know what gaps to address.

#### Acceptance Criteria

1. THE Offer_Diagnostic SHALL accept a plain-text job offer of between 1 and 5,000 characters pasted by the User.
2. WHEN a User submits a job offer text, THE Offer_Diagnostic SHALL extract requirement keywords (technologies, skills, experience levels) using the same Extraction_Engine rules as Requirement 8.
3. THE Offer_Diagnostic SHALL classify each extracted requirement keyword into exactly one of three statuses: "proven" (at least one validated Proof Node in the Knowledge_Graph supports a matching Node), "to-confirm" (a matching Node exists in the Knowledge_Graph but no Proof Node is linked to it), or "missing" (no matching Node exists in the Knowledge_Graph).
4. WHEN the diagnostic is complete, THE Sira SHALL display a report listing each requirement keyword with its status, and for "proven" keywords the titles of the supporting Proof Nodes.
5. THE Offer_Diagnostic SHALL complete the full analysis within 10 seconds for a job offer of up to 5,000 characters against a Knowledge_Graph of up to 10,000 Nodes.
6. WHEN a User submits a job offer text with fewer than 1 or more than 5,000 characters, THE Sira SHALL display the message "Job offer text must be between 1 and 5,000 characters."
7. WHEN the User's Knowledge_Graph contains no validated Nodes, THE Offer_Diagnostic SHALL display the message "Your knowledge graph is empty — add and validate some proofs before running a diagnostic" and SHALL NOT proceed with keyword extraction.

---

### Requirement 13: Live CV Editor

**User Story:** As a professional, I want to build my CV by editing it directly in a live preview that looks exactly like the final PDF, so that I can produce a polished, proof-backed CV without switching between forms and output.

#### Acceptance Criteria

1. THE Sira SHALL provide a split-pane CV editor with a live preview on the right that reflects all edits within 300ms.
2. WHEN a User clicks any text element in the live preview, THE Sira SHALL open an inline edit field at that position and apply changes to the preview in real time.
3. THE Sira SHALL provide at least 3 CV templates: "Minimal" (single-column, plain typography, no icons), "Modern" (two-column with section icons from Material Symbols Outlined), and "Compact" (dense single-column layout for one-page CVs).
4. WHEN a User switches templates, THE Sira SHALL apply the new template within 500ms and SHALL NOT modify any CV content; all CV_Sections, CV_Entries, field values, and section visibility flags SHALL be preserved after the switch.
5. THE Sira SHALL allow the User to reorder CV_Sections by dragging a section handle, and reorder CV_Entries within a CV_Section by dragging an entry handle; the new order SHALL be reflected in the live preview within 200ms.
6. THE Sira SHALL provide typography controls: font family selector (Inter, Lato, Merriweather), body font size slider (10–14pt), and line spacing selector (compact/normal/relaxed).
7. THE Sira SHALL provide a color theme picker with a primary accent color: 6 preset swatches and a hex color input validated against the pattern `#[0-9A-Fa-f]{6}`; WHEN a User enters a value not matching that pattern, THE Sira SHALL display the message "Enter a valid hex color (e.g. #0071E3)" and retain the previous valid accent color.
8. THE Sira SHALL support the following CV_Section types: Summary, Experience, Education, Skills, Projects, Certifications, Languages, Custom.
9. WHEN a User adds a CV_Section, THE Sira SHALL insert it at the bottom of the section list and open it for editing immediately.
10. THE Sira SHALL allow any CV_Section to be toggled hidden or visible per CV without deleting its content; hidden CV_Sections SHALL NOT appear in the PDF export.
11. WHEN a User adds or edits an Experience or Project CV_Entry, THE Sira SHALL provide fields for: title (required), subtitle/company, start date, end date (or "Present" toggle), and a description field supporting bullet list formatting with the following actions: press Enter to create a new bullet, press Backspace on an empty bullet to remove it, and press Tab to indent a bullet one level (maximum 2 levels of indentation).
12. THE Sira SHALL provide a "Populate from graph" button on each CV_Section; clicking it displays all validated Knowledge_Graph Nodes of the matching type as selectable items; WHEN a User selects one or more Nodes, THE Sira SHALL create CV_Entries pre-filled with the Node's label as title, the Node's date range (if present) as the date range field, and any linked Proof text excerpt (up to 150 characters) as the description.
13. WHEN a Knowledge_Graph Node is used to populate a CV_Entry, THE Sira SHALL display a Proof_Badge on that entry showing the count of Proofs linked to the Node; WHEN a User clicks the Proof_Badge, THE Sira SHALL display a panel listing the titles and types of all linked Proofs.
14. THE Sira SHALL display a Proof_Strength indicator on each CV_Entry: green if the entry is backed by at least one Proof, amber if the entry was populated from the Knowledge_Graph but the Node has fewer Proofs than its linked Edges, red if no Proof is linked to the underlying Node.
15. THE Sira SHALL provide an ATS_Mode toggle; WHEN ATS_Mode is enabled, the live preview and PDF export SHALL use a single-column layout, no icons, no color accents, and plain Inter typography; THE Sira SHALL display a banner reading "ATS mode — icons and colors hidden for plain-text compatibility."
16. WHEN a User clicks "Export PDF", THE Sira SHALL generate a print-ready PDF within 15 seconds and trigger a file download with a filename of `[User last name]_CV_[YYYY-MM-DD].pdf` where YYYY-MM-DD is the export date; the PDF SHALL reproduce all visible CV_Sections and CV_Entries from the live preview.
17. THE Sira SHALL provide a "Targeted CV" button visible when the User has at least one completed Offer_Diagnostic result; WHEN a User clicks it and selects an Offer_Diagnostic, THE Sira SHALL auto-select and pre-populate CV_Sections with the Knowledge_Graph Nodes classified as "proven" or "to-confirm" for that diagnostic, ordered by match strength (proven before to-confirm), without replacing any CV_Entries the User added manually.

---

### Requirement 14: CV Version Management

**User Story:** As a professional, I want to save multiple named CV versions for different job applications, so that I don't lose tailored work.

#### Acceptance Criteria

1. WHEN a User clicks "Save version", THE Sira SHALL prompt for a version name (required, max 60 characters) and optional notes, then save a snapshot of the current CV state including all CV_Sections, CV_Entries, Template, typography settings, accent color, and ATS_Mode flag.
2. THE Sira SHALL list all saved CV_Versions showing: version name, creation date formatted as "DD MMM YYYY", and optional notes.
3. WHEN a User selects a saved CV_Version and clicks "Restore", THE Sira SHALL load that version into the CV_Editor; IF the current CV has unsaved changes, THE Sira SHALL display a confirmation prompt reading "Restoring this version will replace your current CV. Continue?" before applying the change.
4. THE Sira SHALL allow a User to duplicate any saved CV_Version as a new CV_Version with the name "[original name] — copy" appended; THE Sira SHALL add the duplicate to the top of the version list.
5. WHEN a User clicks "Delete" on a saved CV_Version, THE Sira SHALL display a confirmation prompt reading "Delete this version? This cannot be undone." and, if confirmed, SHALL permanently delete the CV_Version record within 5 seconds.
6. THE Sira SHALL enforce a maximum of 20 saved CV_Versions per User; WHEN a User attempts to save a new CV_Version and 20 already exist, THE Sira SHALL display the message "Version limit reached — delete an existing version to save a new one" and SHALL NOT create an additional CV_Version.

---

### Requirement 15: CV Serialization Correctness

**User Story:** As a developer, I want the CV serializer to be verifiably correct, so that generated CVs faithfully represent the CV_Editor state without silent data loss.

#### Acceptance Criteria

1. THE CV_Generator SHALL serialize every CV_Entry's title, subtitle, date range, and description into the PDF without data loss.
2. THE CV_Generator SHALL produce a PDF containing all visible CV_Section headings and all CV_Entries within visible CV_Sections, in the same order as displayed in the CV_Editor.
3. FOR ALL valid CV_Editor states with at least one visible CV_Section, the CV_Generator serializing then a PDF text-extraction tool extracting the result SHALL produce a text document containing every visible CV_Section heading — the round-trip property SHALL hold.
4. THE CV_Generator SHALL escape Markdown-sensitive characters (`*`, `_`, `[`, `]`, `#`, `` ` ``) in user-supplied CV_Entry fields before inserting them into the intermediate Markdown template used for rendering.
5. WHEN ATS_Mode is active, THE CV_Generator SHALL produce a PDF without any embedded fonts other than the selected sans-serif body font and SHALL NOT embed SVG icons or color fills other than black text on a white background.

---

### Requirement 16: Security and Data Privacy

**User Story:** As a professional, I want my career data protected, so that sensitive client names and work details are not accessible to others.

#### Acceptance Criteria

1. THE Sira SHALL store all User data (Nodes, Edges, Proofs, CV_Versions) partitioned by User ID, and all AppSync resolvers SHALL filter queries by the authenticated User's Cognito sub using an `@auth` directive rule that denies access to records with a different owner attribute.
2. THE Sira SHALL store all external OAuth tokens and API keys encrypted at rest using AWS KMS before writing to DynamoDB.
3. THE Sira SHALL enforce field-level authorization on AppSync: a User SHALL be able to query and mutate only their own Nodes, Edges, Proofs, and CV_Versions.
4. THE S3 bucket storing User uploads and generated PDFs SHALL have public access blocked; all object access SHALL occur via pre-signed URLs with a maximum TTL of 15 minutes.
5. THE Sira SHALL log all authentication events (login, logout, failed login attempt, password reset request) to CloudWatch Logs including the User ID and event timestamp, and SHALL NOT log password values, session tokens, or OAuth tokens.
6. WHEN a User requests account deletion, THE Sira SHALL delete all Nodes, Edges, Proofs, CV_Versions, S3 objects, and stored tokens belonging to that User within 30 seconds and display a confirmation message "Your account and all data have been permanently deleted."

---

### Requirement 17: Performance and Scalability

**User Story:** As a professional, I want the app to respond quickly even as my graph grows, so that I can use it without frustration.

#### Acceptance Criteria

1. THE Sira SHALL load the dashboard (graph overview + proof list) within 3 seconds on a connection of at least 10 Mbps for a Knowledge_Graph of up to 500 Nodes, measured from navigation initiation to interactive state.
2. THE AppSync SHALL return GraphQL query responses within 500ms at the 95th percentile under a sustained load of 50 concurrent Users each issuing 1 query per second.
3. THE CV_Generator SHALL complete PDF rendering within 15 seconds for a CV containing up to 20 visible CV_Sections with up to 5 CV_Entries each.
4. THE Sira SHALL deploy on AWS Amplify free tier and SHALL NOT require any compute resources exceeding Amplify free tier limits during normal use by up to 100 concurrent Users.
5. WHEN the Textract free-tier quota (100 pages per User per calendar month) is exhausted for a User, THE OCR_Service SHALL block further OCR requests for that User for the remainder of that calendar month and display the message "OCR quota reached — resets on [first day of next month]."
6. THE CV_Editor SHALL maintain a live preview frame rate of at least 30 frames per second during drag-and-drop reordering operations on a device running Chrome 120+, Firefox 120+, or Safari 17+.

---

### Requirement 18: Accessibility and Usability

**User Story:** As a professional with varying abilities, I want the app to be usable with keyboard navigation and screen readers, so that I can access my career tools without barriers.

#### Acceptance Criteria

1. THE Sira SHALL meet WCAG 2.1 Level AA criteria for all screens present in the MVP.
2. THE Sira SHALL apply the following design system: primary color `#0071E3`, page background `#F5F5F7`, card surface `#FFFFFF`, secondary surface `#F2F2F7`, Inter as the UI typeface, Source Code Pro for code blocks, Material Symbols Outlined for icons, border radii of 10px (default), 12px (medium), 16px (large), and box shadows of `0 1px 3px rgba(0,0,0,0.08)` with no glow or glassmorphism effects.
3. THE Sira SHALL render in a three-column layout: a fixed left sidebar of 240px width, a main workspace of variable width, and a fixed right panel of 300px width.
4. THE Sira SHALL support light mode only in the MVP and SHALL NOT provide a dark mode toggle.
5. THE Sira SHALL provide keyboard-navigable focus states with a 2px `#0071E3` outline for all interactive elements including buttons, links, form fields, graph Nodes, and CV_Editor drag handles.
6. WHEN a form validation error occurs, THE Sira SHALL associate the error message with the corresponding form field via the ARIA `aria-describedby` attribute so that screen readers announce the error when the field receives focus.
7. THE Graph_Visualizer SHALL provide a list-view fallback that displays all Nodes and Edges as an accessible HTML table when the User activates the "List view" toggle.
8. THE CV_Editor drag-and-drop interactions SHALL provide keyboard alternatives: a User SHALL be able to select a CV_Section or CV_Entry and move it up or down using the keyboard shortcut Alt+Arrow Up / Alt+Arrow Down.

---

### Requirement 19: Hackathon Compliance

**User Story:** As the development team, I want the app to meet all hackathon submission requirements, so that it qualifies for judging.

#### Acceptance Criteria

1. THE Sira SHALL be deployed on AWS Amplify Hosting with a publicly accessible HTTPS URL.
2. THE Sira SHALL use the AWS Amplify Agent Toolkit for at least one integration in the application.
3. THE Sira SHALL have its source code hosted in a public GitHub repository.
4. THE Sira SHALL include a demo video of at least 2 minutes accessible via a publicly reachable URL without authentication.
5. THE Sira SHALL include a written article of at least 500 words describing the problem, solution, and AWS services used.
6. THE Sira SHALL be categorized under `#workplace-efficiency` in the hackathon submission.

---

## Property-Based Testing Correctness Properties

The following correctness properties derive from the acceptance criteria above and are designed for property-based testing (PBT). They cover logic implemented in application code, not external AWS service behavior.

---

### PBT-1: Entity Extraction Idempotence

**Source**: Requirement 8 (Entity Extraction)

Applying the Extraction_Engine to the same Proof text twice produces an identical set of Entities on both runs. The set of Entities does not grow or shrink on repeated application.

Formally: `extract(text) == extract(text)` where both calls are independent (no shared mutable state).

**Testable as**: property (pure function, no external call, behavior varies with input text)

---

### PBT-2: Entity Confidence Score Invariant

**Source**: Requirement 8, Acceptance Criterion 4

For all Proof texts, every Entity produced by the Extraction_Engine has a confidence score `s` satisfying `0.0 <= s <= 1.0`. No text input may cause the engine to produce a score outside this range.

Formally: `∀ entity ∈ extract(text): 0.0 <= entity.confidence <= 1.0`

**Testable as**: property (invariant over all inputs)

---

### PBT-3: Technology Deduplication Normalization Invariant

**Source**: Requirement 8, Acceptance Criterion 5

For all Proof texts, the Extraction_Engine produces at most one Entity per normalized Technology name (lowercase). If the input contains "React", "react", and "REACT", the output contains exactly one Technology Entity.

Formally: `count(distinct(lowercase(tech.name for tech in extract(text)))) == count(tech entities in extract(text))`

**Testable as**: property (invariant: no duplicate normalized names in Technology entities)

---

### PBT-4: CV Serialization Round-Trip

**Source**: Requirement 15 (CV Serialization Correctness)

For all valid, non-empty CV_Editor states with at least one visible CV_Section, let `pdf_text = extract_text(CV_Generator.render(state))`. The extracted text must contain every visible CV_Section heading string and every CV_Entry title string from the input state.

Formally: `∀ section ∈ visible_sections(state): section.heading ∈ pdf_text` and `∀ entry ∈ section.entries: entry.title ∈ pdf_text`

**Testable as**: property (round-trip, pure serialization logic against in-process PDF text extraction)

---

### PBT-5: Markdown Character Escaping Safety

**Source**: Requirement 15, Acceptance Criterion 4

For all CV_Entry fields containing arbitrary Unicode strings including Markdown-sensitive characters (`*`, `_`, `[`, `]`, `#`, `` ` ``), the intermediate Markdown produced by the CV_Generator must not generate structural Markdown elements (headings, links, code blocks) originating from within user-supplied field values.

Formally: `∀ field_value with special chars: parse(escape(field_value)) produces no structural elements derived from the field_value substring`

**Testable as**: property (safety invariant over arbitrary string inputs)

---

### PBT-6: Knowledge Graph Edge Reference Integrity

**Source**: Requirement 10, Acceptance Criterion 5

For all sequences of Node and Edge creation and deletion operations, the Knowledge_Graph must never contain an Edge whose source or target Node ID does not exist in the graph. This invariant must hold after any interleaving of add-node, add-edge, and delete-node operations.

Formally: `∀ edge ∈ graph.edges: graph.nodes.contains(edge.source) ∧ graph.nodes.contains(edge.target)`

**Testable as**: property (structural invariant, model-based: compare against a reference in-memory graph implementation)

---

### PBT-7: Validation Queue Non-Bypass Invariant

**Source**: Requirement 9, Acceptance Criterion 7

For all sequences of Proof submission and Entity extraction operations, no Entity may appear as a Knowledge_Graph Node without a corresponding User confirmation event in the event log.

Formally: `graph.extracted_nodes ⊆ confirmed_entity_ids`

**Testable as**: property (safety invariant over event sequences)

---

### PBT-8: Offer Diagnostic Classification Completeness

**Source**: Requirement 12, Acceptance Criterion 3

For all job offer texts and all Knowledge_Graph states, every requirement keyword extracted from the offer must be classified into exactly one status among "proven", "to-confirm", and "missing". No keyword may be unclassified or assigned more than one status.

Formally: `∀ keyword ∈ extracted(offer): exactly_one_of(proven(keyword), to_confirm(keyword), missing(keyword))`

**Testable as**: property (partition invariant over all inputs)

---

### PBT-9: Date Range Ordering Invariant

**Source**: Requirement 6, Acceptance Criterion 4

For all manual entries of type "Experience" where both start and end dates are provided, `start_date <= end_date` must hold after validation. The Sira must reject any entry where `end_date < start_date` and must never persist such an entry. Same-day entries (start_date == end_date) must be accepted.

Formally: `∀ entry with start and end: persisted(entry) ⟹ entry.start_date <= entry.end_date`

**Testable as**: property (invariant, edge case: same-day entries must be accepted)

---

### PBT-10: User Data Isolation Invariant

**Source**: Requirement 16, Acceptance Criteria 1 and 3

For all pairs of distinct Users (A, B) and all GraphQL queries issued by User A, the response must contain zero Nodes, Edges, Proofs, or CV_Versions with an owner attribute equal to User B's Cognito sub. This invariant must hold for all query types (getNode, getRelatedNodes, listProofs, listCVVersions).

Formally: `∀ item ∈ response(query_by(user_A)): item.owner == user_A.cognito_sub`

**Testable as**: property (security invariant; test with mocked Cognito context, not live AWS)

---

### PBT-11: CV Template Switch Content Preservation

**Source**: Requirement 13, Acceptance Criterion 4

For all valid CV_Editor states and all pairs of Templates (T1, T2), switching from T1 to T2 must produce a CV_Editor state with identical CV_Sections, CV_Entries, field values, section order, and hidden/visible flags as the state before the switch. Only visual properties (layout, fonts, colors) may change.

Formally: `sections_and_entries(before_switch) == sections_and_entries(after_switch)`

**Testable as**: property (content-preservation invariant over arbitrary CV_Editor states and template pairs)

---

### PBT-12: Section Reorder Permutation Invariant

**Source**: Requirement 13, Acceptance Criterion 5

For all valid CV_Editor states and all drag-and-drop reorder operations (section reorder or entry reorder within a section), the multiset of CV_Section or CV_Entry values before the operation must equal the multiset of values after the operation. No entry may be created, duplicated, or dropped during a reorder.

Formally: `multiset(entries_after_reorder) == multiset(entries_before_reorder)`

**Testable as**: property (permutation invariant over arbitrary reorder sequences)

---

### PBT-13: PDF Export Section Completeness

**Source**: Requirement 13, Acceptance Criterion 16

For all valid CV_Editor states with at least one visible CV_Section, the PDF produced by the CV_Generator must contain every visible CV_Section title as extractable text. No visible section may be absent from the parsed PDF text content.

Formally: `∀ section ∈ visible_sections: pdf_text.contains(section.title)`

**Testable as**: property (completeness invariant; test with in-process PDF text extraction against generated output)
