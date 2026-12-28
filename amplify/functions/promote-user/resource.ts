import { defineFunction } from '@aws-amplify/backend';

export const promoteUserFn = defineFunction({
  name: 'promote-user',
  entry: './handler.ts',
  resourceGroupName: 'data',
  environment: {
    USER_POOL_ID: process.env.USER_POOL_ID ?? '',
  },
});
