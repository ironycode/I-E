# Vérification

## Commandes automatisées

```bash
npm test
npm run check
```

`npm test` exécute les tests Node sans dépendance sur :

- les calculs d’investissement, d’immobilier et de patrimoine net ;
- les mouvements d’épargne et les instantanés ;
- le chiffrement, les deux modes de déverrouillage et la détection d’altération ;
- les allers-retours CSV et les lignes invalides ;
- PKCE et l’échange de code sans secret client ;
- les conflits et les versions OneDrive avec Microsoft Graph simulé ;
- le stockage mémoire et le rendu/échappement des vues.

`npm run check` vérifie la syntaxe de tous les scripts JavaScript et la validité des fichiers JSON.

## Smoke test navigateur effectué

Un scénario Playwright temporaire, sans dépendance ajoutée au projet, a été exécuté avec Chromium contre un serveur limité à `127.0.0.1` :

1. création d’un coffre et affichage de la clé de récupération ;
2. ajout d’un compte d’épargne et d’un versement ;
3. ajout d’un ETF et d’un bien locatif ;
4. enregistrement d’un instantané ;
5. rechargement et refus d’une mauvaise phrase secrète ;
6. déverrouillage et vérification de la persistance IndexedDB ;
7. export d’une sauvegarde ne contenant aucune donnée en clair ;
8. désactivation et effacement de la copie locale ;
9. restauration de la sauvegarde avec la clé de récupération ;
10. vérification de l’absence d’erreur console.

Résultat : parcours terminé avec succès et zéro erreur console.

## Checklist avant utilisation réelle

- tester la configuration Microsoft avec un compte personnel et une donnée fictive ;
- vérifier le consentement limité au dossier applicatif ;
- tester la synchronisation dans les deux sens entre deux navigateurs ;
- provoquer un conflit et vérifier qu’aucune version n’est écrasée silencieusement ;
- tester une restauration complète sur un navigateur vierge ;
- vérifier les en-têtes HTTPS et CSP de l’hébergeur ;
- conserver la clé de récupération et une sauvegarde hors ligne ;
- faire réaliser une revue de sécurité avant des données réelles.
