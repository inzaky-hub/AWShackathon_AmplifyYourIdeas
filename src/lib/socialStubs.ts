/**
 * Stubs pour les réseaux sociaux (LinkedIn, Facebook, Instagram).
 * Aucun code de scraping actif, aucune requête HTTP vers ces plateformes.
 */
export type SocialStubProviderId = 'linkedin' | 'facebook' | 'instagram'

export interface SocialStubDescriptor {
  id: SocialStubProviderId
  displayName: string
  enabled: false
  mode: 'api' | 'scraper'
  implemented: false
  message: 'non implémenté'
}

export const SOCIAL_PROVIDER_STUBS: Record<SocialStubProviderId, SocialStubDescriptor> = {
  linkedin: {
    id: 'linkedin',
    displayName: 'LinkedIn',
    enabled: false,
    mode: 'api',
    implemented: false,
    message: 'non implémenté',
  },
  facebook: {
    id: 'facebook',
    displayName: 'Facebook',
    enabled: false,
    mode: 'api',
    implemented: false,
    message: 'non implémenté',
  },
  instagram: {
    id: 'instagram',
    displayName: 'Instagram',
    enabled: false,
    mode: 'api',
    implemented: false,
    message: 'non implémenté',
  },
}

export function isSocialStub(providerId: string): providerId is SocialStubProviderId {
  return providerId === 'linkedin' || providerId === 'facebook' || providerId === 'instagram'
}
