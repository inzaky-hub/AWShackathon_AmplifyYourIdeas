import { defineBackend } from '@aws-amplify/backend';
import { RemovalPolicy } from 'aws-cdk-lib';
import * as logs from 'aws-cdk-lib/aws-logs';
import { PolicyStatement, Effect } from 'aws-cdk-lib/aws-iam';
import * as kms from 'aws-cdk-lib/aws-kms';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { storage } from './storage/resource';
import { zipParserFn } from './functions/zip-parser/resource';
import { offerDiagnosticFn } from './functions/offer-diagnostic/resource';
import { githubProviderFn } from './functions/github-provider/resource';
import { cvGeneratorFn } from './functions/cv-generator/resource';
import { authLoggerFn } from './functions/auth-logger/resource';
import { accountDeletionFn } from './functions/account-deletion/resource';
import { aiKeyManagerFn } from './functions/ai-key-manager/resource';
import { adminBootstrapFn } from './functions/admin-bootstrap/resource';
import { promoteUserFn } from './functions/promote-user/resource';

/**
 * Sira backend — eu-central-1 (Frankfurt)
 *
 * DynamoDB access patterns (documented here, tables managed by Amplify Gen 2):
 *   Get user proof list        -> Proof.listProofsByOwner (GSI: owner + createdAt)
 *   Get validation queue       -> ValidationQueueItem.listByOwner + filter status=pending
 *   Get nodes by type          -> GraphNode.listByOwner + filter type
 *   Get current CV             -> CVDocument.getByOwner (single record per user)
 *   List CV versions           -> CVVersion.listByOwner (sorted by createdAt)
 *   Get provider configs       -> ProviderConfig.list (authenticated read)
 */
export const backend = defineBackend({
  auth,
  data,
  storage,
  offerDiagnosticFn,
  zipParserFn,
  githubProviderFn,
  cvGeneratorFn,
  authLoggerFn,
  accountDeletionFn,
  aiKeyManagerFn,
  adminBootstrapFn,
  promoteUserFn,
});

// Helper: cast IFunction to concrete Function to access addEnvironment
// (Amplify Gen 2 types FunctionResources.lambda as IFunction; at runtime it
//  is always a concrete aws_lambda.Function that supports addEnvironment.)
function asLambdaFn(fn: lambda.IFunction): lambda.Function {
  return fn as unknown as lambda.Function;
}

// Grant zip-parser access to relevant resources
asLambdaFn(backend.zipParserFn.resources.lambda).addEnvironment('TABLE_NAME', 'SiraMain');
asLambdaFn(backend.zipParserFn.resources.lambda).addEnvironment('EXTRACTION_ENGINE_FN', 'extraction-engine');

// Grant github-provider access to DynamoDB
asLambdaFn(backend.githubProviderFn.resources.lambda).addEnvironment('TABLE_NAME', 'SiraMain');

// Create a Customer-Managed Key (CMK) for encrypting GitHub OAuth tokens at rest
// IFunction extends IResource which has .stack
const githubStack = backend.githubProviderFn.resources.lambda.stack;
const cmk = new kms.Key(githubStack, 'SiraTokenCMK', {
  enableKeyRotation: true,
  description: 'CMK for encrypting GitHub OAuth tokens',
  removalPolicy: RemovalPolicy.RETAIN,
});

// Pass the CMK ARN into the Lambda environment
asLambdaFn(backend.githubProviderFn.resources.lambda).addEnvironment('CMK_ARN', cmk.keyArn);

// Grant the Lambda role kms:Encrypt and kms:Decrypt on this specific key
backend.githubProviderFn.resources.lambda.addToRolePolicy(new PolicyStatement({
  effect: Effect.ALLOW,
  actions: ['kms:Encrypt', 'kms:Decrypt'],
  resources: [cmk.keyArn],
}));

// ── AI Provider Layer: KMS + DynamoDB + Bedrock grants (all in 'data' stack) ──
const aiTableArn = `arn:aws:dynamodb:${githubStack.region}:${githubStack.account}:table/SiraMain`;

// ai-key-manager: encrypt & store user AI API keys (never plaintext, never logged)
asLambdaFn(backend.aiKeyManagerFn.resources.lambda).addEnvironment('TABLE_NAME', 'SiraMain');
asLambdaFn(backend.aiKeyManagerFn.resources.lambda).addEnvironment('CMK_ARN', cmk.keyArn);
backend.aiKeyManagerFn.resources.lambda.addToRolePolicy(new PolicyStatement({
  effect: Effect.ALLOW,
  actions: ['kms:Encrypt', 'kms:Decrypt'],
  resources: [cmk.keyArn],
}));
backend.aiKeyManagerFn.resources.lambda.addToRolePolicy(new PolicyStatement({
  effect: Effect.ALLOW,
  actions: ['dynamodb:PutItem', 'dynamodb:DeleteItem', 'dynamodb:GetItem'],
  resources: [aiTableArn],
}));

