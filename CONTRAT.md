# Contrat des écrans

Ce document décrit le contrat actuel des écrans. Il ne change ni les comportements ni les flux.
Les fonctions `client/` sont appelées depuis les écrans ou les composants qu'ils rendent.
Les types et constantes AI partagés sont définis dans `core/ai.ts`; les écrans et `client/` les importent depuis `core/`, tandis que les adaptateurs serveur les utilisent pour l'exécution des providers.

## Notes & mémoire (`/`, `/notes`)

- **Données affichées :** notes, dossiers, preuves, liens wiki, favoris, archives, corbeille, avis de validation et nœuds du graphe.
- **Actions :** créer/modifier/supprimer une note ou un dossier, changer son état, rechercher, relier des notes, gérer les preuves et les favoris.
- **Fonctions `client/` appelées :** `useMemory()`, `useCareer()`, `useSourceVault()`, `useCopy()`, `folderPath()`, `hasProof()`, `linkedNotes()`, `newNote()`, `resolveNoteLink()`, `skillRows()`, `slug()`.

## Tableau de bord (`/tableau-de-bord`)

- **Données affichées :** synthèse des entrées de carrière, notes, compétences, preuves et indicateurs calculés.
- **Actions :** naviguer vers les collections et ouvrir/modifier les éléments affichés.
- **Fonctions `client/` appelées :** `useCareer()`, `useMemory()`, `useDocuments()`, `useSourceVault()`, `useCopy()`.

## Collection de carrière (`/carriere/:type`)

- **Données affichées :** expériences, projets, compétences ou réalisations filtrées par type, avec contexte, description, preuve et date.
- **Actions :** créer, modifier, supprimer et ouvrir le détail d'une entrée.
- **Fonctions `client/` appelées :** `useCareer()`, `save()`, `remove()`, `configure()`.

## Mon parcours (`/graphe`)

- **Données affichées :** graphe des notes, compétences, preuves et relations de carrière.
- **Actions :** explorer les nœuds, rechercher des relations et naviguer vers les éléments associés.
- **Fonctions `client/` appelées :** `useCareer()`, `useMemory()`, `useCopy()`, `skillRows()`.

## Mes compétences (`/competences`)

- **Données affichées :** compétences, statuts de preuve, notes associées et recommandations.
- **Actions :** confirmer ou ignorer une compétence et ouvrir les preuves liées.
- **Fonctions `client/` appelées :** `useCareer()`, `useMemory()`, `useCopy()`, `skillRows()`.

## Analyse d'offre (`/analyse`)

- **Données affichées :** texte de l'offre, compétences détectées, écarts avec le parcours et résultats de diagnostic.
- **Actions :** saisir/coller une offre, lancer l'analyse et consulter les recommandations.
- **Fonctions `client/` appelées :** `useCareer()`, `useMemory()`, `useCopy()`, `useDocuments()`.

## Bibliothèque de CV (`/cv`)

- **Données affichées :** liste des CV enregistrés, métadonnées, statut et dernière modification.
- **Actions :** créer, ouvrir, dupliquer, supprimer ou importer un CV.
- **Fonctions `client/` appelées :** `useDocuments()`, `useDocumentStorage()`, `newId()`, `docBase()`.

## Éditeur de CV (`/cv/:id`)

- **Données affichées :** contenu du CV, sections, mise en page, style, photo, liens et données de carrière.
- **Actions :** modifier les informations et sections, changer le design, importer/exporter, enregistrer et prévisualiser.
- **Fonctions `client/` appelées :** `useDocuments()`, `useCareer()`, `useDocumentStorage()`, `designOf()`, `updateSection()`, `importCareer()`.
- **Fonctions `core/` appelées :** `readResume()`, `draftFromText()`, `exportPreset()`, `readPreset()`.

## Bibliothèque de lettres (`/lettres`)

- **Données affichées :** liste des lettres de motivation enregistrées, métadonnées et dernière modification.
- **Actions :** créer, ouvrir, dupliquer, supprimer ou importer une lettre.
- **Fonctions `client/` appelées :** `useDocuments()`, `useDocumentStorage()`, `newId()`, `docBase()`.

## Éditeur de lettre (`/lettres/:id`)

- **Données affichées :** lettre, destinataire, offre, données de carrière et paramètres de mise en page.
- **Actions :** modifier le contenu, choisir le style, importer/exporter, enregistrer et prévisualiser.
- **Fonctions `client/` appelées :** `useDocuments()`, `useCareer()`, `useDocumentStorage()`, `designOf()`, `updateSection()`, `importCareer()`.
- **Fonctions `core/` appelées :** `readResume()`, `draftFromText()`, `exportPreset()`, `readPreset()`.

## Suivi des candidatures (`/candidatures`)

- **Données affichées :** entreprises, postes, statuts, dates, liens, CV et lettres associés.
- **Actions :** créer/modifier/supprimer une candidature et changer son statut.
- **Fonctions `client/` appelées :** `useDocuments()`, `useDocumentStorage()`, `useCareer()`.

## Paramètres / sources (`/parametres`)

- **Données affichées :** profils, fournisseurs, politiques, connexions, conversations importées, configuration IA et clés enregistrées.
- **Actions :** connecter/déconnecter un fournisseur, importer des conversations, activer/désactiver un fournisseur, enregistrer/supprimer une configuration IA et exporter des données.
- **Fonctions `client/` appelées :** `useSourceVault()`, `useCopy()`, `useMemory()`, `readConversations()`, `downloadJson()`, `isAllowed()`, `isSocialStub()`, `formatAmplifyError()`.

## Administration (`/admin`)

- **Données affichées :** activité, fournisseurs, compte Cognito, journal d’audit, états de santé et statistiques.
- **Actions :** changer les onglets, activer/désactiver ou changer le mode d'un fournisseur, autoriser/bloquer le scraper et exporter le journal.
- **Fonctions `client/` appelées :** `useAdminStatus()`, `useSourceVault()`, `useCareer()`, `useMemory()`, `changePolicy()`, `setScraper()`, `downloadJson()`, `isAllowed()`, `isSocialStub()`.

## Connexion/démonstration (`/connexion`)

- **Données affichées :** informations du compte de démonstration et état d'authentification.
- **Actions :** lancer ou quitter la démonstration selon l'état d'authentification.
- **Fonctions `client/` appelées :** `useCareer()`, `useMemory()`, `useDocuments()`, `useSourceVault()`.

## Onboarding (`/onboarding`)

- **Données affichées :** étapes d'accueil, explication des espaces et liens vers les écrans principaux.
- **Actions :** naviguer dans les étapes et ouvrir les écrans suivants.
- **Fonctions `client/` appelées :** aucune fonction de données spécifique ; navigation React Router.

## Kit d'interface (`/kit`)

- **Données affichées :** composants, variantes, couleurs, états et exemples visuels.
- **Actions :** parcourir les exemples et tester les variantes disponibles.
- **Fonctions `client/` appelées :** aucune fonction de données spécifique.

## Page introuvable (`*`)

- **Données affichées :** message d'erreur 404 et lien de retour.
- **Actions :** revenir à la vue d'ensemble.
- **Fonctions `client/` appelées :** aucune fonction de données spécifique.
