# A rebrancher

Ce document décrit les appels retirés des écrans depuis le commit `71baa4e`. Il ne prescrit aucun rebranchement sur Gen 2.

## `src/App.tsx`

Les écrans du commit `71baa4e` appelaient :

- `@client/documents` (`useDocuments`) et ses hydrations Amplify ;
- `@client/lib/amplifyClient` (`DATA_NOT_CONFIGURED_MESSAGE`, `isAuthConfigured`, `isDataConfigured`) ;
- l’authentification Amplify (`Authenticator`, `fetchUserAttributes`, `signOut`, attributs utilisateur) ;
- `useCareer.hydrate()` et les champs `email` / `userId` ;
- `useMemory.hydrate()` et les données `graphNodes` ;
- `useSourceVault.hydrate()` ;
- les sauvegardes asynchrones de carrière (`save` / `remove`) ;
- le réglage du compte et les états de chargement/erreur associés.

Les nouveaux écrans utilisent des stores locaux/simplifiés et n’appellent plus ces hydrations ni ces mutations.

## `src/AdminPage.tsx`

Le commit `71baa4e` appelait :

- `@client/lib/socialStubs` (`isSocialStub`) ;
- `useCareer` pour le nom, l’e-mail et l’identifiant utilisateur ;
- `useMemory` pour les notes et `graphNodes` ;
- les données de compte/acteur et les compteurs de compétences confirmées ;
- les politiques de fournisseurs filtrées hors stubs.

Les nouveaux écrans n’exposent plus ces appels.

## `src/MemoryPages.tsx`

Les écrans du commit `71baa4e` appelaient :

- `@client/lib/amplifyClient` ;
- `useMemory.graphNodes`, `graphEdges`, `validationItems`, `confirmValidationItem` et `rejectValidationItem` ;
- `skillRows(notes, reviews, graphNodes)` ;
- les mutations Amplify de diagnostic d’offre (`runDiagnostic` et historique `OfferDiagnostic`) ;
- les données de graphe mémoire et les opérations de confirmation/rejet ;
- le chargement/les erreurs des stores Amplify ;
- la suppression de compte via `deleteAccount` ;
- les champs utilisateur `career.email` / `career.userId`.

Les nouveaux écrans utilisent les vues locales de mémoire, les compétences dérivées des notes et un diagnostic démonstratif sans ces appels.

## `src/SourceSettings.tsx`

Les écrans du commit `71baa4e` appelaient :

- `@core/ai` pour les modèles et types de fournisseurs IA ;
- `@client/lib/amplifyClient` ;
- `isSocialStub` ;
- `useSourceVault.activeAIProvider`, `saveAIConfig`, `deleteAIKey` ;
- la configuration des clés API, base URL et modèle ;
- `connectGitHub` / OAuth GitHub ;
- les mutations de déconnexion GitHub ;
- les états de chargement/erreur des fournisseurs.

Les nouveaux écrans utilisent uniquement les connexions, politiques et imports locaux/simulés encore présents dans `useSourceVault`.

## `src/DocumentStudio.tsx`, `src/CvDesign.tsx` et `src/CvPaper.tsx`

Ces écrans appelaient déjà les modules actifs `@client/documents` et `@core/documentImport`. Depuis `71baa4e`, les appels retirés sont surtout liés à :

- l’hydratation Amplify des documents ;
- les messages d’erreur/synchronisation `useDocumentStorage` ;
- les opérations asynchrones de sauvegarde, duplication, correspondance de lettre et impression ;
- les données utilisateur enrichies (`career.email`), les appels serveur et les états de chargement associés.

Les nouveaux écrans conservent les fonctions de documents/import présentes dans `client/` et `core/`, mais sans réintroduire ces appels Gen 2.

## Point d’attention

Ne pas rebrancher les écrans actuels sur les stores ou APIs Gen 2 supprimés. Toute remise en fonction doit être décidée séparément contre les interfaces Gen 3 présentes dans `client/`, `core/`, `server/` et `amplify/`.
