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

# Preuves d'utilisation du skill aws-amplify (Gen 3)

| Étape | Preuve |
|---|---|
| Lecture du skill | [capture](01-skill-lu.png) |
| Initialisation du backend local | [capture](02-local-init.png) |
| Stack locale « healthy » | [capture](03-local-run.png) |
| Détail des commandes | [journal](SKILL_LOG.md) |