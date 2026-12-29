# Configuration Microsoft et hébergement — ancienne version optionnelle

> Ce guide concerne uniquement l’ancienne version modulaire avec connecteur Microsoft Graph. Il ne faut pas le suivre pour `i-e-autonome.html` : le fichier autonome ne nécessite ni hébergement, ni Entra, ni identifiant client, ni synchronisation automatique.

La synchronisation OneDrive de cette ancienne version nécessite des actions dans votre compte Microsoft. Elles ne sont pas effectuées par le prototype ni par son dépôt.

## 1. Enregistrer l’application

Dans Microsoft Entra, créez un enregistrement d’application avec les paramètres suivants :

- types de comptes pris en charge : **comptes Microsoft personnels uniquement** ;
- plateforme : **application monopage (SPA)** ;
- URI de redirection : l’URL exacte de `index.html` sur votre hébergement HTTPS ;
- flux : Authorization Code avec PKCE, sans secret client et sans flux implicite.

Pour un test local, vous pouvez déclarer séparément `http://127.0.0.1:8080/index.html` si votre configuration Microsoft l’accepte.

## 2. Autoriser OneDrive

Ajoutez la permission déléguée Microsoft Graph :

```text
Files.ReadWrite.AppFolder
```

Cette permission limite l’accès au dossier applicatif de l’application. Sa disponibilité et le consentement requis peuvent dépendre de la version du service et des politiques du compte. Pour un compte professionnel ou scolaire, un administrateur peut devoir autoriser l’application.

Le prototype utilise l’autorité `consumers` pour limiter la connexion aux comptes Microsoft personnels. N’utilisez pas votre OneDrive professionnel pour des données financières personnelles.

## 3. Configurer le prototype

Dans `config.json` :

- `microsoftClientId` : identifiant public de l’application enregistrée ;
- `redirectUri` : URI de redirection exactement identique à celui déclaré dans Entra ; laissez vide pour utiliser l’URL courante ;
- `authority` : conserve `https://login.microsoftonline.com/consumers/oauth2/v2.0` ;
- `scope` : conserve `Files.ReadWrite.AppFolder` ;
- `storageFileName` : nom du fichier chiffré dans le dossier applicatif.

L’identifiant client n’est pas un secret. Ne créez et ne commitez aucun secret client. Ne commitez jamais de jeton, phrase secrète, clé de récupération ou sauvegarde de données.

## 4. Servir en HTTPS

Servez les fichiers statiques avec au minimum :

```text
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self' https://login.microsoftonline.com https://graph.microsoft.com; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'
Referrer-Policy: no-referrer
X-Content-Type-Options: nosniff
Permissions-Policy: camera=(), microphone=(), geolocation=()
```

La balise CSP de `index.html` complète la politique, mais `frame-ancestors` doit être défini par l’en-tête HTTP de l’hébergeur. Conservez HTTPS, les certificats à jour et les en-têtes de sécurité de la plateforme.

## 5. Premier test

1. Ouvrez l’URL HTTPS et choisissez **Se connecter à OneDrive**.
2. Autorisez uniquement le dossier applicatif avec votre compte Microsoft personnel.
3. Créez un coffre et conservez la clé de récupération hors ligne.
4. Ajoutez une donnée de test et vérifiez que `patrimoine.json` apparaît dans `Apps/<nom de l’application>` sur OneDrive.
5. Ouvrez le fichier : il doit contenir une enveloppe `i-e-encrypted-v1`, jamais les données en clair.
6. Testez la récupération depuis un second navigateur avant toute utilisation réelle.

En cas d’erreur de consentement, vérifiez le type de compte, l’URI de redirection, la permission Graph et les politiques du tenant avant de modifier le code.
