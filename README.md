# I-E — Suivi patrimonial

Prototype d’une application web francophone pour suivre son épargne, ses investissements, sa résidence principale et ses biens locatifs depuis un PC personnel et un PC professionnel.

## Utilisation autonome recommandée

Le livrable principal est **`i-e-autonome.html`**, un fichier unique à télécharger puis à ouvrir directement dans un navigateur récent. Il fonctionne en `file://`, sans serveur, sans installation, sans compte Microsoft et sans Microsoft Entra. L’application ne fait aucun appel réseau dans ce mode.

1. Téléchargez `i-e-autonome.html` depuis le dépôt et copiez-le sur vos postes selon les règles de votre employeur.
2. Ouvrez le fichier avec votre navigateur, puis créez ou déverrouillez votre coffre chiffré.
3. Conservez votre phrase secrète et votre clé de récupération hors de l’application.
4. Pour passer d’un PC à l’autre, exportez le JSON chiffré, déposez-le manuellement sur le site OneDrive, puis téléchargez-le et restaurez-le sur l’autre poste.

La copie locale IndexedDB est optionnelle. Sur un poste partagé ou professionnel, décochez **Conserver une copie chiffrée dans ce navigateur** avant l’ouverture : les données restent en mémoire et doivent être exportées avant de fermer. Voir [Utilisation autonome](docs/autonomous.md) pour le mode opératoire complet et les limites.

## Fonctionnalités

- tableau de bord : actifs, dettes, patrimoine net, répartition globale et parts respectives de l’utilisateur et de sa compagne, historique ;
- comptes d’épargne, objectifs, versements et retraits, quote-part de propriété, rendement annuel moyen et versement mensuel prévu pour la prévision ;
- investissements : quantité, prix d’achat, prix actuel, performance, quote-part de propriété, allocation et rendement annuel moyen pour la prévision ;
- immobilier : valeur nette, quote-part sur la valeur et la dette, ventilation du crédit entre intérêts et capital, amortissement projeté, loyers, charges, vacance, cash-flow, rendement, cash-on-cash et appréciation annuelle moyenne ;
- page **Courbes & prévisions** : courbes SVG par compte et patrimoine global, vision globale ou par personne, filtres par type et par compte, historique, prévision ou vue combinée, durée réglable de 1 à 50 ans ;
- import/export CSV et modèles téléchargeables, avec conservation des anciens fichiers, des quotes-parts et des hypothèses de prévision et de crédit ;
- sauvegarde/restauration JSON chiffrée avec phrase secrète ou clé de récupération ;
- transfert manuel entre postes via OneDrive, sans synchronisation automatique.

## Développement local optionnel

Cette section concerne uniquement les sources modulaires historiques, pas le fichier autonome. Aucun paquet npm n’est nécessaire pour exécuter cette version ; servez les fichiers statiques depuis la racine du projet :

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

Ouvrez ensuite `http://127.0.0.1:8080/index.html`. Ce serveur de développement écoute uniquement en boucle locale et ne doit pas être exposé sur votre réseau. Les modules JavaScript et le `fetch` de configuration de cette version modulaire nécessitent une origine HTTP(S) ; cette contrainte ne s’applique pas à `i-e-autonome.html`.

## Modes

### HTML autonome

Le build intègre les modules, les styles et la configuration dans un seul fichier. La CSP interdit les connexions réseau et la configuration Microsoft est désactivée. Les échanges OneDrive sont exclusivement manuels, par export puis import du JSON chiffré.

Pour reconstruire le livrable après une modification des sources :

```bash
npm run build:autonomous
```

Ne modifiez pas le HTML généré à la main.

### Version modulaire locale historique

Le mode local historique fonctionne sans configuration Microsoft et crée un coffre chiffré dans IndexedDB. Une phrase secrète d’au moins 12 caractères et une clé de récupération sont nécessaires. La case de persistance permet également un fonctionnement en mémoire uniquement.

### Ancienne synchronisation OneDrive optionnelle

La version modulaire conserve un connecteur Microsoft personnel avec Authorization Code + PKCE, détection de conflits par `eTag` et versions avant écrasement. Ce connecteur n’est pas utilisé par le fichier autonome et ne nécessite aucune configuration pour utiliser le livrable principal. Son guide historique est conservé dans [Configuration Microsoft et hébergement](docs/microsoft-setup.md), mais il ne faut pas suivre ce guide pour la version autonome.

## Sécurité

- clé de chiffrement AES-GCM aléatoire pour chaque coffre ;
- clé encapsulée avec AES-KW par la phrase secrète et par la clé de récupération ;
- dérivation PBKDF2-SHA256 avec 600 000 itérations par défaut ;
- nouvel IV aléatoire pour chaque sauvegarde ;
- phrase secrète et clé de récupération jamais persistées ;
- dans la version modulaire uniquement, jetons Microsoft conservés en mémoire et couple PKCE temporaire dans `sessionStorage` ;
- aucun secret client Microsoft dans le code ;
- contenus saisis échappés et CSP sans scripts tiers ; le build autonome ajoute `connect-src 'none'`.

