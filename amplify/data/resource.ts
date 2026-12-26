import { type ClientSchema, a, defineData } from '@aws-amplify/backend';

// Minimal schema placeholder — expanded fully in Task 6
const schema = a.schema({
  Proof: a
    .model({
      type: a.string().required(),
      title: a.string().required(),
      status: a.string().required(),
      extractedText: a.string(),
      s3Key: a.string(),
    })
    .authorization((allow) => [allow.owner()]),
});

export type Schema = typeof schema;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: 'userPool',
  },
});
