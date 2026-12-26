/**
 * Credyl Provider — INACTIVE in MVP.
 *
 * Placeholder slot for Credyl social network integration.
 * No scraper or API logic implemented — activation requires admin toggle.
 */
import { ProviderRegistry } from './ProviderRegistry';
import type { Provider, RawProviderData, ParsedProviderData } from './ProviderInterface';

class CredylProvider implements Provider {
  readonly id = 'credyl';
  readonly displayName = 'Credyl';
  readonly mode = 'scraper' as const;
  readonly defaultState = 'inactive' as const;

  async authenticate(): Promise<string> {
    throw new Error('Credyl provider is not active. Enable it in the Admin panel.');
  }

  async fetchData(_token: string): Promise<RawProviderData> {
    throw new Error('Credyl provider is not active.');
  }

  parse(_raw: RawProviderData): ParsedProviderData {
    return { vqItems: [] };
  }
}

ProviderRegistry.getInstance().register(new CredylProvider());
