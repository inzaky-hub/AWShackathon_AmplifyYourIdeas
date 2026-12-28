/**
 * Vitest global setup: provide an in-memory localStorage shim for the node
 * test environment. Required because cvStore.ts accesses localStorage at
 * module evaluation time (outside of any try/catch).
 */
const store: Record<string, string> = {}

globalThis.localStorage = {
  getItem: (key: string) => store[key] ?? null,
  setItem: (key: string, value: string) => { store[key] = value },
  removeItem: (key: string) => { delete store[key] },
  clear: () => { for (const k in store) delete store[k] },
  get length() { return Object.keys(store).length },
  key: (index: number) => Object.keys(store)[index] ?? null,
} as Storage
