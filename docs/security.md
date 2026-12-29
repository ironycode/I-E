# Sécurité et limites

## Modèle de menaces

| Menace | Protection du prototype | Limite |
| --- | --- | --- |
| Lecture des données dans OneDrive | AES-GCM avec clé aléatoire ; OneDrive ne reçoit que l’enveloppe chiffrée | Microsoft voit le nom du fichier, sa taille et ses dates |
| Phrase secrète compromise | PBKDF2-SHA256 et clé de chiffrement distincte | La robustesse dépend de la phrase choisie |
| Perte de la phrase secrète | Clé de récupération aléatoire distincte encapsulant la même clé de coffre | Les deux secrets perdus rendent les données irrécupérables |
| Vol de jeton Microsoft | Jeton en mémoire, pas de refresh token demandé, déconnexion locale | Un acteur présent dans la session navigateur reste un risque |
| Interception OAuth | PKCE S256, `state` aléatoire et URI de redirection exacte | HTTPS et configuration Entra correctes indispensables |
| Injection HTML par une donnée importée | Échappement des contenus et CSP sans script tiers | Une revue de sécurité reste nécessaire avant production |
| Écrasement d’une modification distante | Comparaison d’`eTag`, refus de conflit et copie dans `versions/` | Pas de fusion automatique |
| Sauvegarde malveillante | Validation du format, de la version et normalisation du modèle | Ne pas ouvrir des fichiers de source inconnue |
| Poste professionnel partagé | Copie locale désactivable, jetons non persistants et verrouillage | L’utilisateur doit respecter les règles de l’employeur |

## Stockage des secrets

La phrase secrète et la clé de récupération ne sont jamais écrites dans IndexedDB, `localStorage`, `sessionStorage` ou OneDrive. Le vérificateur PKCE et l’état OAuth sont conservés temporairement dans `sessionStorage` pour survivre à la redirection, puis supprimés.

Le coffre utilise une clé AES-GCM aléatoire. Cette clé est encapsulée deux fois avec AES-KW :

- avec une clé dérivée de la phrase secrète par PBKDF2 ;
- avec la clé de récupération aléatoire.

Chaque sauvegarde utilise un nouvel IV. Les enveloppes stockées contiennent le texte chiffré, l’IV et les clés de coffre encapsulées, mais aucun secret en clair.

## Synchronisation

Le client OneDrive refuse d’écrire si l’`eTag` distant ne correspond pas à la dernière version lue. Avant une mise à jour acceptée, il copie la version précédente dans le sous-dossier `versions/`.

En cas de conflit, l’interface demande d’exporter la version locale avant de charger la version distante. Il n’existe pas de fusion automatique de deux historiques divergents.

## Limites à accepter avant usage réel

- prototype sans audit de sécurité indépendant ni test de pénétration ;
- sécurité dépendante du navigateur, du système, de l’hébergeur et du compte Microsoft ;
- pas de rotation de phrase secrète dans la V1 ;
- pas de révocation à distance des sessions ;
- pas de synchronisation temps réel ni de résolution automatique de conflits ;
- pas de connexion bancaire ni de récupération de cours ;
- devise unique par coffre, sans conversion ni addition multidevise ;
- pas de purge automatique des versions OneDrive ni de gestion des limites de taille des uploads ;
- permission `Files.ReadWrite.AppFolder` à valider dans votre tenant et auprès de Microsoft ;
- en-têtes HTTP de sécurité à configurer sur l’hébergeur ;
- sauvegardes chiffrées à conserver hors ligne et à tester régulièrement.
