import { defineFunction } from '@aws-amplify/backend';

export const accountDeletionFn = defineFunction({
  name: 'account-deletion',
  entry: './handler.ts',
  timeoutSeconds: 30,
  resourceGroupName: 'data',
});
