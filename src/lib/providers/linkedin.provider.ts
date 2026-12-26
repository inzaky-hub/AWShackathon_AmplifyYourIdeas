/**
 * LinkedIn Provider — INACTIVE in MVP.
 *
 * The interface scaffolding is here so the slot appears in the Admin panel
 * and the registry discovers it automatically. No scraper logic is implemented.
 *
 * To activate: implement fetchData() and set defaultState = 'active' after
 * verifying compliance with LinkedIn's Terms of Service.
 */
import { ProviderRegistry } from './ProviderRegistry';
import type { Provider, RawProviderData, ParsedProviderData } from './ProviderInterface';

class LinkedInProvider implements Provider {
  readonly id = 'linkedin';
  readonly displayName = 'LinkedIn';
  readonly mode = 'scraper' as const;
  readonly defaultState = 'inactive' as const;

  async authenticate(): Promise<string> {
    throw new Error('LinkedIn provider is not active. Enable it in the Admin panel.');
  }

  async fetchData(_token: string): Promise<RawProviderData> {
    throw new Error('LinkedIn provider is not active.');
  }

  parse(_raw: RawProviderData): ParsedProviderData {
    return { vqItems: [] };
  }
}

// Auto-register on import
ProviderRegistry.getInstance().register(new LinkedInProvider());
