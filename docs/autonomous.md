# Version autonome sans hébergement ni Entra

## Principe

`i-e-autonome.html` est le livrable principal pour utiliser I-E sur un PC personnel et un PC professionnel. Ce fichier unique contient le HTML, les styles, le JavaScript et la configuration. Il s’ouvre directement avec `file://`, sans serveur, sans installation, sans compte Microsoft et sans enregistrement Microsoft Entra.

L’application ne fait aucun appel réseau dans ce mode. OneDrive sert uniquement de support de transfert manuel : le site OneDrive est utilisé séparément, dans le navigateur, pour déposer et télécharger les sauvegardes chiffrées.

## Ouvrir l’application

1. Téléchargez le fichier `i-e-autonome.html` depuis le dépôt GitHub, puis copiez-le sur chaque poste selon les règles de votre employeur.
2. Ouvrez le fichier téléchargé avec un navigateur récent, par exemple en double-cliquant dessus. N’ouvrez pas la page de prévisualisation GitHub à la place du fichier.
3. Choisissez **Ouvrir le mode local**.
4. À la première utilisation, créez une phrase secrète d’au moins 12 caractères et conservez la clé de récupération affichée une seule fois.
5. Pour retrouver le coffre sur ce poste, rouvrez le fichier puis déverrouillez-le avec la phrase secrète ou la clé de récupération.

Le parcours `file://` a été validé avec Chromium. Le comportement d’IndexedDB, du stockage local et de Web Crypto peut varier selon le navigateur et sa configuration : testez les autres navigateurs avec des données fictives avant toute utilisation réelle.

## Conserver une copie sur le poste

La case **Conserver une copie chiffrée dans ce navigateur** est cochée par défaut. La copie dans IndexedDB reste chiffrée et nécessite le déverrouillage.

Sur un poste partagé ou professionnel, décochez cette case avant d’ouvrir ou de restaurer le coffre. Les données restent alors uniquement en mémoire : elles sont perdues au rechargement, à la fermeture ou au verrouillage. Exportez une sauvegarde avant de quitter l’application.

Si le navigateur bloque IndexedDB, décochez également cette case avant l’ouverture. Un avertissement indique si l’ancienne copie locale n’a pas pu être effacée ; dans ce cas, utilisez les réglages du navigateur ou demandez l’aide du service informatique, sans contourner les restrictions du poste.

Effacer les données du navigateur peut supprimer la copie locale. Conservez toujours une sauvegarde chiffrée et votre clé de récupération hors du poste.

## Transférer les données avec OneDrive manuellement

1. Sur le PC source, ouvrez **Données & synchronisation** après vos modifications.
2. Cliquez sur **Exporter la sauvegarde chiffrée**. Le nom du fichier contient la date, l’heure et la révision du coffre.
3. Dans un onglet séparé, ouvrez le site web de votre OneDrive personnel et déposez ce fichier JSON dans un dossier de votre choix. L’application ne se connecte pas à OneDrive et n’utilise pas Microsoft Graph.
4. Sur l’autre PC, téléchargez le JSON depuis le site OneDrive, ouvrez `i-e-autonome.html` et choisissez **Restaurer une sauvegarde**.
5. Déverrouillez la sauvegarde avec la phrase secrète ou la clé de récupération, puis vérifiez les données et la révision affichée.

Importez toujours la sauvegarde la plus récente **avant** de modifier les données sur un autre poste. Après une modification, exportez une nouvelle version. S’il existe des modifications locales non exportées, exportez-les d’abord : la restauration remplace le coffre courant après déverrouillage.

Il n’y a ni synchronisation automatique, ni détection de conflit distant, ni fusion de deux historiques. Évitez de modifier le même coffre sur deux postes en parallèle et conservez plusieurs sauvegardes datées.

## Courbes et prévisions

La page **Courbes & prévisions** affiche chaque compte d’épargne, d’investissement et immobilier ainsi que le total des comptes cochés. Les filtres par type et par compte, le mode d’affichage et la durée de 1 à 50 ans se règlent dans le formulaire puis avec **Appliquer les filtres**.

