# ChessVerse — Art of Strategy

A premium online chess platform built with React, Vite, Tailwind CSS v4,
Express, Socket.IO, and `chess.js`. The design is cinematic and editorial:
black / bone / beige palette, Cinzel + Cormorant Garamond typography, and
dramatic chess photography.

Players can sign in or continue as a guest, play the built-in AI, solve
mate-in-one puzzles, and play real-time two-player chess in public or private
rooms with live chat, clocks, spectators, rematches, and persisted results.

Routes:

- `/` — landing page
- `/login` — Login / Create Account / **Play as Guest**
- `/dashboard` — guest or member dashboard (protected)

## Requirements

- Node.js 18+ (Node 22 recommended)
- npm 9+

## Run locally

```bash
npm install
npm run dev
```

`npm run dev` starts both processes and proxies API + WebSocket traffic through
Vite:

- Frontend: <http://127.0.0.1:5173>
- Backend API + Socket.IO: <http://127.0.0.1:3001>

Open the frontend URL, not the backend URL, while developing. Same-origin
cookies and Socket.IO connections depend on the Vite proxies.

Useful commands:

```bash
npm run dev           # backend + Vite dev server
npm run dev:server    # backend only
npm run dev:client    # Vite only
npm run build         # production build into dist/
npm start             # serve dist/ + API from the backend
npm run preview       # preview the Vite build
```

## Play a two-player match locally

The server owns the board, clocks, turn order, and result. The browser only
sends move requests, so client-side state is never trusted.

1. Run `npm run dev` and open <http://127.0.0.1:5173>.
2. In one browser profile, choose **Play as Guest** (or create an account) and
   open **Online & Rooms**.
3. Create a **private** room and copy the 6-character invitation code, or
   create a **public** room.
4. Open a second, isolated browser session — a different browser, a private /
   incognito window, or a separate Chrome profile. Two tabs of the same profile
   share one session cookie and will act as the same player.
5. In the second session, sign in as a different guest/member, open
   **Online & Rooms**, then join the public room or paste the invite code.
6. The game starts automatically when both seats are filled. Move pieces,
   chat, offer a draw, resign, or request a rematch after the result.
7. Additional sessions can **watch** an active room as spectators.

Disconnecting a player pauses their seat for the grace period
(`DISCONNECT_GRACE_MS`, default 60 seconds). Reconnecting to the same room
before it expires restores the seat and clock; otherwise the opponent wins by
abandonment.

## What is implemented

### Accounts and sessions

- Server-created guest and member sessions with an **httpOnly** `cv_session`
  cookie. Authentication never depends on `localStorage` or `sessionStorage`.
- Passwords hashed with Node's `scrypt` and a per-user salt.
- Guests get a generated `Guest_1234` name when none is supplied and a 2-hour
  session; members get a 7-day session.
- Guest sessions can be converted into an account while keeping history.
- Expired guest sessions and their history are erased server-side.
- Login, registration, guest creation, and history endpoints are rate limited.
- Origin checks restrict API and Socket.IO access to allowed origins.

### Multiplayer

- Public and private rooms with server-generated 6-character invite codes.
- Server-authoritative `chess.js` validation for every move.
- Per-player clocks with increment, server tick, and timeout forfeits.
- Live chat with sanitisation and per-socket rate limiting.
- Draw offers and agreement, resign, rematch with colour swap.
- Spectator mode for finished or active rooms.
- Disconnect/reconnect grace period with abandonment forfeit.
- Lobby snapshots broadcast over Socket.IO and available at `GET /api/lobby`.
- Completed results written to both players' history and to the server's
  recent-match log.

### Single-player features preserved

- Real AI match with a depth-2 alpha-beta search.
- Verified mate-in-one puzzle trainer.
- Session/account history, permissions panel, and guest countdown.
- Original landing page, navigation, and black-and-gold visual design.

## Project structure

