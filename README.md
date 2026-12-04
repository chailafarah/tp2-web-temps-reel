# TP Sondages en direct

Lien du dépôt : https://github.com/chailafarah/tp2-web-temps-reel

## Lancer le projet

Il faut juste Docker :

```bash
docker compose up --build -d
```

Ensuite :

- page des participants : http://localhost:3000
- page de l'animateur : http://localhost:3000/animateur.html
- le serveur tourne sur http://localhost:3001

Pour arrêter :

```bash
docker compose down
```

## Token animateur

Le token de test est `esgi-animateur`.

Il vient de la variable d'environnement `ANIMATEUR_TOKEN` (exemple dans `.env.example`). Pour en mettre un autre, il suffit de copier `.env.example` en `.env` et de changer la valeur avant de lancer Docker.

## Organisation

- `server/` : le serveur en Express 5, TypeScript et socket.io. Les types `Participant`, `Poll` et `Vote` sont dans `server/src/types.ts`.
- `client/` : l'application client, une page participant (`index.html`) et une page animateur (`animateur.html`), servies par nginx.
- `docker-compose.yml` : lance le serveur et le client.

Pour vérifier les types du serveur : `npm run check` dans `server/`.

## Les événements socket.io

Quand le serveur répond avec un accusé de réception, c'est noté « le serveur répond ».

### Côté participants (namespace `/`)

| Événement | Sens | Données |
|---|---|---|
| connexion | client → serveur | `auth: { pseudo, session }` (`session` sert seulement à se reconnecter après une coupure) |
| `connect_error` | serveur → client | la raison du refus : `Pseudo manquant`, `Pseudo vide` ou `Pseudo déjà pris` |
| `session` | serveur → client | un code secret à renvoyer à la reconnexion pour garder son pseudo |
| `welcome` | serveur → client | le pseudo accepté |
| `rooms` | serveur → client | la liste des salles |
| `room:join` | client → serveur | le nom de la salle, le serveur répond `{ ok: true }` ou `{ ok: false, error }` |
| `room:members` | serveur → salle | `{ room, members }` avec les pseudos présents |
| `poll:opened` | serveur → salle | `{ poll, results, restant }` à l'ouverture, et à celui qui arrive dans la salle. `restant` = secondes avant la fermeture, ou `null` sans durée |
| `vote` | client → serveur | `{ pollId, choice }`, le serveur répond `{ ok: true }` ou `{ ok: false, error }` (sondage clos, choix inconnu, pas dans la salle, déjà voté) |
| `vote:mine` | serveur → client | `{ pollId, pseudo, choice }`, son propre vote quand on revient dans la salle |
| `poll:results` | serveur → salle | `{ poll, results }` après chaque vote accepté |
| `poll:closed` | serveur → salle | `{ poll, results }` avec les résultats finaux (aussi envoyé à celui qui arrive après la clôture) |
| `message:private` | serveur → client | `{ text }`, un message privé de l'animateur |

### Côté animateur (namespace `/animateur`)

| Événement | Sens | Données |
|---|---|---|
| connexion | client → serveur | `auth: { token }` |
| `connect_error` | serveur → client | la raison du refus : `Token manquant` ou `Token invalide` |
| `rooms` | serveur → animateur | la liste des salles |
| `stats` | serveur → animateur | pour chaque salle `{ room, presents, membres, votants, sondage }`, renvoyé à chaque changement |
| `poll:open` | animateur → serveur | `{ room, question, choices, duree }`, le serveur répond `{ ok: true, poll }` ou `{ ok: false, error }`. `duree` est optionnelle, en secondes, entre 5 et 3600 |
| `poll:close` | animateur → serveur | le nom de la salle, le serveur répond `{ ok: true, poll }` ou `{ ok: false, error }` |
| `poll:results` | serveur → animateur | `{ poll, results }` après chaque vote accepté |
| `poll:closed` | serveur → animateur | `{ poll, results }` avec les résultats finaux |
| `message:private` | animateur → serveur | `{ room, pseudo, text }`, le serveur répond `{ ok: true }` ou `{ ok: false, error }` (salle inconnue, message vide, participant pas dans la salle) |

## Ce qui est fait

Exigences : F1, F2, F3, F4, F5, F6, F7, F8, F9, F10

Bonus : B1, B2, B3, B4

## Ce qui n'est pas fait

Tout est fait.