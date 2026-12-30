# Vérification

## Commandes automatisées

```bash
npm run build:autonomous
npm run check
npm test
```

Résultats de la dernière exécution sur la branche de prévisions et graphiques :

- `npm run build:autonomous` : `i-e-autonome.html` généré, 131 309 octets, SHA-256 `21235cb4308410a72ac27f626f4624ff42fa159dc4323e229936e3d7814ef3ff` ;
- `npm run check` : 22 scripts JavaScript et 2 fichiers JSON validés ;
- `npm test` : 50 tests réussis, 0 échec ;
- `git diff --check` : aucune erreur d’espacement.

Les tests Node sans dépendance couvrent :

- les calculs d’investissement, d’immobilier et de patrimoine net ;
- les mouvements d’épargne et les instantanés globaux et détaillés par compte ;
- les rendements annuels, les versements mensuels, la capitalisation mensuelle et la dette immobilière constante ;
- les totaux globaux, les filtres par type et par compte, les durées et les modes historique, prévision et combiné ;
- les anciens instantanés sans détail, les comptes supprimés et les projections numériquement impossibles ;
- le chiffrement, les deux modes de déverrouillage et la détection d’altération ;
- les allers-retours CSV anciens et enrichis, les colonnes optionnelles et les lignes invalides ;
- le rendu SVG, la devise des infobulles, les points invalides, les points uniques et l’échappement HTML ;
- PKCE et l’échange de code sans secret client pour l’ancien connecteur optionnel ;
- les conflits et les versions OneDrive avec Microsoft Graph simulé ;
- le stockage mémoire et le rendu/échappement des vues ;
- la reconstruction du HTML autonome, l’intégration de la configuration, l’absence de script module ou de feuille de style externe et la CSP `connect-src 'none'`.

## Smoke tests du fichier autonome

Des scénarios Playwright temporaires, sans dépendance ajoutée au projet, ont été exécutés avec Chromium directement contre :

```text
file:///workspace/github__ironycode__I-E/i-e-autonome.html
```

Aucun serveur n’a été utilisé pour ces parcours. Ils couvrent :

1. création d’un coffre et affichage de la clé de récupération ;
2. ajout d’un compte d’épargne avec rendement annuel et versement mensuel ;
3. ajout d’un ETF avec rendement annuel et d’un bien immobilier avec appréciation annuelle ;
4. ouverture des courbes, réglage de la durée et choix du mode de prévision ;
5. filtres par type et par compte, puis réinitialisation ;
6. enregistrement d’un instantané et affichage de l’historique ;
7. rechargement et refus d’une mauvaise phrase secrète ;
8. déverrouillage et vérification de la persistance IndexedDB ;
9. export d’une sauvegarde ne contenant aucune donnée en clair ;
10. restauration de la sauvegarde avec la clé de récupération ;
11. vérification que `annualReturnRate`, `monthlyContribution` et `annualGrowthRate` sont conservés après restauration ;
12. vérification des erreurs console et des requêtes HTTP/HTTPS.

Résultats exacts :

```json
{"status":"ok","consoleErrors":0,"networkRequests":0,"chartSeries":4}
{"status":"ok","recoveryKeyLength":43,"backupFormat":"i-e-encrypted-v1","consoleErrors":0,"networkRequests":0}
{"status":"ok","backupFormat":"i-e-encrypted-v1","consoleErrors":0,"networkRequests":0,"persistedFields":["annualReturnRate","monthlyContribution","annualGrowthRate"]}
```

## Smoke tests sans persistance

Deux scénarios Chromium supplémentaires ont été exécutés en `file://`, avec export puis restauration après rechargement :

- IndexedDB absent : succès, 0 erreur console, 0 requête réseau ;
- IndexedDB bloqué par une erreur `SecurityError` : succès, 0 erreur console, 0 requête réseau.

Résultat exact :

```json
[{"scenario":"indexedDB absent","status":"ok","consoleErrors":0,"networkRequests":0},{"scenario":"indexedDB bloqué","status":"ok","consoleErrors":0,"networkRequests":0}]
```

Ces tests valident le fonctionnement en mémoire lorsque la case de persistance est décochée. Ils ne rendent pas les données persistantes : sans copie IndexedDB, une sauvegarde exportée reste indispensable avant de fermer ou recharger la page.

## Smoke test de l’ancienne version modulaire

Le parcours historique a été rejoué sur les sources finales avec Chromium contre `http://127.0.0.1:18080/index.html`, avec un serveur limité à la boucle locale puis arrêté. Résultat : `{"status":"ok","recoveryKeyLength":43,"backupFormat":"i-e-encrypted-v1","consoleErrors":0}`. Ce test vérifie les régressions partagées ; il ne constitue pas un déploiement ni un test OneDrive réel.

## Limites de validation

- Chromium est le navigateur validé pour les parcours `file://` ; les autres navigateurs doivent être testés avec des données fictives.
- Le transfert manuel via le site OneDrive n’a pas été testé avec le compte réel de l’utilisateur.
- Microsoft Graph et Entra sont couverts uniquement par des tests simulés pour l’ancienne version modulaire ; ils ne sont pas utilisés par le fichier autonome.
- Les projections sont des calculs d’hypothèses, pas une validation de leur pertinence financière.
- Aucun hébergement, tunnel, déploiement public ou test de pénétration n’a été réalisé.

## Checklist avant utilisation réelle

- télécharger le HTML généré depuis le dépôt et l’ouvrir directement sur chaque poste ;
- tester la création, le verrouillage et la récupération avec des données fictives ;
- tester un export/import manuel entre deux profils ou deux postes ;
- vérifier que la sauvegarde la plus récente est importée avant toute modification ;
- tester le mode mémoire et conserver une sauvegarde exportée avant fermeture ;
- enregistrer régulièrement un instantané pour constituer l’historique par compte ;
- vérifier les hypothèses de rendement et de versement avant de lire une projection ;
- conserver la clé de récupération et plusieurs sauvegardes hors ligne ;
- respecter les restrictions du poste professionnel et faire réaliser une revue de sécurité avant des données réelles.
