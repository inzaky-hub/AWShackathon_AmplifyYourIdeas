import { defineFunction } from '@aws-amplify/backend';

export const cvGeneratorFn = defineFunction({
  name: 'cv-generator',
  entry: './handler.ts',
  timeoutSeconds: 900, // 15 minutes — Puppeteer PDF generation
  memoryMB: 1024,
  resourceGroupName: 'data',
});
