// Auto-discovery: importing this file registers all providers.
// Add new provider imports here — no other changes required.
export { ProviderRegistry } from './ProviderRegistry';
export type { Provider, ProviderMode, ProviderState, ParsedProviderData, RawProviderData } from './ProviderInterface';

// Inactive slots (MVP) — registered so Admin panel can display them
import './linkedin.provider';
import './credyl.provider';

// GitHub is registered separately via GitHubProvider (imported in settings/connect flows)
