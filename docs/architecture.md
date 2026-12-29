# Architecture

```mermaid
mindmap
  root((Suivi patrimonial))
    Accès
      PC personnel
      PC professionnel
      Navigateur récent
      Aucune installation
      Internet pour synchroniser
    Application web
      Hébergement statique HTTPS
      Interface responsive française
      Prototype sur mesure
      Pas de serveur de base de données
    Authentification
      Compte Microsoft personnel
      Authorization Code avec PKCE
      MFA
      Déconnexion après utilisation
    Fonctionnalités
      Tableau de bord patrimonial
      Épargne
        Comptes
        Objectifs
        Versements et retraits
      Investissements
        Valorisation
        Performance
        Répartition
      Immobilier
        Résidence principale
        Location
          Loyers et charges
          Crédits
          Vacance
          Rentabilité
    Sécurité
      Chiffrement dans le navigateur
      Web Crypto API
      Phrase secrète
      Clé de récupération
      Permissions minimales
      Respect des règles employeur
    Synchronisation
      OneDrive personnel
      Microsoft Graph
      Dossier applicatif isolé
      JSON chiffré et versionné
      Détection de conflits
      Historique de versions
    Stockage local
      Cache temporaire
      IndexedDB optionnel
      Pas de cache persistant sur PC pro
    Échanges
      Export CSV
      Import CSV
      Sauvegarde JSON chiffrée
      Restauration
    Évolutions
      Cours automatiques
      Connexion bancaire
      Backend sécurisé nécessaire
```

## Principes

1. Le code applicatif est statique et ne contient aucun secret.
2. Les jetons Microsoft restent en mémoire et ne sont jamais écrits dans OneDrive.
3. La phrase secrète n’est jamais stockée. Une clé AES-GCM aléatoire chiffre les données ; elle est encapsulée avec AES-KW par la phrase secrète dérivée via PBKDF2 et par une clé de récupération distincte.
4. OneDrive ne reçoit que des enveloppes chiffrées dans le dossier applicatif de l’application.
5. Les écritures distantes détectent les modifications concurrentes avant tout écrasement.
6. Le mode local de démonstration reste disponible lorsque Microsoft n’est pas configuré.

## Limites de la V1

- un seul utilisateur et une synchronisation séquentielle entre deux postes ;
- pas de connexion bancaire ni de cours automatiques ;
- pas de fusion automatique de modifications concurrentes ;
- la configuration Microsoft Entra et l’hébergement HTTPS restent à réaliser par le propriétaire du compte.
