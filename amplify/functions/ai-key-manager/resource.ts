import { defineFunction } from '@aws-amplify/backend';

export const aiKeyManagerFn = defineFunction({
  name: 'ai-key-manager',
  entry: './handler.ts',
  timeoutSeconds: 15,
  memoryMB: 256,
  resourceGroupName: 'data',
});
