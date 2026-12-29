# Vérification

## Commandes automatisées

```bash
npm run build:autonomous
npm run check
npm test
```

Résultats de la dernière exécution :

- `npm run build:autonomous` : `i-e-autonome.html` généré, 95 982 octets ;
- `npm run check` : 18 scripts JavaScript et 2 fichiers JSON validés ;
- `npm test` : 24 tests réussis, 0 échec.

Les tests Node sans dépendance couvrent :

- les calculs d’investissement, d’immobilier et de patrimoine net ;
- les mouvements d’épargne et les instantanés ;
- le chiffrement, les deux modes de déverrouillage et la détection d’altération ;
- les allers-retours CSV et les lignes invalides ;
- PKCE et l’échange de code sans secret client pour l’ancien connecteur optionnel ;
- les conflits et les versions OneDrive avec Microsoft Graph simulé ;
- le stockage mémoire et le rendu/échappement des vues ;
- la reconstruction du HTML autonome, l’intégration de la configuration, l’absence de script module ou de feuille de style externe et la CSP `connect-src 'none'`.

## Smoke test du fichier autonome

Un scénario Playwright temporaire, sans dépendance ajoutée au projet, a été exécuté avec Chromium directement contre :

```text
file:///workspace/github__ironycode__I-E/i-e-autonome.html
```

Aucun serveur n’a été utilisé. Le scénario couvre :

1. création d’un coffre et affichage de la clé de récupération ;
2. ajout d’un compte d’épargne et d’un versement ;
3. ajout d’un ETF et d’un bien locatif ;
4. enregistrement d’un instantané ;
5. rechargement et refus d’une mauvaise phrase secrète ;
6. déverrouillage et vérification de la persistance IndexedDB ;
7. export d’une sauvegarde ne contenant aucune donnée en clair ;
8. désactivation et effacement de la copie locale ;
9. restauration de la sauvegarde avec la clé de récupération ;
10. vérification des erreurs console et des requêtes HTTP/HTTPS.

Résultat exact :

```json
{"status":"ok","recoveryKeyLength":43,"backupFormat":"i-e-encrypted-v1","consoleErrors":0,"networkRequests":0}
```

## Smoke tests sans persistance

Deux scénarios Chromium supplémentaires ont été exécutés en `file://`, avec export puis restauration après rechargement :

- IndexedDB absent : succès, 0 erreur console, 0 requête réseau ;
- IndexedDB bloqué par une erreur `SecurityError` : succès, 0 erreur console, 0 requête réseau.

Ces tests valident le fonctionnement en mémoire lorsque la case de persistance est décochée. Ils ne rendent pas les données persistantes : sans copie IndexedDB, une sauvegarde exportée reste indispensable avant de fermer ou recharger la page.

## Smoke test de l’ancienne version modulaire

Le parcours historique a été rejoué avec Chromium contre `http://127.0.0.1:18080/index.html`, avec un serveur limité à la boucle locale. Résultat : parcours terminé avec succès, clé de récupération de 43 caractères, format `i-e-encrypted-v1` et zéro erreur console. Ce test vérifie les régressions partagées ; il ne constitue pas un déploiement ni un test OneDrive réel.

## Limites de validation

- Chromium est le navigateur validé pour le parcours `file://` ; les autres navigateurs doivent être testés avec des données fictives.
- Le transfert manuel via le site OneDrive n’a pas été testé avec le compte réel de l’utilisateur.
- Microsoft Graph et Entra sont couverts uniquement par des tests simulés pour l’ancienne version modulaire ; ils ne sont pas utilisés par le fichier autonome.
- Aucun hébergement, tunnel, déploiement public ou test de pénétration n’a été réalisé.

## Checklist avant utilisation réelle

- télécharger le HTML généré depuis le dépôt et l’ouvrir directement sur chaque poste ;
- tester la création, le verrouillage et la récupération avec des données fictives ;
- tester un export/import manuel entre deux profils ou deux postes ;
- vérifier que la sauvegarde la plus récente est importée avant toute modification ;
- tester le mode mémoire et conserver une sauvegarde exportée avant fermeture ;
- conserver la clé de récupération et plusieurs sauvegardes hors ligne ;
- respecter les restrictions du poste professionnel et faire réaliser une revue de sécurité avant des données réelles.
