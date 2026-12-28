import { defineFunction } from '@aws-amplify/backend'

export const authLoggerFn = defineFunction({
  name: 'auth-logger',
  entry: './handler.ts',
  resourceGroupName: 'auth',
})
