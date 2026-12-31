# Vérification

## Commandes automatisées

```bash
npm run build:autonomous
npm run check
npm test
```

Résultats de la dernière exécution sur la branche de partage et de crédit :

- `npm run build:autonomous` : `i-e-autonome.html` généré, **148 249 octets**, SHA-256 `890e7a87c5045ed06516bbd5a0b4e482b61d13f3788a698d5ec87baf0714e1fa` ;
- second build identique : même taille et même SHA-256 ;
- `npm run check` : **22 scripts JavaScript et 2 fichiers JSON validés** ;
- `npm test` : **62 tests réussis, 0 échec** ;
- `git diff --check` : aucune erreur d’espacement.

Les tests Node sans dépendance couvrent :

- les calculs d’investissement, d’immobilier et de patrimoine net ;
- les quotes-parts utilisateur/compagne, la répartition des actifs et des dettes et la somme des deux parts égale au global ;
- les instantanés globaux et détaillés, les quotes-parts historiques variables et la conservation de l’absence de quote-part dans les anciens instantanés ;
- les rendements annuels, les versements mensuels et la capitalisation mensuelle ;
- la ventilation des mensualités entre intérêts et capital, la diminution du capital restant dû, la dernière échéance plafonnée et l’amortissement négatif signalé ;
- les visions globale, utilisateur et compagne, les filtres par type et par compte, les durées et les modes historique, prévision et combiné ;
- les anciens instantanés sans détail ou sans quote-part, les comptes supprimés, les totaux filtrés incomplets et les projections numériquement impossibles ;
- le chiffrement, les deux modes de déverrouillage et la détection d’altération ;
- les allers-retours CSV anciens et enrichis, les colonnes optionnelles `partner_share` et `annual_loan_rate`, et les lignes invalides ;
- le rendu SVG, la devise des infobulles, les points invalides, les points uniques et l’échappement HTML ;
- les formulaires, les totaux par personne, la ventilation du crédit et les avertissements dans les vues ;
- PKCE et l’échange de code sans secret client pour l’ancien connecteur optionnel ;
- les conflits et les versions OneDrive avec Microsoft Graph simulé ;
- le stockage mémoire et le rendu/échappement des vues ;
- la reconstruction du HTML autonome, l’intégration de la configuration, l’absence de script module ou de feuille de style externe et la CSP `connect-src 'none'`.

## Smoke test du fichier autonome

Un scénario Playwright temporaire, sans dépendance ajoutée au projet, a été exécuté avec Chromium directement contre :

```text
file:///workspace/github__ironycode__I-E/i-e-autonome.html
```

Aucun serveur n’a été utilisé pour ce parcours. Il couvre la création d’un coffre fictif, l’ajout d’une épargne à 50 %, d’un ETF à 25 % et d’un bien à 50 %, les totaux par personne, la ventilation du crédit, les visions des courbes, l’enregistrement d’un instantané, l’export chiffré, la restauration par clé de récupération et la conservation des nouveaux champs. Un second passage avec une mensualité inférieure aux intérêts vérifie l’avertissement d’amortissement négatif dans la carte et dans les prévisions.

Résultat exact :

```json
{"status":"ok","backupFormat":"i-e-encrypted-v1","consoleErrors":0,"networkRequests":0,"persistedProperty":{"partnerShare":"50","annualLoanRate":"12"},"chartSeries":4}
```

Le fichier exporté est bien au format `i-e-encrypted-v1` et ne contient pas le nom de l’actif fictif en clair. Les valeurs `50` et `12` ci-dessus sont les pourcentages relus dans les formulaires après restauration, correspondant aux décimales `0.5` et `0.12` dans le coffre.

## Smoke tests sans persistance

Le même parcours autonome a été exécuté en mémoire avec la copie locale désactivée :

- IndexedDB absent : succès, 0 erreur console, 0 requête réseau ;
- IndexedDB bloqué par une erreur `SecurityError` : succès, 0 erreur console, 0 requête réseau.

Résultats exacts :

```json
{"scenario":"absent","status":"ok","backupFormat":"i-e-encrypted-v1","consoleErrors":0,"networkRequests":0,"persistedProperty":{"partnerShare":"50","annualLoanRate":"12"},"chartSeries":4}
{"scenario":"blocked","status":"ok","backupFormat":"i-e-encrypted-v1","consoleErrors":0,"networkRequests":0,"persistedProperty":{"partnerShare":"50","annualLoanRate":"12"},"chartSeries":4}
```

Ces tests ne rendent pas les données persistantes : sans copie IndexedDB, une sauvegarde exportée reste indispensable avant de fermer ou recharger la page.

## Smoke test de la version modulaire

Le parcours partagé a été rejoué avec Chromium contre `http://127.0.0.1:18080/index.html`, avec un serveur limité à la boucle locale puis arrêté. Les requêtes locales nécessaires au chargement des modules sont attendues ; aucune requête externe n’a été observée. Résultat : `{"status":"ok","backupFormat":"i-e-encrypted-v1","consoleErrors":0,"networkRequests":0,"persistedProperty":{"partnerShare":"50","annualLoanRate":"12"},"chartSeries":4}`. Ce test ne constitue ni un déploiement ni un test OneDrive réel.

## Vérification d’une ancienne sauvegarde chiffrée

Une sauvegarde fictive au format historique, sans `partnerShare`, sans `annualLoanRate` et avec un instantané global sans détail, a été chiffrée puis déchiffrée avec la clé de récupération et normalisée. Résultat exact :

```json
{"status":"ok","legacyBackupReadable":true,"backupFormat":"i-e-encrypted-v1","legacySnapshotOwnershipUnknown":true}
```

Les nouveaux champs des actifs sont initialisés à zéro, tandis que l’absence de quote-part de l’ancien instantané est conservée au lieu d’être inventée.

## Limites de validation

- Chromium est le navigateur validé pour les parcours `file://` ; les autres navigateurs doivent être testés avec des données fictives et l’ouverture sur iPhone reste à valider.
- Le transfert manuel via le site OneDrive n’a pas été testé avec le compte réel de l’utilisateur.
- Microsoft Graph et Entra sont couverts uniquement par des tests simulés pour l’ancienne version modulaire ; ils ne sont pas utilisés par le fichier autonome.
- Les projections sont des calculs d’hypothèses, pas une validation de leur pertinence financière ni un amortissement bancaire certifié.
- Aucun hébergement, tunnel, déploiement public ou test de pénétration n’a été réalisé.

## Checklist avant utilisation réelle

- télécharger le HTML généré depuis le dépôt et l’ouvrir directement sur chaque poste ;
- tester la création, le verrouillage et la récupération avec des données fictives ;
- vérifier les quotes-parts de chaque actif et la répartition de la dette immobilière ;
- vérifier le taux du crédit, la mensualité et la part d’intérêts avant de lire une projection ;
- tester un export/import manuel entre deux profils ou deux postes ;
- vérifier que la sauvegarde la plus récente est importée avant toute modification ;
- tester le mode mémoire et conserver une sauvegarde exportée avant fermeture ;
- enregistrer régulièrement un instantané pour constituer l’historique par compte et par quote-part ;
- conserver la clé de récupération et plusieurs sauvegardes hors ligne ;
- respecter les restrictions du poste professionnel et faire réaliser une revue de sécurité avant des données réelles.
