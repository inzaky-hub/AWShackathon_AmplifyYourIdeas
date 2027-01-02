# Implementation Plan: LocalStorage Migration & Screen Restore

## Overview

Four focused tasks, each modifying at most two files. No new files. No commits.

## Task Dependency Graph

```json
{
  "waves": [
    { "wave": 1, "tasks": ["1", "2", "3"] },
    { "wave": 2, "tasks": ["4"] }
  ]
}
```

Tasks 1, 2, 3 are independent and can run in parallel. Task 4 depends on 1, 2, and 3.

---

## Tasks

- [x] 1. Migrate `client/career.ts` to localStorage
  - Remove the `isDataConfigured` guard from `save()` and `remove()`.
  - Add `userId: string` (default `''`) to the store state type and initial state.
  - Add `setUser(userId: string)` action:
    - Reads `localStorage.getItem('sira-career-' + userId)`.
    - Parses JSON safely (try/catch → empty on error).
    - Merges `entries` from parsed data into store state.
    - Sets `state.userId = userId`.
  - Add private helper `writeCareer` (defined outside `create`, takes the full state):
    - Serialises `{ entries: state.entries }` to JSON.
    - Calls `localStorage.setItem('sira-career-' + state.userId, json)` wrapped in try/catch.
  - Rewrite `save(entry)`:
    - Upsert `entry` into `state.entries` (replace if `id` matches, prepend if new).
    - Call `writeCareer(get())`.
    - Make synchronous — remove `async/await`.
  - Rewrite `remove(id)`:
    - Filter `state.entries`.
    - Call `writeCareer(get())`.
    - Make synchronous.
  - Add `setUser` to the store type interface.
  - Keep existing Zustand `persist` middleware for `dark/name/target/order` (key `sira-ui-prefs-v2`).
  - `hydrate()` becomes a synchronous no-op — keep the function signature.
  - _Requirements: 1, 3_

- [x] 2. Migrate `client/memory.ts` to localStorage
  - Remove the `isDataConfigured` guard from `save()`, `remove()`, `review()`.
  - Add `userId: string` (default `''`) to the store state type and initial state.
  - Add `setUser(userId: string)` action:
    - Reads `localStorage.getItem('sira-memory-' + userId)`.
    - Parses JSON safely.
    - Merges `notes`, `folders`, `reviews` from parsed data.
    - Sets `state.userId = userId`.
  - Add private helper `writeMemory` (defined outside `create`, takes the full state):
    - Serialises `{ notes: state.notes, folders: state.folders, reviews: state.reviews }`.
    - `localStorage.setItem('sira-memory-' + state.userId, json)` in try/catch.
  - Rewrite `save(note)`:
    - Generate `id` with `crypto.randomUUID()` if `note.id` is empty.
    - Set `updated = Date.now()`.
    - Upsert into `state.notes`.
    - Call `writeMemory(get())`.
    - Return the saved note (keep return type `Note`).
    - Make synchronous — change return type from `Promise<Note | null>` to `Note`.
  - Rewrite `remove(id)`: filter, call `writeMemory`, make synchronous.
  - Rewrite `review(note, skill, status)`:
    - Key format: `${note.id}:${slug(skill)}`.
    - Update `state.reviews`.
    - Call `writeMemory`.
    - Make synchronous.
  - Add `writeMemory` call to `saveFolder` and `removeFolder` (they already update state).
  - Keep existing Zustand `persist` for `locale/email/sources/privateMode` (preserve the existing persist key — do not rename it).
  - `hydrate()` becomes a synchronous no-op.
  - Remove all `DATA_NOT_CONFIGURED_MESSAGE` error sets from local-only paths.
  - Remove the `uploadPhotoIfPossible` `isStorageConfigured` check (return `undefined` on catch is already sufficient).
  - _Requirements: 1, 2_

