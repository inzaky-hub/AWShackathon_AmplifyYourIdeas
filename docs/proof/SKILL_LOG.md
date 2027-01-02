# Skill log

## 2026-12-31

- **Tâche** : initialisation locale du backend Amplify Gen 3 et démarrage du backend local avec le serveur Vite, sans migration ni rebranchement d'écran.
- **Références du skill `aws-amplify` lues** :
  - `references/backend-local-setup.md`
  - `references/backend-local-run.md`
  - `references/backend-local-dev-server.md`
- **Commande** : `aws amplifygen3 local init --type fullstack`
  - **Résultat réel** : succès (`ok: true`), fichier `amplify.jsonc` créé, SDK client Gen 3 installé, type `fullstack`.
- **Commande** : `aws amplifygen3 local run`
  - **Résultat réel** : succès. Backend local démarré sur `http://localhost:3001`, console locale sur `http://localhost:54323`, Mailpit sur `http://localhost:8025`, serveur Vite sur `http://localhost:5173`.
  - Le nom d'application enregistré contient des majuscules et a produit un avertissement de validité ; aucune correction forcée ni reconfiguration n'a été appliquée.
  - L'initialisation a installé les SDK locaux de backend, d'authentification, PostgREST et base de données.
- **Commande** : `aws amplifygen3 local status`
  - **Résultat réel** : `local: running`; services `gateway`, `db` et `auth` en état `healthy`; Mailpit en état `running`.
- **Vérification** : préflight CORS `OPTIONS` depuis `http://localhost:5173` vers `http://localhost:3001/auth/get-session`
  - **Résultat réel** : HTTP `200`, `access-control-allow-origin: http://localhost:5173`.
- **Vérification** : requête HTTP vers `http://localhost:5173/`
  - **Résultat réel** : HTTP `200`.
- **Limites appliquées** : aucune migration écrite, aucun écran rebranché, aucun déploiement effectué, aucun `--force`, aucune suppression effectuée.

## 2027-01-02

- **Tâche** : correction du nom d'application Gen 3, déplacement des fichiers de corrélation, application locale de la migration, puis preuve d'isolation RLS entre deux utilisateurs temporaires.
- **Références du skill `aws-amplify` lues** :
  - `references/backend-local-run.md`
  - `references/backend-local-dev-server.md`
  - `references/backend-migrations-create.md`
  - `references/backend-migrations-applied.md`
  - `references/backend-auth-grants-rls.md`
  - `references/backend-auth-users.md`
  - `references/backend-auth-data-api.md`
- **Modification** : `amplify.jsonc`
  - Remplacement de `name` et `appName` par `sira`.
- **Commande** : `aws amplifygen3 local run`
  - **Résultat réel** : le backend a détecté `amplify.jsonc changed` et a redémarré avec la configuration mise à jour. Le backend local est resté sur `http://localhost:3001` et le serveur Vite sur `http://localhost:5173`.
  - Lors du premier redémarrage, Vite a ensuite échoué avec `EBUSY` sur le fichier SQL encore situé à la racine. Le fichier a été déplacé dans `migrations/`, puis le démarrage a été relancé.
- **Déplacements** :
  - `20261231000000_correlation.sql` → `migrations/20261231000000_correlation.sql`
  - `correlation.ts` → `core/correlation.ts`
- **Commande** : `aws amplifygen3 local migration apply`
  - **Résultat réel** : succès (`ok: true`), `applied: 1`, `skipped: 0`, `total: 1`.
- **Commande** : `aws amplifygen3 local status`
  - **Résultat réel** : backend `running`; `gateway`, `db` et `auth` en état `healthy`.
- **Preuve RLS/Data API** :
  - Création de deux utilisateurs locaux temporaires, authentification séparée de chacun et récupération de JWT propres.
  - L'utilisateur A a créé une ligne `evidence`.
  - Avec le JWT de l'utilisateur B :
    - lecture filtrée sur la ligne A : résultat `[]` ;
    - modification filtrée sur la ligne A : résultat `[]` ;
    - suppression filtrée sur la ligne A : résultat `[]`.
  - Avec le JWT de l'utilisateur A : la ligne créée est toujours lisible et conserve son contenu initial.
  - Les deux utilisateurs temporaires ont ensuite été supprimés.
- **Limites appliquées** : aucune migration supplémentaire, aucun écran rebranché, aucun déploiement, aucun `--force`, aucune suppression de données applicatives hors nettoyage des utilisateurs temporaires.

## 2027-01-02

- **Tâche** : remplacement de l'authentification Amplify Gen 2 côté navigateur par une authentification Amplify Gen 3 par e-mail et mot de passe, avec inscription nom/prénom, connexion, déconnexion et routes protégées.
- **Références du skill `aws-amplify` lues** :
  - `references/backend-auth-signup-email.md`
  - `references/backend-auth-signin.md`
- **Changements** :
  - suppression de `Authenticator`, de la configuration `aws-amplify` depuis `amplify_outputs.json` et du chargement du fichier de sorties Gen 2 ;
  - création d'un écran d'authentification personnalisé dans le style actuel ;
  - protection des routes applicatives ;
  - ajout de la déconnexion depuis la navigation ;
  - remplacement des écrans dépendants des données, de l'administration et de l'IA par un état « Bientôt disponible » ;
  - suppression de `amplify_outputs.json` du frontend.
- **Commande** : `npm run build`
  - **Résultat réel** : succès, avec génération de `dist/`.
- **Commande** : `aws amplifygen3 local status`
  - **Résultat réel** : backend local `running` ; services `gateway`, `db` et `auth` `healthy`.
- **Preuves locales d'authentification** :
  - inscription par e-mail avec nom/prénom : succès ;
  - déconnexion : succès ;
  - mauvais mot de passe : refusé ;
  - reconnexion avec le mot de passe correct : succès.
- **Limites appliquées** : aucune donnée applicative rebranchée, aucun écran admin rebranché, aucune fonctionnalité IA rebranchée, aucun déploiement effectué, aucun commit créé.