La perte simultanée de la phrase secrète et de la clé de récupération rend les données irrécupérables. Effacer les données du navigateur supprime également la copie locale : conservez des sauvegardes. Voir [Sécurité et limites](docs/security.md).

## Transfert et conflits

En mode autonome, il n’y a ni synchronisation automatique ni fusion de conflits. Importez la sauvegarde la plus récente avant de modifier les données sur un autre poste, puis exportez une nouvelle version après chaque session. Exportez d’abord toute modification locale non sauvegardée, car une restauration remplace le coffre courant après déverrouillage.

L’ancienne version modulaire OneDrive compare l’`eTag` distant, refuse les écrasements concurrents et copie la version précédente dans `versions/`. Cette mécanique ne s’applique pas aux transferts manuels du fichier autonome.

## Vérifications

Node.js 22 ou supérieur est nécessaire uniquement pour les tests et le build :

```bash
npm run build:autonomous
npm test
npm run check
```

Les tests couvrent les calculs, le chiffrement et la récupération, les CSV, PKCE, les conflits OneDrive simulés, le stockage et le rendu des vues. Le test autonome reconstruit le HTML et vérifie l’absence de ressources externes ainsi que la CSP sans connexion. Les parcours navigateur et leurs limites sont décrits dans [Vérification](docs/verification.md).

## Structure

- `i-e-autonome.html` : livrable autonome généré, à ouvrir directement ;
- `scripts/build-autonomous.mjs` : construction du fichier unique ;
- `index.html`, `styles.css` : coquille statique et interface responsive ;
- `js/app.js` : cycle de vie et interactions ;
- `js/model.js` : modèle, quotes-parts, calculs de crédit et instantanés détaillés par compte ;
- `js/forecast.js` : projections amorties, filtres par personne et séries historiques ;
- `js/charts.js` : rendu SVG autonome des courbes ;
- `js/crypto.js` : chiffrement et encapsulation des clés ;
- `js/microsoft.js`, `js/onedrive.js` : connecteur historique optionnel ;
- `js/storage.js` : IndexedDB et stockage mémoire ;
- `js/csv.js` : import/export CSV ;
- `js/views.js` : rendu et échappement HTML ;
- `tests/` : tests Node sans dépendance, dont le contrôle du build autonome.

## Documentation

- [Utilisation autonome](docs/autonomous.md)
- [Architecture](docs/architecture.md)
- [Formats CSV](docs/csv.md)
- [Sécurité et limites](docs/security.md)
- [Vérification](docs/verification.md)
- [Ancienne configuration Microsoft optionnelle](docs/microsoft-setup.md)

## Limites

Prototype non audité indépendamment, sans connexion bancaire, sans cours automatiques, sans conversion de devises et sans fusion temps réel. Chaque coffre utilise une devise unique, EUR par défaut. Le mode autonome ne détecte pas les modifications concurrentes entre postes et dépend du comportement du navigateur en `file://`. Chromium est validé ; les autres navigateurs doivent être testés avec des données fictives. La récupération est impossible sans l’un des deux secrets.

Les projections sont des hypothèses indicatives, pas des conseils financiers ni des mouvements bancaires automatiques. Les taux annuels de rendement sont bornés entre −100 % et +100 %, convertis en taux mensuels équivalents et composés mensuellement ; les versements d’épargne sont ajoutés en fin de mois. Fiscalité et inflation ne sont pas modélisées, et les loyers et charges immobiliers ne sont pas capitalisés.

Chaque épargne, investissement ou bien immobilier possède une `partnerShare` entre 0 et 1, saisie en pourcentage dans les formulaires. La part utilisateur est le complément à 100 % ; le global conserve toujours 100 %. Pour l’immobilier, la quote-part s’applique au prorata à la valeur du bien et à la dette. Les anciens actifs sans ce champ sont attribués à 100 % à l’utilisateur, tandis que les anciens instantanés sans quote-part restent inconnus et sont ignorés dans les visions par personne.

Pour un crédit immobilier, `annualLoanRate` est un taux nominal annuel entre 0 et 1. Les intérêts mensuels sont calculés sur le capital restant dû avec `capital × annualLoanRate / 12`, puis la mensualité saisie est ventilée entre intérêts et capital remboursé. La dernière échéance est plafonnée au solde et aux intérêts. Si la mensualité ne couvre pas les intérêts, l’application affiche un avertissement et modélise un amortissement négatif plutôt que de tronquer silencieusement le calcul. Le cash-flow affiché utilise la mensualité saisie ; la projection utilise le paiement réel plafonné.

L’historique individuel nécessite des instantanés enregistrés avec le détail par compte ; les anciens instantanés alimentent seulement le total global non filtré. Dans un instantané détaillé, le total filtré additionne les comptes cochés présents, sans reconstituer les comptes absents ni créer de point si aucun n’y figure. En mode combiné, tout l’historique enregistré est affiché, la valeur actuelle sert de point de départ, puis la prévision porte sur la durée choisie.
