/**
 * graphApi.ts
 *
 * Thin client helpers that wrap Amplify's generated AppSync client.
 * Import these instead of calling the client directly so callers never
 * have to handle GraphQL error arrays themselves.
 *
 * NOTE: The Amplify Gen 2 client types are only fully resolved after the
 * sandbox/deploy generates `amplify_outputs.json`.  To allow `tsc --noEmit`
 * to pass in a workspace that hasn't been sandboxed yet, the client is
 * typed as `ReturnType<typeof generateClient>` (the unparameterised form)
 * and each call uses a small typed wrapper that is safe at runtime.
 */

// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore — Schema type only resolves after sandbox generates outputs
import { generateClient } from 'aws-amplify/data';

// The generated schema type — only exists after `npx ampx sandbox` runs.
// We use `unknown` here so this file compiles without the sandbox artefacts.
// At runtime the actual typed schema is in effect.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyClient = ReturnType<typeof generateClient<any>>;

// Singleton — one client instance per module load.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const _client = generateClient<any>() as AnyClient;

/** Exposed for components that need direct access (e.g. subscriptions). */
export const client = _client;

// ── Validation Queue ─────────────────────────────────────────────

/**
 * Confirm a VQ entity, optionally with an edited value.
 * Runs the DynamoDB transaction (delete VQ item + create GraphNode) atomically.
 * Returns the newly created GraphNode.
 */
export async function confirmEntity(id: string, editedValue?: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const result = await (_client as any).mutations.confirmEntity({ id, editedValue });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if ((result as any).errors?.length) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    throw new Error((result as any).errors.map((e: any) => e.message).join(', '));
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (result as any).data as Record<string, unknown> | null;
}

/**
 * Reject a VQ item — simple status update, no graph write needed.
 */
export async function rejectEntity(id: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const result = await (_client as any).models.ValidationQueueItem.update({
    id,
    status: 'rejected',
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if ((result as any).errors?.length) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    throw new Error((result as any).errors.map((e: any) => e.message).join(', '));
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (result as any).data as Record<string, unknown> | null;
}

/**
 * List all pending VQ items owned by the current user.
 */
export async function listValidationQueue() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const result = await (_client as any).models.ValidationQueueItem.list({
    filter: { status: { eq: 'pending' } },
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if ((result as any).errors?.length) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    throw new Error((result as any).errors[0].message);
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (result as any).data as unknown[];
}

// ── Knowledge Graph ──────────────────────────────────────────────

/**
 * List all graph nodes owned by the current user.
 */
export async function listGraphNodes() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const result = await (_client as any).models.GraphNode.list();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if ((result as any).errors?.length) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    throw new Error((result as any).errors[0].message);
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (result as any).data as unknown[];
}

/**
 * List all graph edges owned by the current user.
 */
export async function listGraphEdges() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const result = await (_client as any).models.GraphEdge.list();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if ((result as any).errors?.length) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    throw new Error((result as any).errors[0].message);
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (result as any).data as unknown[];
}
