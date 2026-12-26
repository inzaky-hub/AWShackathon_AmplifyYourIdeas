import { defineFunction } from '@aws-amplify/backend';

export const githubProviderFn = defineFunction({
  name: 'github-provider',
  entry: './handler.ts',
  timeoutSeconds: 60,
  memoryMB: 256,
  environment: {
    // Set these in Amplify sandbox via: npx ampx sandbox secret set GITHUB_CLIENT_SECRET
    GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID ?? '',
    GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET ?? '',
  },
});