```
server/
  index.js        Express app, auth/history/lobby routes, static serving
  auth.js         sessions, password hashing, TTLs, history persistence
  realtime.js     rooms, server-validated games, clocks, chat, rematch
  store.js        atomic JSON persistence and data-directory config
  data/store.json runtime state (git-ignored)
src/
  components/
    chess/ChessBoard.jsx          shared board renderer (orientation-aware)
    dashboard/AiGame.jsx          local chess.js game + minimax AI
    dashboard/OnlineGame.jsx      live game, clocks, chat, draw/resign/rematch
    dashboard/MultiplayerLobby.jsx live room list, create/join/spectate
    dashboard/PuzzleTrainer.jsx   verified mate-in-one trainer
    dashboard/HistoryList.jsx     session vs account history
    ...
  context/SessionContext.jsx      async server session provider
  pages/LandingPage.jsx           original landing composition
  pages/AuthPage.jsx              login / register / guest
  pages/GuestDashboard.jsx        dashboard + online result refresh
  services/sessionService.js      backend auth/session/history client
  services/multiplayerService.js  Socket.IO client singleton
  services/lobbyService.js        invite-code/lobby compatibility helpers
  utils/chessAi.js                material evaluation + alpha-beta search
  data/puzzles.js                 verified mate-in-one puzzles
scripts/
  dev.mjs                         runs backend + Vite together
  test-server.mjs                 isolated backend + Socket.IO integration test
  test-board-layout.mjs           square-board geometry across five widths
  test-guest-flow.mjs             Playwright guest/AI/puzzle browser flow
  test-multiplayer.mjs            two-browser real-time match test
```

## HTTP API

All responses are JSON and use `{ ok: true, ... }` or
`{ ok: false, code, message }`.

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/health` | No | Service health and uptime |
| `GET` | `/api/auth/session` | Cookie | Current session or `null` |
| `POST` | `/api/auth/guest` | Optional | Create guest session |
| `POST` | `/api/auth/register` | Optional | Create member, optionally migrate guest history |
| `POST` | `/api/auth/login` | Optional | Sign in |
| `POST` | `/api/auth/logout` | Cookie | Destroy session and clear cookie |
| `GET` | `/api/history` | Yes | Session/account history |
| `POST` | `/api/history` | Yes | Record an AI/puzzle result |
| `GET` | `/api/lobby` | Yes | Current public room snapshot |

Example:

```bash
curl -i -X POST http://127.0.0.1:3001/api/auth/guest \
  -H "Content-Type: application/json" \
  -d '{"displayName":"Test Knight"}'
