# Design: LocalStorage Migration & Screen Restore

## Overview

This document describes the technical approach for migrating the three Zustand data stores from Amplify Gen 2
(currently non-functional because `isDataConfigured = false`) to browser localStorage, scoped per authenticated
user, and for restoring the CV/letter/jobs/offer screens.

Gen 3 auth (`src/auth.tsx`) is unchanged. No new files are created outside of the three client store files and
`src/App.tsx`.

---

## Architecture

### User-scoped storage keys

The Gen 3 session object exposes `session.userId` (a stable opaque string). Each store uses this as part of
its Zustand persist key:

```
sira-career-<userId>       ← useCareer
sira-memory-<userId>       ← useMemory
sira-docs-<userId>         ← useDocuments
```

Because Zustand `persist` requires the storage name to be a static string (evaluated at module load time, not
at runtime per-user), we use a different pattern: **a single localStorage entry per store that is rehydrated
lazily after auth**. Specifically:

1. Each store initialises with a default empty state and a fixed key (e.g. `sira-career`).
2. `AuthProvider` in `src/auth.tsx` already exposes `session.userId` via `useAuth()`.
3. A small `useEffect` in `App.tsx` (inside `AuthGate`) calls a new `useCareer.getState().setUser(userId)`,
   `useMemory.getState().setUser(userId)`, and `useDocuments.getState().setUser(userId)` once the session is
   known.
4. Each store's `setUser(userId)` method:
   - Reads the user-scoped JSON from `localStorage.getItem('sira-career-' + userId)` (or equivalent).
   - Merges it into the store state.
   - Saves a reference to the userId so future mutations write to `sira-career-<userId>`.
5. On mutation (`save`, `remove`, etc.), the store calls a small helper `persist(userId, key, state)` that
   writes `JSON.stringify(state)` to `localStorage.setItem('sira-<key>-<userId>', ...)`.

This avoids the Zustand `persist` middleware entirely (which does not support dynamic keys) and replaces it
with explicit read/write helpers — keeping the logic simple and auditable.

### useCareer changes

- Add `userId: string` field to store state (default `''`).
- Add `setUser(userId)` action: reads `sira-career-<userId>` from localStorage, merges `entries`, sets
  `userId`.
- `save(entry)`: upsert into `entries[]`, call `writeCareer(state)`. Remove `isDataConfigured` guard.
- `remove(id)`: filter from `entries[]`, call `writeCareer(state)`. Remove guard.
- Keep existing Zustand `persist` for `dark/name/target/order` under the old key `sira-ui-prefs-v2` (these
  are UI preferences, not user data — they can remain unscoped).
- `entries` are NOT added to the Zustand `persist` middleware; they are managed manually via `setUser` /
  `writeCareer`.

### useMemory changes

- Add `userId: string` field (default `''`).
- Add `setUser(userId)` action: reads `sira-memory-<userId>`, merges `notes`, `folders`, `reviews`.
- `save(note)`: upsert note, call `writeMemory(state)`. Remove `isDataConfigured` guard.
- `remove(id)`: filter, call `writeMemory`.
- `saveFolder`, `removeFolder`: update, call `writeMemory`.
- `review(note, skill, status)`: update `reviews`, call `writeMemory`.
- Existing Zustand `persist` key remains for `locale/email/sources/privateMode` (unscoped preferences).

### useDocuments changes

- Add `userId: string` field (default `''`).
- Add `setUser(userId)` action: reads `sira-docs-<userId>`, merges `docs`, `jobs`, `presets`.
- `save(doc)`: upsert, call `writeDocs`. Remove `isDataConfigured` guard.
- `update(id, patch)`: existing debounce, but debounce now calls `writeDocs` instead of `save` (which no
  longer needs to go async to Amplify).
- `remove(id)`: filter, call `writeDocs`. Remove guard.
- `saveJob`, `removeJob`: upsert/filter, call `writeDocs`. Remove guard.
- `addPreset`, `savePreset`: upsert, call `writeDocs`. Remove guard.
- `useDocumentStorage` error state: only set to `true` if `localStorage.setItem` throws (quota exceeded),
  never for missing Amplify config.
- No Zustand `persist` middleware needed; all persistence is manual via `setUser` / `writeDocs`.
- Remove the CVDocument sync block (the Amplify CVDocument.update call) from `save`.
- The `hydrate` method becomes a no-op (data is loaded via `setUser`).

### App.tsx — AuthGate

Add a `useEffect` inside `AuthGate` that fires once when `session` becomes available:

```tsx
useEffect(() => {
  if (!session?.userId) return
  useCareer.getState().setUser(session.userId)
  useMemory.getState().setUser(session.userId)
  useDocuments.getState().setUser(session.userId)
}, [session?.userId])
```

On sign-out, call `.reset()` on each store to clear in-memory state (the localStorage entries remain,
keyed by user ID, ready for next sign-in).

### App.tsx — Route restoration

Replace `ComingSoon` elements on these routes:

| Route | New component |
|---|---|
| `/cv` | `<DocumentsLibrary type="resume" />` |
| `/cv/:id` | `<DocumentEditor type="resume" />` |
| `/lettres` | `<DocumentsLibrary type="letter" />` |
| `/lettres/:id` | `<DocumentEditor type="letter" />` |
| `/candidatures` | `<JobsLibrary />` |
| `/analyse` | `<OfferPage />` |

All these components already exist in `src/DocumentStudio.tsx` and `src/MemoryPages.tsx`.

### SourceSettings / WorkspaceSettings — "Bientôt disponible"

The "Bientôt disponible" text in `src/SourceSettings.tsx` covers the entire Sources section. Replace it
with a real section that shows:

- GitHub connect: button with `disabled` state and a small "Bientôt disponible" badge next to it (not a
  full-page replacement).
- AI analysis: button with `disabled` state and the same badge.

The `WorkspaceSettings` function in `src/MemoryPages.tsx` renders `<SourceSettings />`. The component
stays in place; only its content changes.

---

## localStorage schema

```
sira-career-<userId>:
  { entries: Entry[] }

sira-memory-<userId>:
  { notes: Note[], folders: Folder[], reviews: Record<string, Review> }

sira-docs-<userId>:
  { docs: DocumentRecord[], jobs: Job[], presets: CvPreset[] }
```

These keys are written by each store's helper on every mutation. Reading happens once in `setUser`.

---

## Error handling

- `localStorage.setItem` can throw `QuotaExceededError`. Each write helper is wrapped in try/catch. On
  error, `useDocumentStorage.setState({ error: true, message: 'Stockage local plein. Exportez vos documents.' })`.
- Corrupt JSON in localStorage (e.g. from a previous schema): `JSON.parse` wrapped in try/catch; on error,
  silently start from empty state.

---

## Sign-out behaviour

`signOut` in `src/auth.tsx` already sets `session = null`. `AuthGate` re-renders and the redirect to
`/connexion` occurs. The `reset()` calls in `AuthGate` clear in-memory state so the next user starts clean.
