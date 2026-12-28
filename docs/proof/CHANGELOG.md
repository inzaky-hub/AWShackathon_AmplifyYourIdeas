# Proof Log

## [2026-12-28 14:29 UTC] Promotion administrateur Cognito

- Promotion AWS CLI réussie pour un utilisateur Cognito au groupe `Admin`.
- Vérification réalisée avec `admin-list-groups-for-user`.
- Identifiants personnels et AWS masqués pour éviter leur publication dans Git.
- Log complet anonymisé : [admin-bootstrap.log](admin-bootstrap.log)

## [2026-12-28 13:42 UTC] Succès sandbox Amplify après correction Admin

- Cause initiale : `[CloudFormationDeploymentError]` sur la stack racine `amplify-awshackathonamplifyyourideas-mamad-sandbox-94e363a502`, avec état final `UPDATE_ROLLBACK_COMPLETE`.
- Diagnostic exact : dépendance circulaire dans la stack imbriquée `auth179371D7` impliquant le groupe Cognito `Admin`, les rôles, le User Pool, les Lambda triggers et leurs politiques IAM.
- Raison structurante : la politique du trigger `admin-bootstrap` référençait directement l'ARN du User Pool déjà construit par la même stack `auth`, créant une boucle avec le trigger Cognito.
- Correction appliquée dans `amplify/backend.ts` : ARN Cognito IAM du trigger `admin-bootstrap` rendu indépendant de la référence CloudFormation directe au User Pool via un ARN `userpool/*` avec région/comptes synthétisés.
- Vérifié : toutes les Lambdas ont conservé leur `resourceGroupName` requis (`auth` pour les triggers Cognito, `data` pour les fonctions utilisant Data/Cognito promotion).
- Fichiers corrigés :
  - `amplify/backend.ts`
- Vérifications backend :
  - `npx tsc --noEmit` → OK.
  - `npx tsc -p amplify/tsconfig.json --noEmit` → OK.
- Exécution réussie :
  - `npx ampx sandbox --profile sira`
  - `Deployment completed in 128.035 seconds`
  - AppSync API endpoint : `https://a4ul7vpqszelniidvcs6hroule.appsync-api.eu-central-1.amazonaws.com/graphql`
  - `File written: amplify_outputs.json`
- Log complet : [sandbox-success.log](sandbox-success.log)
- Skill aws-amplify utilisé dans cette session : OUI
- `amplify_outputs.json` : non modifié manuellement. Il a été réécrit par Amplify pendant la sandbox réussie.

## [2026-12-28] Bootstrap administrateur Cognito

- Skill utilisé : `aws-amplify` v3 (Gen 2), chargé depuis le catalogue Amplify Core pour appliquer les règles Cognito, Lambda, Data et sandbox.
- Fichiers backend modifiés :
  - `amplify/auth/resource.ts` → groupe Cognito `Admin` et déclencheur `postConfirmation: adminBootstrapFn`.
  - `amplify/functions/admin-bootstrap/resource.ts` → Lambda d’initialisation des administrateurs avec `resourceGroupName: 'auth'` et variable `ADMIN_EMAILS`.
  - `amplify/functions/admin-bootstrap/handler.ts` → ajoute l’utilisateur au groupe `Admin` lorsque son email appartient à `ADMIN_EMAILS`.
  - `amplify/data/resource.ts` → mutation `promoteUserToAdmin(email: String!)` protégée par `allow.group('Admin')`; `ProviderConfig` reste restreint au groupe `Admin`.
  - `amplify/functions/promote-user/resource.ts` → Lambda de promotion avec `resourceGroupName: 'data'`.
  - `amplify/functions/promote-user/handler.ts` → recherche l’utilisateur par email puis appelle Cognito `AdminAddUserToGroup`.
  - `amplify/backend.ts` → enregistrement des deux fonctions, variable `ADMIN_EMAILS`, variable `USER_POOL_ID` et politiques IAM Cognito minimales.
- Contrôle d’accès :
  - Le `postConfirmation` s’exécute uniquement pour les emails configurés dans `ADMIN_EMAILS`.
  - La mutation de promotion est autorisée uniquement aux membres du groupe Cognito `Admin`.
- Vérifications :
  - `npx tsc --noEmit` → OK (code 0).
  - `npx ampx sandbox --profile sira` exécuté avec succès jusqu’à la synthèse/type-check, puis arrêté sur `[MultipleSandboxInstancesError]` : une autre instance CLI (PID 8096) détenait le verrou CDK du dossier `.amplify\artifacts\cdk.out`.
  - `amplify_outputs.json` n’a pas été confirmé comme réécrit par cette exécution; aucun écrasement manuel de ce fichier.
  - Aucun déploiement distinct `npx ampx deploy` lancé.
- -> Succès confirmé dans l'entrée [2026-12-28 13:42 UTC] après correction de la dépendance circulaire dans `amplify/backend.ts`.