// offer-diagnostic & cv-generator: read/decrypt user AI config + invoke Bedrock (fallback deterministic)
for (const aiConsumer of [backend.offerDiagnosticFn.resources.lambda, backend.cvGeneratorFn.resources.lambda]) {
  asLambdaFn(aiConsumer).addEnvironment('TABLE_NAME', 'SiraMain');
  asLambdaFn(aiConsumer).addEnvironment('CMK_ARN', cmk.keyArn);
  aiConsumer.addToRolePolicy(new PolicyStatement({
    effect: Effect.ALLOW,
    actions: ['kms:Decrypt'],
    resources: [cmk.keyArn],
  }));
  aiConsumer.addToRolePolicy(new PolicyStatement({
    effect: Effect.ALLOW,
    actions: ['dynamodb:GetItem'],
    resources: [aiTableArn],
  }));
  aiConsumer.addToRolePolicy(new PolicyStatement({
    effect: Effect.ALLOW,
    actions: ['bedrock:InvokeModel'],
    resources: [`arn:aws:bedrock:${githubStack.region}::foundation-model/*`],
  }));
}

// Grant cv-generator access to the uploads bucket
asLambdaFn(backend.cvGeneratorFn.resources.lambda).addEnvironment(
  'STORAGE_BUCKET_NAME',
  backend.storage.resources.bucket.bucketName,
);

// Set CloudWatch log group retention to 90 days for the auth-logger Lambda
const authLoggerStack = backend.authLoggerFn.resources.lambda.stack;
new logs.LogGroup(authLoggerStack, 'AuthLoggerLogGroup', {
  logGroupName: `/aws/lambda/${backend.authLoggerFn.resources.lambda.functionName}`,
  retention: logs.RetentionDays.THREE_MONTHS,
  removalPolicy: RemovalPolicy.RETAIN,
});

// ── account-deletion: environment & IAM grants ────────────────────────────────

const deletionStack = backend.accountDeletionFn.resources.lambda.stack;

// Environment variables
asLambdaFn(backend.accountDeletionFn.resources.lambda).addEnvironment('TABLE_NAME', 'SiraMain');
asLambdaFn(backend.accountDeletionFn.resources.lambda).addEnvironment(
  'STORAGE_BUCKET_NAME',
  backend.storage.resources.bucket.bucketName,
);
asLambdaFn(backend.accountDeletionFn.resources.lambda).addEnvironment(
  'USER_POOL_ID',
  backend.auth.resources.userPool.userPoolId,
);

// ── Admin bootstrap & promotion ─────────────────────────────────────────────
asLambdaFn(backend.adminBootstrapFn.resources.lambda).addEnvironment(
  'ADMIN_EMAILS',
  process.env.ADMIN_EMAILS ?? '',
);
backend.adminBootstrapFn.resources.lambda.addToRolePolicy(new PolicyStatement({
  effect: Effect.ALLOW,
  actions: ['cognito-idp:AdminAddUserToGroup'],
  resources: [
    `arn:aws:cognito-idp:${backend.adminBootstrapFn.resources.lambda.stack.region}:${backend.adminBootstrapFn.resources.lambda.stack.account}:userpool/*`,
  ],
}));

asLambdaFn(backend.promoteUserFn.resources.lambda).addEnvironment(
  'USER_POOL_ID',
  backend.auth.resources.userPool.userPoolId,
);
backend.promoteUserFn.resources.lambda.addToRolePolicy(new PolicyStatement({
  effect: Effect.ALLOW,
  actions: ['cognito-idp:ListUsers', 'cognito-idp:AdminGetUser', 'cognito-idp:AdminAddUserToGroup'],
  resources: [backend.auth.resources.userPool.userPoolArn],
}));

// DynamoDB: query and batch-delete on SiraMain table and its GSI
const siraTableArn = `arn:aws:dynamodb:${deletionStack.region}:${deletionStack.account}:table/SiraMain`;
backend.accountDeletionFn.resources.lambda.addToRolePolicy(new PolicyStatement({
  effect: Effect.ALLOW,
  actions: ['dynamodb:Query', 'dynamodb:BatchWriteItem'],
  resources: [
    siraTableArn,
    `${siraTableArn}/index/*`,  // covers GSI1 and all other indices
  ],
}));

// S3: list bucket and delete objects in sira-uploads
backend.accountDeletionFn.resources.lambda.addToRolePolicy(new PolicyStatement({
  effect: Effect.ALLOW,
  actions: ['s3:ListBucket', 's3:DeleteObject'],
  resources: [
    backend.storage.resources.bucket.bucketArn,
    `${backend.storage.resources.bucket.bucketArn}/*`,
  ],
}));

// Cognito: delete user from the user pool
backend.accountDeletionFn.resources.lambda.addToRolePolicy(new PolicyStatement({
  effect: Effect.ALLOW,
  actions: ['cognito-idp:AdminDeleteUser'],
  resources: [backend.auth.resources.userPool.userPoolArn],
}));
