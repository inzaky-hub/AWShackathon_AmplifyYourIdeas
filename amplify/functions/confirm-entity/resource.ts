import { defineFunction } from '@aws-amplify/backend';

export const confirmEntityFn = defineFunction({
  name: 'confirm-entity',
  entry: './handler.ts',
  environment: {
    // AMPLIFY_TABLE_NAMES is populated by Amplify at deploy time via addEnvironment()
    // The placeholder below is overridden in amplify/backend.ts
    AMPLIFY_TABLE_NAMES: '{}',
  },
  timeoutSeconds: 10,
  resourceGroupName: 'data',
});
