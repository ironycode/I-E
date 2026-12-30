# Architecture

```mermaid
mindmap
  root((Suivi patrimonial))
    Accès
      PC personnel
      PC professionnel
      Navigateur récent
      Double-clic sur le fichier HTML
      Aucune installation
      Aucun serveur
      Aucun compte Microsoft requis
    Application autonome
      Fichier unique i-e-autonome.html
      HTML CSS et JavaScript intégrés
      Configuration intégrée
      Build npm run build:autonomous
      CSP connect-src none
      Fonctionnement file:// validé avec Chromium
    Fonctionnalités
      Tableau de bord patrimonial
      Épargne
        Comptes
        Objectifs
        Versements et retraits
        Rendement annuel moyen
        Versement mensuel prévu
      Investissements
        Valorisation
        Performance
        Répartition
        Rendement annuel moyen
      Immobilier
        Résidence principale
        Location
          Loyers et charges
          Crédits
          Vacance
          Rentabilité
          Appréciation annuelle moyenne
      Courbes et prévisions
        Courbes SVG par compte et global
        Filtres par type et par compte
        Historique, prévision ou vue combinée
        Durée de 1 à 50 ans
        Instantanés détaillés par compte
        Hypothèses indicatives documentées
    Sécurité
      Chiffrement dans le navigateur
      Web Crypto API
      AES-GCM et AES-KW
      PBKDF2-SHA256
      Phrase secrète
      Clé de récupération
      Contenus saisis échappés
      Respect des règles employeur
    Stockage local
      IndexedDB optionnel
      Copie chiffrée
      Mode mémoire si la case est décochée
      Export indispensable avant fermeture en mémoire
      Comportement dépendant du navigateur
    Transfert entre postes
      Export JSON chiffré
      Dépôt manuel sur le site OneDrive
      Téléchargement manuel sur l’autre PC
      Restauration avec phrase secrète ou clé
      Import de la version la plus récente
      Aucun appel Microsoft Graph
      Aucune synchronisation automatique
      Aucune fusion de conflits
    Échanges
      Export CSV
      Import CSV
      Sauvegarde JSON chiffrée
      Restauration
    Version modulaire historique optionnelle
      Serveur statique local ou HTTPS
      Modules JavaScript séparés
      Connecteur Microsoft Graph optionnel
      PKCE et détection eTag
      Non utilisé par le HTML autonome
    Limites
      Pas de connexion bancaire
      Pas de cours automatiques
      Devise unique par coffre
      Pas de fusion temps réel
      Tests autres navigateurs à réaliser
      Revue de sécurité avant données réelles
```

## Principes

1. Le livrable autonome est un fichier statique unique ; il ne contient aucun secret et ne nécessite ni serveur ni enregistrement Entra.
2. La configuration intégrée désactive le connecteur Microsoft et la CSP `connect-src 'none'` bloque les connexions réseau.
3. La phrase secrète n’est jamais stockée. Une clé AES-GCM aléatoire chiffre les données ; elle est encapsulée avec AES-KW par la phrase secrète dérivée via PBKDF2 et par une clé de récupération distincte.
4. La copie IndexedDB et les exports JSON contiennent des enveloppes chiffrées. En mode mémoire, l’utilisateur doit exporter avant de fermer ou recharger.
5. OneDrive est utilisé manuellement via son site web pour transporter les sauvegardes ; l’application autonome ne contacte ni OneDrive ni Microsoft Graph.
6. Les transferts entre postes sont séquentiels : importer la version la plus récente avant de modifier, puis exporter une nouvelle version. Il n’existe pas de fusion automatique.
7. L’ancienne version modulaire conserve son connecteur Graph optionnel, isolé du livrable autonome.
8. `js/forecast.js` calcule les valeurs actuelles, les projections mensuelles et les séries filtrées ; `js/charts.js` les rend en SVG sans bibliothèque ni ressource externe.
9. Les nouveaux instantanés enregistrent la valeur de chaque compte. Les anciens instantanés restent lisibles pour le total global non filtré, mais ne permettent pas de reconstituer une courbe individuelle ou un total filtré.
10. Les projections utilisent des hypothèses indicatives documentées dans l’interface : capitalisation mensuelle à partir du taux annuel, versements d’épargne en fin de mois, dette immobilière constante et absence de fiscalité, d’inflation et d’amortissement du crédit.

## Limites de la V1

- un seul utilisateur et des transferts séquentiels entre deux postes ;
- pas de connexion bancaire ni de cours automatiques ;
- pas de fusion automatique de modifications concurrentes ;
- comportement `file://`, IndexedDB et Web Crypto dépendant du navigateur ;
- validation navigateur effectuée avec Chromium uniquement ;
- pas d’audit de sécurité indépendant ni de test avec un compte OneDrive réel.
