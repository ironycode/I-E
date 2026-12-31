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
      Répartition utilisateur et compagne
      Épargne
        Comptes
        Objectifs
        Versements et retraits
        Quote-part de propriété
        Rendement annuel moyen
        Versement mensuel prévu
      Investissements
        Valorisation
        Performance
        Quote-part de propriété
        Répartition
        Rendement annuel moyen
      Immobilier
        Résidence principale
        Location
          Loyers et charges
          Quote-part sur la valeur et la dette
          Intérêts et capital remboursé
          Amortissement du crédit
          Vacance
          Rentabilité
          Appréciation annuelle moyenne
      Courbes et prévisions
        Courbes SVG par compte et global
        Vision globale ou par personne
        Filtres par type et par compte
        Historique, prévision ou vue combinée
        Durée de 1 à 50 ans
        Instantanés détaillés par compte et par quote-part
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
8. `js/model.js` normalise `partnerShare` et `annualLoanRate`, calcule les totaux par personne et ventile chaque mensualité de crédit. `js/forecast.js` applique ces règles aux valeurs actuelles, aux projections mensuelles et aux séries filtrées ; `js/charts.js` les rend en SVG sans bibliothèque ni ressource externe.
9. Les nouveaux instantanés enregistrent la valeur et la quote-part de chaque compte, ainsi que les patrimoines nets utilisateur et compagne. Les anciens instantanés restent lisibles pour le total global non filtré, mais leur quote-part absente n’est pas inventée pour les visions par personne.
10. Les projections utilisent des hypothèses indicatives documentées dans l’interface : capitalisation mensuelle à partir du taux annuel, versements d’épargne en fin de mois, intérêts du crédit sur le capital restant dû au taux annuel divisé par 12, capital remboursé et dernière échéance plafonnée. Une mensualité insuffisante produit un avertissement et un amortissement négatif explicite ; fiscalité, inflation et capitalisation des loyers et charges restent exclues.
11. La quote-part est une répartition comptable des actifs et des dettes, pas un partage de session ni un accès simultané des deux personnes à l’application.

## Limites de la V1

- un seul accès utilisateur à la fois, malgré la répartition comptable avec une compagne, et des transferts séquentiels entre deux postes ;
- pas de connexion bancaire ni de cours automatiques ;
- pas de fusion automatique de modifications concurrentes ;
- comportement `file://`, IndexedDB et Web Crypto dépendant du navigateur ;
- validation navigateur effectuée avec Chromium uniquement ;
- pas d’audit de sécurité indépendant ni de test avec un compte OneDrive réel.
