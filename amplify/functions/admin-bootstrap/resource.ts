import { defineFunction } from '@aws-amplify/backend';

export const adminBootstrapFn = defineFunction({
  name: 'admin-bootstrap',
  entry: './handler.ts',
  resourceGroupName: 'auth',
  environment: {
    ADMIN_EMAILS: process.env.ADMIN_EMAILS ?? '',
  },
});
