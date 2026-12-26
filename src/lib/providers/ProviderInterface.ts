/**
 * Provider interface — pluggable external data source adapters.
 *
 * Each provider must implement these three methods:
 *   - authenticate(): initiates OAuth or API key flow, returns a token
 *   - fetchData(token): retrieves data from the source
 *   - parse(raw): normalises into ValidationQueueItems ready for the VQ
 *
 * To add a new provider:
 *   1. Create a file `src/lib/providers/<name>.provider.ts`
 *   2. Implement the Provider interface
 *   3. Register it via ProviderRegistry.getInstance().register(new MyProvider())
 */

export type ProviderMode = 'api' | 'scraper';
export type ProviderState = 'active' | 'inactive';

export interface RawProviderItem {
  type: 'node' | 'vqItem';
  payload: Record<string, unknown>;
}

export interface RawProviderData {
  items: RawProviderItem[];
  metadata?: Record<string, unknown>;
}

export interface ParsedProviderData {
  vqItems: Array<{
    entityType: 'Technology' | 'Skill' | 'Client' | 'Date_Range' | 'Amount';
    value: string;
    confidence: number;
    sourceExcerpt: string;
  }>;
}

export interface Provider {
  /** Unique provider identifier — matches ProviderConfig.providerId in the DB */
  readonly id: string;
  /** Display name shown in the Admin panel */
  readonly displayName: string;
  /** Current operating mode */
  readonly mode: ProviderMode;
  /** Whether this provider is active (can be overridden by admin DB config) */
  readonly defaultState: ProviderState;

  /**
   * Initiates the authentication flow.
   * - API mode: exchanges an API key or OAuth code for an access token
   * - Scraper mode: validates user-supplied credentials
   * Returns an opaque token string passed to fetchData.
   */
  authenticate(): Promise<string>;

  /**
   * Fetches raw data from the external source using the token from authenticate().
   */
  fetchData(token: string): Promise<RawProviderData>;

  /**
   * Normalises raw provider data into ValidationQueueItems.
   */
  parse(raw: RawProviderData): ParsedProviderData;
}