- [x] 3. Migrate `client/documents.ts` to localStorage
  - Remove the `isDataConfigured` guard from `save()`, `remove()`, `saveJob()`, `removeJob()`, `addPreset()`.
  - Add `userId: string` (default `''`) to the store state type and initial state.
  - Add `setUser(userId: string)` action:
    - Reads `localStorage.getItem('sira-docs-' + userId)`.
    - Parses JSON safely.
    - Merges `docs`, `jobs`, `presets`.
    - Sets `state.userId = userId`.
  - Add private helper `writeDocs` (defined outside `create`, takes the full state):
    - Serialises `{ docs: state.docs, jobs: state.jobs, presets: state.presets }`.
    - `localStorage.setItem('sira-docs-' + state.userId, json)` in try/catch.
    - On `QuotaExceededError`: `useDocumentStorage.setState({ error: true, message: 'Stockage local plein. Exportez vos documents.' })`.
  - Rewrite `save(doc)`:
    - Set `doc.updated = Date.now()`.
    - Upsert into `state.docs`.
    - Call `writeDocs(get())`.
    - Remove the entire CVDocument sync block (`client.models.CVDocument` calls).
    - Make synchronous — change return type from `Promise<void>` to `void`.
  - Rewrite `update(id, patch)`:
    - Keep existing undo/redo history logic intact.
    - Change the debounce callback to call `writeDocs(get())` directly instead of `get().save(latest)`.
  - Rewrite `remove(id)`: filter, call `writeDocs`, make synchronous.
  - Rewrite `saveJob(job)`: upsert, call `writeDocs`, make synchronous.
  - Rewrite `removeJob(id)`: filter, call `writeDocs`, make synchronous.
  - Rewrite `addPreset(preset)`:
    - Upsert into `state.presets`.
    - Call `writeDocs`.
    - Make synchronous — change return type from `Promise<void>` to `void`.
  - `savePreset` calls `addPreset` — remove `await` since it is now synchronous.
  - `hydrate()` becomes a no-op — remove the `useDocumentStorage.setState({ error: true })` call.
  - If `generateClient` from `aws-amplify/data` is no longer imported anywhere in the file after removing the Amplify calls, remove that import.
  - _Requirements: 1, 4_

- [x] 4. Restore routes and add per-user init in `src/App.tsx`; update `src/SourceSettings.tsx`
  - In `src/App.tsx`:
    - Add imports: `{ useCareer }` from `@client/career`, `{ useMemory }` from `@client/memory`, `{ useDocuments }` from `@client/documents`.
    - Add imports from `./DocumentStudio`: `{ DocumentsLibrary, DocumentEditor, JobsLibrary }`.
    - Add import from `./MemoryPages`: `{ OfferPage }`.
    - Inside the `AuthGate` component, add two `useEffect` hooks:
      1. When `session?.userId` changes to a truthy value, call `setUser` on all three stores.
      2. When `session` becomes `null`, call `reset()` on all three stores.
    - Replace routes in the router:
      - `/analyse` → `Component: OfferPage`
      - `/cv` → `element: <DocumentsLibrary type="resume" />`
      - `/cv/:id` → `element: <DocumentEditor type="resume" />`
      - `/lettres` → `element: <DocumentsLibrary type="letter" />`
      - `/lettres/:id` → `element: <DocumentEditor type="letter" />`
      - `/candidatures` → `element: <JobsLibrary />`
    - Remove the `ComingSoon` function if it is no longer referenced anywhere in the file.
    - All existing colours, `nav` entries, sidebar links, icon imports, and `Preferences`/`WorkspaceSettings` routing remain unchanged.
  - In `src/SourceSettings.tsx`:
    - Replace the "Bientôt disponible." paragraph body with two feature rows inside the existing section:
      - GitHub row: a `<div>` with a GitHub icon, the label "GitHub", and a `<Button disabled>` "Connecter" with a `<span className="text-xs text-muted">Bientôt disponible</span>` next to the button.
      - AI row: same pattern with a Sparkles or Zap icon, label "Analyse IA".
    - Keep the section wrapper, `<h2>` heading "Sources et IA", and all existing class names.
    - Import any needed icons from `lucide-react`.
  - Verify: `npm run build` must exit 0. Log the first error if it does not.
  - Run `git status` and print the output.
  - _Requirements: 1, 5, 6, 7_

## Notes

- Do NOT commit. The user explicitly requested no commits.
- Do NOT modify `src/auth.tsx`.
- Do NOT add new files.
- The `DocumentEditor` export name may differ in `src/DocumentStudio.tsx` — check the actual export names before importing.

