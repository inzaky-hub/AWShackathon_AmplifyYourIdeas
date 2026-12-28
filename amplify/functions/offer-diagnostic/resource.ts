import { defineFunction } from '@aws-amplify/backend';

export const offerDiagnosticFn = defineFunction({
  name: 'offer-diagnostic',
  entry: './handler.ts',
  timeoutSeconds: 30,
  memoryMB: 256,
  resourceGroupName: 'data',
});
