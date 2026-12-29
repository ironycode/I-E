# Sécurité et limites

## Modèle de menaces

| Menace | Protection du prototype | Limite |
| --- | --- | --- |
| Lecture d’une sauvegarde OneDrive | AES-GCM avec clé aléatoire ; le JSON déposé manuellement est chiffré | Microsoft voit le nom du fichier, sa taille et ses dates |
| Appel réseau depuis le HTML autonome | Configuration Microsoft désactivée et CSP `connect-src 'none'` | Le navigateur et ses extensions restent hors du modèle de confiance |
| Phrase secrète compromise | PBKDF2-SHA256 et clé de chiffrement distincte | La robustesse dépend de la phrase choisie |
| Perte de la phrase secrète | Clé de récupération aléatoire distincte encapsulant la même clé de coffre | Les deux secrets perdus rendent les données irrécupérables |
| Vol de jeton Microsoft dans l’ancienne version modulaire | Jeton en mémoire, pas de refresh token demandé, déconnexion locale | Un acteur présent dans la session navigateur reste un risque ; ce connecteur est inutilisé en autonome |
| Interception OAuth dans l’ancienne version modulaire | PKCE S256, `state` aléatoire et URI de redirection exacte | HTTPS et configuration Entra correctes indispensables pour ce mode optionnel uniquement |
| Injection HTML par une donnée importée | Échappement des contenus et CSP sans script tiers | Une revue de sécurité reste nécessaire avant production |
| Écrasement d’une modification dans l’ancien mode Graph | Comparaison d’`eTag`, refus de conflit et copie dans `versions/` | Pas de fusion automatique ; ce mécanisme ne s’applique pas aux imports manuels |
| Restauration d’une ancienne sauvegarde en autonome | Nom de fichier daté avec révision et déverrouillage explicite | L’utilisateur doit importer la plus récente et exporter les modifications locales avant restauration |
| Sauvegarde malveillante | Validation du format, de la version et normalisation du modèle | Ne pas ouvrir des fichiers de source inconnue |
| Poste professionnel partagé | Copie locale désactivable et verrouillage | L’utilisateur doit respecter les règles de l’employeur et exporter avant de fermer en mode mémoire |

## Stockage des secrets

La phrase secrète et la clé de récupération ne sont jamais écrites dans IndexedDB, `localStorage`, `sessionStorage` ou OneDrive. Dans l’ancienne version modulaire uniquement, le vérificateur PKCE et l’état OAuth sont conservés temporairement dans `sessionStorage` pour survivre à la redirection, puis supprimés.

Le coffre utilise une clé AES-GCM aléatoire. Cette clé est encapsulée deux fois avec AES-KW :

- avec une clé dérivée de la phrase secrète par PBKDF2 ;
- avec la clé de récupération aléatoire.

Chaque sauvegarde utilise un nouvel IV. Les enveloppes stockées contiennent le texte chiffré, l’IV et les clés de coffre encapsulées, mais aucun secret en clair.

## Stockage local et mode mémoire

La copie IndexedDB est chiffrée et peut être désactivée avant l’ouverture du coffre. Sans persistance, les données résident uniquement en mémoire et disparaissent au rechargement, à la fermeture ou au verrouillage. L’utilisateur doit exporter une sauvegarde avant de quitter.

Si IndexedDB est absent ou bloqué, le mode mémoire reste utilisable lorsque la case est décochée. Un échec d’effacement de l’ancienne copie est signalé ; il ne faut pas contourner les restrictions du navigateur ou du poste professionnel.

## Transfert manuel et ancienne synchronisation

En mode autonome, l’utilisateur exporte le JSON chiffré, le dépose lui-même sur le site OneDrive, puis le télécharge et le restaure sur l’autre poste. L’application ne contacte aucun service et ne détecte pas les conflits distants. La restauration remplace le coffre courant après déverrouillage : exporter d’abord les modifications locales et importer la version la plus récente.

Le client OneDrive de l’ancienne version modulaire refuse d’écrire si l’`eTag` distant ne correspond pas à la dernière version lue. Avant une mise à jour acceptée, il copie la version précédente dans le sous-dossier `versions/`. En cas de conflit, l’interface demande d’exporter la version locale avant de charger la version distante. Il n’existe pas de fusion automatique de deux historiques divergents.

## Limites à accepter avant usage réel

- prototype sans audit de sécurité indépendant ni test de pénétration ;
- sécurité dépendante du navigateur, du système, des extensions et du compte Microsoft utilisé pour le transfert manuel ;
- comportement `file://` et IndexedDB variable selon les navigateurs ; Chromium uniquement validé à ce stade ;
- pas de rotation de phrase secrète dans la V1 ;
- pas de révocation à distance des sessions ;
- pas de synchronisation temps réel ni de résolution automatique de conflits en autonome ;
- pas de connexion bancaire ni de récupération de cours ;
- devise unique par coffre, sans conversion ni addition multidevise ;
- pas de purge automatique des versions OneDrive ni de gestion des limites de taille des uploads dans l’ancien mode Graph ;
- permission `Files.ReadWrite.AppFolder` à valider uniquement si l’ancien connecteur optionnel est utilisé ;
- en-têtes HTTP de sécurité à configurer uniquement pour l’ancienne version servie par un hébergeur ;
- sauvegardes chiffrées à conserver hors ligne et à tester régulièrement.
