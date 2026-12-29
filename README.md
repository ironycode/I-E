# I-E — Suivi patrimonial

Prototype d’une application web francophone pour suivre son épargne, ses investissements, sa résidence principale et ses biens locatifs depuis un PC personnel et un PC professionnel.

## Fonctionnalités

- tableau de bord : actifs, dettes, patrimoine net, répartition et historique ;
- comptes d’épargne, objectifs, versements et retraits ;
- investissements : quantité, prix d’achat, prix actuel, performance et allocation ;
- immobilier : valeur nette, crédits, loyers, charges, vacance, cash-flow, rendement et cash-on-cash ;
- import/export CSV et modèles téléchargeables ;
- sauvegarde/restauration JSON chiffrée ;
- mode local ou synchronisation OneDrive avec détection de conflits et versions avant écrasement.

## Démarrage local

Aucun paquet npm n’est nécessaire pour exécuter l’application. Servez les fichiers statiques depuis la racine du projet, par exemple :

```bash
python3 -m http.server 8080 --bind 127.0.0.1
```

Ouvrez ensuite `http://127.0.0.1:8080/index.html` dans un navigateur récent. Ce serveur de développement écoute uniquement en boucle locale. Ne l’exposez pas sur votre réseau.

L’application doit être servie par une origine HTTP(S), pas ouverte directement avec `file://`, car elle utilise des modules JavaScript, `fetch`, Web Crypto et IndexedDB. En production, utilisez un hébergement statique HTTPS.

## Modes

### Mode local

Le mode local fonctionne sans configuration Microsoft. Il crée un coffre chiffré dans IndexedDB. Une phrase secrète d’au moins 12 caractères et une clé de récupération sont nécessaires.

La case **Conserver une copie chiffrée dans ce navigateur** peut être décochée avant l’ouverture ou dans l’écran **Données & synchronisation**. Dans ce cas, les données restent uniquement en mémoire et doivent être exportées pour être conservées.

### Mode OneDrive

La connexion utilise votre compte Microsoft personnel et le flux Authorization Code avec PKCE. Les données sont chiffrées avant leur envoi dans le dossier applicatif OneDrive, puis dans `patrimoine.json`.

La configuration est désactivée tant que `microsoftClientId` est vide dans `config.json`. Voir [Configuration Microsoft et hébergement](docs/microsoft-setup.md).

## Sécurité

- clé de chiffrement AES-GCM aléatoire pour chaque coffre ;
- clé encapsulée avec AES-KW par la phrase secrète et par la clé de récupération ;
- dérivation PBKDF2-SHA256 avec 600 000 itérations par défaut ;
- nouvel IV aléatoire pour chaque sauvegarde ;
- phrase secrète et clé de récupération jamais persistées ;
- jetons Microsoft conservés uniquement en mémoire ; seul le couple PKCE temporaire utilise `sessionStorage` pendant la redirection ;
- aucun secret client Microsoft dans le code ;
- contenus saisis échappés et Content Security Policy sans scripts tiers.

La perte simultanée de la phrase secrète et de la clé de récupération rend les données irrécupérables. Effacer les données du navigateur supprime également la copie locale : conservez des sauvegardes.

Voir [Sécurité et limites](docs/security.md) pour le modèle de menaces et les limites du prototype.

## Synchronisation et conflits

1. L’application lit `patrimoine.json` dans le dossier applicatif OneDrive.
2. Avant chaque écrasement, elle compare l’`eTag` distant avec celui de la dernière synchronisation.
3. En cas de changement concurrent, elle refuse l’écrasement et propose d’exporter la version locale.
4. Sinon, elle copie la version précédente dans `versions/` avant d’écrire la nouvelle version.

La V1 suppose un utilisateur unique et des modifications séquentielles. Elle ne fusionne pas automatiquement deux versions modifiées en parallèle.

## Vérifications

Node.js 22 ou supérieur est nécessaire uniquement pour les tests :

```bash
npm test
npm run check
```

Les tests couvrent les calculs, le chiffrement et la récupération, les CSV, PKCE, les conflits OneDrive, le stockage et le rendu des vues. Le parcours navigateur est décrit dans [Vérification](docs/verification.md).

## Structure

- `index.html`, `styles.css` : coquille statique et interface responsive ;
- `js/app.js` : cycle de vie et interactions ;
- `js/model.js` : modèle et calculs ;
- `js/crypto.js` : chiffrement et encapsulation des clés ;
- `js/microsoft.js` : authentification PKCE ;
- `js/onedrive.js` : Microsoft Graph, versions et conflits ;
- `js/storage.js` : IndexedDB et stockage mémoire de test ;
- `js/csv.js` : import/export CSV ;
- `js/views.js` : rendu et échappement HTML ;
- `tests/` : tests Node sans dépendance.

## Documentation

- [Architecture](docs/architecture.md)
- [Configuration Microsoft et hébergement](docs/microsoft-setup.md)
- [Formats CSV](docs/csv.md)
- [Sécurité et limites](docs/security.md)
- [Vérification](docs/verification.md)

## Limites

Prototype non audité indépendamment, sans connexion bancaire, sans cours automatiques, sans conversion de devises et sans fusion temps réel. Chaque coffre utilise une devise unique, EUR par défaut. Les versions OneDrive ne sont pas purgées automatiquement. La récupération est impossible sans l’un des deux secrets. La configuration Microsoft Entra, le consentement OneDrive et l’hébergement HTTPS ne sont pas réalisés par le dépôt.
