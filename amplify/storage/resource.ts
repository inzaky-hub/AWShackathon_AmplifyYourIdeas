import { defineStorage } from '@aws-amplify/backend';

export const storage = defineStorage({
  name: 'siraUploads',
  access: (allow) => ({
    'proofs/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
    ],
    'exports/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
    ],
    'pdfs/{entity_id}/*': [
      allow.entity('identity').to(['read', 'write', 'delete']),
    ],
  }),
});