```

## Socket.IO protocol

The client connects with credentials so the httpOnly session cookie is sent.
Every action uses an acknowledgement callback: `{ ok: true, ... }` or
`{ ok: false, code, message }`.

Client → server:

| Event | Payload | Purpose |
| --- | --- | --- |
| `lobby:request` | — | Request a fresh lobby snapshot |
| `room:create` | `{ name, visibility, timeControl }` | Create a room (host plays white) |
| `room:join` | `{ roomId }` or `{ code }` | Join a seat or spectate if full |
| `room:spectate` | `{ roomId }` or `{ code }` | Join explicitly as spectator |
| `room:request-state` | — | Re-request the authoritative room state |
| `room:leave` | — | Leave the room |
| `match:move` | `{ from, to, promotion }` | Request a legal move |
| `match:chat` | `{ message }` | Send a chat message |
| `match:resign` | — | Resign the active game |
| `match:draw-offer` | — | Offer a draw |
| `match:draw-respond` | `{ accept }` | Accept/decline a draw |
| `match:rematch` | — | Request a rematch (starts when both agree) |

Server → client:

| Event | Purpose |
| --- | --- |
| `lobby:snapshot` | Public rooms, online count, server timestamp |
| `room:state` | Full authoritative room/game view |
| `room:left` | The current socket left its room |
| `room:closed` | The room was closed |
| `match:clock` | Clock values for the side to move |
| `match:result` | Final result and reason |
| `match:chat` | A new chat message |
| `auth:expired` | Session ended; client must sign in again |

`timeControl` accepts `"5+3"` or `{ minutes, increment }`. Clocks and move
validation run only on the server.

## Environment variables

Copy `.env.example` to `.env` for the `VITE_*` frontend values — Vite loads
those automatically. The backend reads its variables from the process
environment, so export them in your shell or start Node with
`node --env-file=.env server/index.js` on Node 20.6+. Do not commit `.env`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3001` | Backend HTTP/WebSocket port |
| `NODE_ENV` | — | `production` enables secure cookies by default |
| `COOKIE_SECURE` | production only | Force `Secure` cookies (`true`/`false`) |
| `APP_ORIGIN` | — | Additional allowed frontend origin |
| `CORS_ORIGINS` | — | Comma-separated additional allowed origins |
| `AUTH_RATE_LIMIT` | `30` | Auth requests per IP/path per minute |
| `GUEST_TTL_MS` | `7200000` | Guest session lifetime (2 hours) |
| `MEMBER_TTL_MS` | `604800000` | Member session lifetime (7 days) |
| `DISCONNECT_GRACE_MS` | `60000` | Reconnect window before forfeit |
| `CHESSVERSE_DATA_DIR` | `server/data` | Directory for `store.json` |
| `VITE_PROXY_TARGET` | `http://127.0.0.1:3001` | Vite dev proxy target |
| `VITE_API_BASE` / `VITE_AUTH_API_BASE` | same origin | Auth API base for a split deployment |
| `VITE_SOCKET_URL` | same origin | Socket.IO base for a split deployment |

Do **not** set `COOKIE_SECURE=true` when testing over plain local HTTP; the
browser will not send the cookie back.

## Persistence and restarts

`server/data/store.json` stores registered users, member history, temporary
guest history, and the last 500 completed matches. Writes are atomic (temporary
file + rename). The path can be changed with `CHESSVERSE_DATA_DIR`.

Accounts and history survive a restart. Live sessions, rooms, clocks, and
socket connections are in memory, so a backend restart signs everyone out and
closes active rooms. Deploy with a single backend process (or sticky sessions
plus shared room state) if you need horizontally scaled real-time play.

## Tests

```bash
npm run test:guest        # isolated backend + Socket.IO integration (no browser)
npm run test:board        # square board geometry at 1440/1024/768/390/320px
npm run test:e2e          # guest/AI/puzzle browser flow (dev server required)
npm run test:multiplayer  # two-browser real-time match (dev server required)
```

The backend test starts a disposable server on port `4310` with its own
temporary data directory, so it does not touch development data. Browser tests
use an installed Chrome or Edge via `playwright-core`; no browser download is
needed. Screenshots are written to `artifacts/`.

Start `npm run dev` before running `test:board`, `test:e2e`, or
`test:multiplayer`. Override the target with `BASE_URL` if the dev server is not
on `http://127.0.0.1:5173`.

## Production

```bash
npm install
npm run build
NODE_ENV=production npm start
```

The backend serves `dist/` and falls back to `index.html` for client routes, so
`/login` and `/dashboard` work without a separate static host. Terminate TLS at
a reverse proxy and forward both HTTP and WebSocket upgrade traffic to the Node
port. Secure cookies are enabled automatically when `NODE_ENV=production`; set
`APP_ORIGIN` / `CORS_ORIGINS` if the frontend is hosted on another origin. The
session cookie is `SameSite=Lax`, so split deployments should keep the frontend
and API on the same site (for example `app.example.com` and
`api.example.com`).

## Tech notes

- `react-router-dom` for routing.
- `chess.js` validates all moves on the server; the AI uses a depth-2
  alpha-beta search with capture ordering and a random tie-breaker.
- Puzzle solutions are re-validated at runtime — only a move that produces
  checkmate marks a puzzle solved.
- Session tokens are random 128-bit values stored server-side; the browser
  cannot read them from JavaScript.
- Guest identities are temporary by design; members are the durable accounts.