## [2026-12-28] Abstraction IA, imports LinkedIn et contrôle Admin frontend

- Skill aws-amplify utilisé dans cette session : OUI (skill lu et utilisé pour les vérifications TypeScript et l'architecture).

- Fichiers frontend modifiés :
  - `src/lib/ai/types.ts` → preset Google AI Studio ajouté à l’adaptateur OpenAI-compatible.
  - `src/lib/adminAuth.ts` → nouveau contrôle du groupe Cognito `Admin` via `fetchUserAttributes()` et `fetchAuthSession()`.
  - `src/App.tsx` → lien Administration masqué hors groupe Admin, redirection de `/admin` vers `/notes` avec message « Accès refusé », alias `/notes`.
  - `src/SourceSettings.tsx` → UI à clé API uniquement, fournisseur OpenAI-compatible étendu à Google AI Studio, carte « Import export LinkedIn (ZIP) ».
  - `src/sourceVault.ts` → fournisseur LinkedIn officiel ajouté au pipeline d’import IA; lecture ZIP via JSZip.
  - `package.json`, `package-lock.json` → dépendance `jszip` ajoutée.
- Décisions IA :
  - Deux chemins d’exécution principaux : `openai-compatible` (baseUrl + apiKey) et `bedrock` (IAM, sans clé API).
  - Les clés API restent saisies par l’utilisateur et sont enregistrées via la mutation KMS/DynamoDB existante `saveAIProviderKey`; elles ne sont jamais mises en dur ni retournées au client.
  - Aucun login OAuth ChatGPT/Claude n’est proposé.
  - Fallback déterministe conservé si aucun provider actif ou si le provider échoue.
- Fournisseurs sociaux :
  - GitHub : `enabled=true`, `mode='api'`, implémenté via la mutation Amplify existante.
  - LinkedIn, Facebook, Instagram : stubs `enabled=false`, `mode='api'`, message « non implémenté », aucun scraping actif ni requête HTTP vers ces plateformes.
  - L’import officiel LinkedIn ZIP est un chemin d’import local; il n’effectue aucune connexion OAuth ni requête LinkedIn.
- Contrôle Admin :
  - Implémenté côté frontend uniquement.
  - Absence du groupe Cognito `Admin`, erreur de session ou groupe non chargé : accès refusé sans plantage.
- Vérifications :
  - `npx tsc --noEmit` → OK (code 0).
  - `npx ampx sandbox` non lancé.
  - `npx ampx deploy` non lancé.
- Fichiers backend/résultats non modifiés : `amplify/`, `amplify_outputs.json`.

## [2026-12-28 11:25 UTC] Correction dépendance circulaire CloudFormation

- Erreur rencontrée : `CloudformationStackCircularDependencyError` (`[storage0EC3F24A, auth179371D7, data7552DF31, function1351588B]`)
- Fichiers modifiés :
  - `amplify/functions/account-deletion/resource.ts` → `resourceGroupName: 'data'`
  - `amplify/functions/auth-logger/resource.ts` → `resourceGroupName: 'auth'`
  - `amplify/functions/confirm-entity/resource.ts` → `resourceGroupName: 'data'`
  - `amplify/functions/cv-generator/resource.ts` → `resourceGroupName: 'data'`
  - `amplify/functions/github-provider/resource.ts` → `resourceGroupName: 'data'`
  - `amplify/functions/offer-diagnostic/resource.ts` → `resourceGroupName: 'data'`
  - `amplify/functions/zip-parser/resource.ts` → `resourceGroupName: 'data'`
- Raison : les fonctions Lambda étaient déployées dans une stack dédiée (`function1351588B`), ce qui créait un cycle entre `auth`, `storage`, `data` et `function` (`auth` → `function` via `auth-logger`, `data` → `function` via les mutations GraphQL `confirmEntity`, `runDiagnostic`, `connectGitHub`/`disconnectGitHub`, `exportCV`, `deleteAccount`, et `function` → `storage`/`auth` via les permissions S3/Cognito dans `amplify/backend.ts`). En rattachant `auth-logger` au groupe `'auth'` et les fonctions liées à Data/DynamoDB au groupe `'data'`, le graphe de dépendances devient acyclique (`data → storage → auth`).
- Note : `amplify/functions/extraction-engine/` et `amplify/functions/ocr-processor/` ne possèdent pas de fichier `resource.ts` (uniquement `handler.ts`).
- Commande de vérification :
  - `npx tsc --noEmit` → OK (code 0, 0 erreur)
  - `npx tsc -p amplify/tsconfig.json --noEmit` → OK (code 0, 0 erreur)
- Commandes non exécutées volontairement : `npx ampx sandbox` et `npx ampx deploy` (laissées à exécuter dans Kiro).
- Fichier non modifié : `amplify_outputs.json`.
- Skill Amplify utilisé par Antigravity dans cette session : NON (skill aws-amplify non disponible dans cet environnement)
