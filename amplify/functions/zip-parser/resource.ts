import { defineFunction } from '@aws-amplify/backend';

export const zipParserFn = defineFunction({
  name: 'zip-parser',
  entry: './handler.ts',
  timeoutSeconds: 60,
  memoryMB: 512,
  resourceGroupName: 'data',
});
