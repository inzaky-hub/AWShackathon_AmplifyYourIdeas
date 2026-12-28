import { defineAuth } from '@aws-amplify/backend';
import { authLoggerFn }      from '../functions/auth-logger/resource';
import { adminBootstrapFn }  from '../functions/admin-bootstrap/resource';

export const auth = defineAuth({
  loginWith: { email: true },
  multifactor: { mode: 'OPTIONAL', totp: true },
  userAttributes: { email: { required: true, mutable: true } },
  accountRecovery: 'EMAIL_ONLY',
  groups: ['Admin'],
  triggers: {
    postAuthentication: authLoggerFn,
    postConfirmation:   adminBootstrapFn,
  },
});
