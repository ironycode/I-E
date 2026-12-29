# I-E — Suivi patrimonial

Prototype d’une application web francophone pour suivre son épargne, ses investissements et son immobilier depuis un PC personnel et un PC professionnel.

## Architecture cible

- application statique servie en HTTPS, sans installation sur les postes ;
- authentification avec un compte Microsoft personnel ;
- chiffrement des données dans le navigateur avant synchronisation ;
- stockage JSON versionné dans le dossier applicatif OneDrive ;
- exports CSV et sauvegardes JSON chiffrées ;
- aucun serveur de base de données à administrer.

Le prototype est développé sans framework et sans dépendance d’exécution tierce. La synchronisation Microsoft nécessite une configuration préalable décrite dans la documentation du projet.

## État

Socle initial : architecture, configuration et page statique. Les fonctionnalités sont ajoutées sur une branche de travail distincte.

## Documentation

- [Architecture](docs/architecture.md)
