# Requirements Document

## Introduction

The app currently uses Amplify Gen 3 for authentication (`src/auth.tsx`) and Amplify Gen 2 for data storage
(`client/career.ts`, `client/memory.ts`, `client/documents.ts`). The Gen 2 backend flag
`isDataConfigured = false` means every mutation silently fails — notes, career entries, and CV documents are
never saved. Four routes (`/cv`, `/cv/:id`, `/lettres`, `/lettres/:id`, `/candidatures`) show a placeholder
"Bientôt disponible" page instead of the real editor that already exists in `src/DocumentStudio.tsx`.

This spec migrates the data layer to browser `localStorage` (via Zustand `persist`), restores all screens to
their real implementations, and adds "Bientôt disponible" only on the exact buttons that require a server
(GitHub connect, AI analysis submit).

Gen 3 auth in `src/auth.tsx` is **not changed**.

---

## Glossary

- **userId**: The stable opaque identifier exposed by the Gen 3 session object (`session.userId`).
- **User-scoped key**: A localStorage key of the form `sira-<store>-<userId>` that isolates one user's data from another user's on the same device.
- **isDataConfigured**: A flag in `client/lib/amplifyClient.ts` hardcoded to `false`; indicates Amplify Gen 2 is not connected.

---

## Requirements

### Requirement 1: User-scoped localStorage

**User Story:** As a user, I want my notes, career entries, and CV documents to persist across page reloads and to be isolated from other users on the same device.

#### Acceptance Criteria

1. WHEN a user is authenticated, THE app SHALL derive a stable storage key suffix from the Gen 3 session user ID (available via `useAuth().session?.userId`).
2. ALL three data stores SHALL include the user ID in their storage key, e.g. `sira-memory-<userId>`, `sira-career-<userId>`, `sira-docs-<userId>`.
3. WHEN a user signs out and a different user signs in, THE app SHALL load that second user's data and SHALL NOT show the first user's data.
4. THE user ID SHALL be passed to each store via a `setUser(userId)` action called from `AuthGate` once the session is known.

### Requirement 2: Notes persist across reloads

**User Story:** As a user, I want a note I create to still be there after I reload the page.

#### Acceptance Criteria

1. `useMemory.save(note)` SHALL update in-memory state and write to localStorage immediately.
2. `useMemory.remove(id)` SHALL remove the note from in-memory state and from localStorage immediately.
3. `useMemory.saveFolder` and `useMemory.removeFolder` SHALL persist to localStorage.
4. `useMemory.review` SHALL persist the review status to localStorage.
5. On first mount after `setUser`, `useMemory` SHALL hydrate notes from localStorage.
6. NONE of the above operations SHALL call any Amplify Gen 2 API.

### Requirement 3: Career entries persist across reloads

**User Story:** As a user, I want my career entries (experiences, projects, skills, achievements) to still be there after I reload the page.

#### Acceptance Criteria

1. `useCareer.save(entry)` SHALL update in-memory state and write to localStorage immediately.
2. `useCareer.remove(id)` SHALL remove the entry from in-memory state and from localStorage immediately.
3. On first mount after `setUser`, `useCareer` SHALL hydrate entries from localStorage.
4. `entries` SHALL be included in the persisted payload alongside the existing `dark/name/target/order`.
5. NONE of the above SHALL call Amplify Gen 2.

### Requirement 4: CV documents persist across reloads

**User Story:** As a user, I want a CV I create to still be there after I reload the page.

#### Acceptance Criteria

1. `useDocuments.save(doc)` SHALL update in-memory state and write to localStorage immediately.
2. `useDocuments.update(id, patch)` SHALL write to localStorage after a 600ms debounce.
3. `useDocuments.remove(id)` SHALL remove the doc from in-memory state and localStorage immediately.
4. `useDocuments.saveJob`, `removeJob`, `addPreset`, `savePreset` SHALL each persist immediately to localStorage.
5. On first mount after `setUser`, `useDocuments` SHALL hydrate from localStorage.
6. `useDocumentStorage` SHALL NOT report an error when `isDataConfigured` is `false`.
7. NONE of the above SHALL call Amplify Gen 2.

### Requirement 5: Restore CV, letter, and applications screens

**User Story:** As a user, I want to access the full CV editor, letter editor, and applications tracker without hitting a "Bientôt disponible" placeholder.

#### Acceptance Criteria

1. The route `/cv` SHALL render `<DocumentsLibrary type="resume" />` from `src/DocumentStudio.tsx`.
2. The route `/cv/:id` SHALL render the full CV editor from `src/DocumentStudio.tsx`.
3. The route `/lettres` SHALL render `<DocumentsLibrary type="letter" />` from `src/DocumentStudio.tsx`.
4. The route `/lettres/:id` SHALL render the full letter editor from `src/DocumentStudio.tsx`.
5. The route `/candidatures` SHALL render `<JobsLibrary />` from `src/DocumentStudio.tsx`.
6. The route `/analyse` SHALL render `<OfferPage />` from `src/MemoryPages.tsx`.
7. ALL colours, navigation links, and route structure present in HEAD SHALL be preserved.

### Requirement 6: Granular "Bientôt disponible" labels

**User Story:** As a user, I want "Bientôt disponible" only on features that genuinely require a server, not on entire pages.

#### Acceptance Criteria

1. "Bientôt disponible" SHALL appear ONLY on the GitHub connect button and the AI analysis submit button in `WorkspaceSettings`.
2. "Bientôt disponible" SHALL NOT appear on any full page or route that can be served from localStorage.
3. The `ComingSoon` component SHALL be removed from all routes listed in Requirement 5.

### Requirement 7: Verification

**User Story:** As a developer, I want to verify the migration works end-to-end before shipping.

#### Acceptance Criteria

1. The user SHALL be able to create a note, reload the page, and see the note still present.
2. The user SHALL be able to create a CV, reload the page, and see the CV still present.
3. `npm run build` SHALL complete without TypeScript or Vite errors.
4. `git status` SHALL show modified files but NO new committed files.
