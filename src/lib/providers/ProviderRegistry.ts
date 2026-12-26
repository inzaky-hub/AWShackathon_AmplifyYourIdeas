import type { Provider, ProviderState } from './ProviderInterface';

interface ProviderEntry {
  provider: Provider;
  /** Runtime state — can be overridden by admin DB config */
  state: ProviderState;
}

/**
 * ProviderRegistry — singleton that holds all registered providers.
 *
 * Usage:
 *   ProviderRegistry.getInstance().register(new GitHubProvider())
 *   const active = ProviderRegistry.getInstance().getActive()
 *
 * Auto-discovery pattern:
 *   Import all *.provider.ts files at app bootstrap and they self-register.
 *   No other module needs to change when a new provider is added.
 */
export class ProviderRegistry {
  private static _instance: ProviderRegistry | null = null;
  private readonly _providers: Map<string, ProviderEntry> = new Map();

  private constructor() {}

  static getInstance(): ProviderRegistry {
    if (!ProviderRegistry._instance) {
      ProviderRegistry._instance = new ProviderRegistry();
    }
    return ProviderRegistry._instance;
  }

  /**
   * Register a provider. Called by each provider module at import time.
   * If the provider is already registered, the call is a no-op.
   */
  register(provider: Provider): void {
    if (this._providers.has(provider.id)) return;
    this._providers.set(provider.id, {
      provider,
      state: provider.defaultState,
    });
  }

  /**
   * Override the runtime state of a provider (admin toggle).
   */
  setState(providerId: string, state: ProviderState): void {
    const entry = this._providers.get(providerId);
    if (!entry) throw new Error(`Provider "${providerId}" is not registered`);
    entry.state = state;
  }

  /**
   * Returns all currently active providers.
   */
  getActive(): Provider[] {
    return Array.from(this._providers.values())
      .filter(e => e.state === 'active')
      .map(e => e.provider);
  }

  /**
   * Returns all registered providers with their current state (for Admin panel).
   */
  getAll(): Array<{ provider: Provider; state: ProviderState }> {
    return Array.from(this._providers.values()).map(e => ({
      provider: e.provider,
      state: e.state,
    }));
  }

  /**
   * Get a single provider by ID, or null if not found / inactive.
   */
  get(providerId: string): Provider | null {
    const entry = this._providers.get(providerId);
    if (!entry || entry.state !== 'active') return null;
    return entry.provider;
  }

  /** Reset for testing */
  static _reset(): void {
    ProviderRegistry._instance = null;
  }
}