- **Historique seulement** utilise les instantanés enregistrés dans la période choisie. Sans instantané, l’application affiche une explication au lieu d’inventer une courbe.
- **Prévision seulement** part de la valeur actuelle et projette la durée choisie.
- **Historique + prévision** conserve tout l’historique enregistré, ajoute la valeur actuelle puis projette sur la durée choisie.

Les nouveaux instantanés contiennent le détail de chaque compte. Les instantanés créés par une version antérieure n’ont pas ce détail : ils restent utilisables pour le patrimoine global non filtré, mais pas pour les courbes individuelles ou les totaux filtrés. Dans un instantané détaillé, le total filtré additionne les comptes cochés présents ; les comptes absents ne sont pas reconstitués et aucun point n’est créé si aucun compte coché n’y figure. Utilisez **Enregistrer l’état du jour** pour constituer progressivement l’historique.

Les rendements annuels moyens saisis pour l’épargne et les investissements, le versement mensuel prévu pour chaque compte d’épargne et l’appréciation annuelle moyenne immobilière sont enregistrés dans le coffre chiffré et dans les exports CSV. Ce sont des hypothèses de calcul, pas des ordres de virement ni des mouvements bancaires automatiques.

Les projections sont indicatives : taux annuels bornés entre −100 % et +100 %, conversion en taux mensuels équivalents avec capitalisation mensuelle, versements d’épargne en fin de mois, hors fiscalité, inflation et amortissement des crédits. Pour l’immobilier, la valeur nette projetée déduit un capital restant dû constant ; les loyers et charges ne sont pas capitalisés. Une projection qui dépasse les capacités numériques du navigateur est refusée avec un message plutôt que tronquée silencieusement.

## Sécurité et limites

- Les données sont chiffrées dans le navigateur avec AES-GCM ; la clé de coffre est encapsulée par la phrase secrète et par une clé de récupération distincte.
- La phrase secrète et la clé de récupération ne sont pas persistées. Leur perte simultanée rend les données irrécupérables.
- Le fichier HTML contient le code de l’application, pas vos données. Les sauvegardes JSON sont chiffrées, mais leur nom, leur taille et leurs dates restent visibles dans OneDrive.
- Le transfert manuel ne protège pas contre un poste compromis, un navigateur malveillant ou une mauvaise gestion des sauvegardes. Respectez les politiques de votre employeur.
- Le prototype ne propose ni connexion bancaire, ni cours automatiques, ni conversion multidevise, ni synchronisation temps réel.

Une revue de sécurité indépendante reste recommandée avant de stocker des données réelles.

## Reconstruire le fichier

Node.js 22 ou supérieur est nécessaire uniquement pour le développement et les tests, pas pour utiliser le HTML :

```bash
npm run build:autonomous
npm test
npm run check
```

La commande écrit `i-e-autonome.html` à la racine du dépôt. Ne modifiez pas ce fichier généré à la main : modifiez les sources, puis relancez la construction. Le test `tests/autonomous.test.js` reconstruit le fichier et vérifie notamment l’absence de scripts ou de feuilles de style externes et la CSP `connect-src 'none'`.

## Vérifications effectuées

Le parcours Chromium en `file://` couvre la création du coffre, l’épargne, les investissements, l’immobilier, les instantanés, le rechargement, le refus d’une mauvaise phrase secrète, l’export chiffré et la restauration par clé de récupération. Un parcours dédié aux courbes couvre les rendements, les versements mensuels, l’appréciation immobilière, la durée, les trois modes, les filtres par type et par compte, la réinitialisation et l’enregistrement d’un instantané. Un troisième parcours vérifie que les nouveaux champs survivent à un export puis à une restauration chiffrée. Ces parcours ont terminé avec zéro erreur console et zéro requête HTTP/HTTPS.

Deux parcours supplémentaires ont validé le fonctionnement en mémoire avec IndexedDB absent puis bloqué, avec export et restauration, sans erreur console ni requête réseau. La copie manuelle sur le site OneDrive et les navigateurs autres que Chromium restent à tester avec votre compte et des données fictives.
