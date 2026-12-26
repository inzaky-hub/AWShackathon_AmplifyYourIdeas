import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { data } from './data/resource';
import { storage } from './storage/resource';
import { zipParserFn } from './functions/zip-parser/resource';
import { offerDiagnosticFn } from './functions/offer-diagnostic/resource';
import { githubProviderFn } from './functions/github-provider/resource';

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
});

// Grant zip-parser access to relevant resources
backend.zipParserFn.resources.lambda.addEnvironment('TABLE_NAME', 'SiraMain');
backend.zipParserFn.resources.lambda.addEnvironment('EXTRACTION_ENGINE_FN', 'extraction-engine');

// Grant github-provider access to DynamoDB
backend.githubProviderFn.resources.lambda.addEnvironment('TABLE_NAME', 'SiraMain');