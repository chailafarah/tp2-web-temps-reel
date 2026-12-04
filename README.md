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

Pour se connecter en animateur, le token de test est `esgi-animateur`.
Il vient de la variable d'environnement `ANIMATEUR_TOKEN` (exemple dans `.env.example`).

## Organisation

- `server/` : le serveur en Express 5, TypeScript et socket.io
- `client/` : les deux pages en HTML/JS, servies par nginx
- `docker-compose.yml` : lance le serveur et le client

## Les événements socket.io

### Côté participants (namespace `/`)

| Événement | Sens | Données |
|---|---|---|
| connexion | client → serveur | `auth: { pseudo }` |
| `connect_error` | serveur → client | la raison du refus : `Pseudo manquant`, `Pseudo vide` ou `Pseudo déjà pris` |
| `welcome` | serveur → client | le pseudo accepté |
| `rooms` | serveur → client | la liste des salles |
| `room:join` | client → serveur | le nom de la salle, le serveur répond `{ ok: true }` ou `{ ok: false, error }` |
| `room:members` | serveur → salle | `{ room, members }` avec les pseudos présents |

### Côté animateur (namespace `/animateur`)

| Événement | Sens | Données |
|---|---|---|
| connexion | client → serveur | `auth: { token }` |
| `connect_error` | serveur → client | la raison du refus : `Token manquant` ou `Token invalide` |
| `rooms` | serveur → animateur | la liste des salles |
