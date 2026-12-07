/**
 * ChessVerse server integration checks.
 *
 * Starts a disposable backend on an isolated port/data directory, exercises
 * auth + history + expiry over HTTP, then plays a real Socket.IO match with two
 * authenticated clients, a spectator, chat, draw, rematch and resign.
 *
 * Run with: npm run test:guest
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { io } from 'socket.io-client';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const PORT = Number(process.env.TEST_PORT) || 4310;
const BASE = `http://127.0.0.1:${PORT}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chessverse-test-'));
const guestTtl = 2600;

const server = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
  cwd: root,
  env: {
    ...process.env,
    PORT: String(PORT),
    NODE_ENV: 'test',
    CHESSVERSE_DATA_DIR: dataDir,
    GUEST_TTL_MS: String(guestTtl),
    DISCONNECT_GRACE_MS: '500',
    AUTH_RATE_LIMIT: '200',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});

let serverLog = '';
server.stdout.on('data', (chunk) => {
  serverLog += chunk.toString();
});
server.stderr.on('data', (chunk) => {
  serverLog += chunk.toString();
});

let checks = 0;
const check = async (label, fn) => {
  await fn();
  checks += 1;
  console.log(`  ✓ ${label}`);
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForServer() {
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(`${BASE}/api/health`);
      if (response.ok) return;
    } catch {
      /* not ready yet */
    }
    await sleep(100);
  }
  throw new Error(`Server did not start.\n${serverLog}`);
}

function cookieFrom(response) {
  const raw = response.headers.getSetCookie?.() || [];
  const header = raw.find((line) => line.startsWith('cv_session=')) || '';
  const match = header.match(/cv_session=([^;]+)/);
  return match?.[1] || null;
}

async function api(pathname, { method = 'GET', body, cookie } = {}) {
  const response = await fetch(`${BASE}${pathname}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(cookie ? { Cookie: `cv_session=${cookie}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { response, data, cookie: cookieFrom(response) };
}

function connectSocket(cookie) {
  return new Promise((resolve, reject) => {
    const socket = io(BASE, {
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      extraHeaders: { Cookie: `cv_session=${cookie}` },
    });
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error('Socket connect timed out'));
    }, 6000);
    socket.once('connect', () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.once('connect_error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

function waitForEvent(socket, event, predicate = () => true, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`Timed out waiting for ${event}`));
    }, timeout);
    function handler(payload) {
      let matches = false;
      try {
        matches = predicate(payload);
      } catch {
        matches = false;
      }
      if (!matches) return;
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(payload);
    }
    socket.on(event, handler);
  });
}

function emitAck(socket, event, payload = {}) {
  return new Promise((resolve, reject) => {
    socket.timeout(5000).emit(event, payload, (error, response) => {
      if (error) {
        reject(new Error(`${event} timed out`));
        return;
      }
      resolve(response);
    });
  });
}

async function registerMember(name, email) {
  const result = await api('/api/auth/register', {
    method: 'POST',
    body: { name, email, password: 'correct-horse-battery', migrateGuest: false },
  });
  assert.equal(result.response.status, 201, JSON.stringify(result.data));
  assert.ok(result.cookie, 'registration must set a session cookie');
  return result;
}

const sockets = [];
try {
  await waitForServer();
  console.log(`Server integration (port ${PORT})`);

  let guest;
  let guestCookie;
  let guestId;

  await check('creates a server-owned guest session with a httpOnly cookie', async () => {
    guest = await api('/api/auth/guest', {
      method: 'POST',
      body: { displayName: '  Midnight Knight  ' },
    });
    assert.equal(guest.response.status, 201);
    assert.equal(guest.data.session.role, 'guest');
    assert.match(guest.data.session.guestId, /^CV-G-[A-F0-9]{6}$/);
    assert.equal(guest.data.session.displayName, 'Midnight Knight');
    assert.equal(guest.data.session.permissions.playOnline, true);
    assert.equal(guest.data.session.permissions.saveStats, false);
    assert.ok(guest.data.session.expiresAt > Date.now());
    const rawCookie = guest.response.headers.getSetCookie().join(';');
    assert.match(rawCookie, /HttpOnly/i);
    assert.match(rawCookie, /SameSite=Lax/i);
    guestCookie = guest.cookie;
    guestId = guest.data.session.guestId;
    assert.ok(guestCookie);
  });

  await check('generates Guest_#### when no display name is supplied', async () => {
    const generated = await api('/api/auth/guest', {
      method: 'POST',
      body: { displayName: '   ' },
    });
    assert.match(generated.data.session.displayName, /^Guest_\d{4}$/);
  });

  await check('protects history endpoints and records session-scoped results', async () => {
    const anonymous = await api('/api/history');
    assert.equal(anonymous.response.status, 401);
    const write = await api('/api/history', {
      method: 'POST',
      cookie: guestCookie,
      body: {
        type: 'ai',
        title: 'Match vs ChessVerse AI',
        opponent: 'ChessVerse AI',
        result: 'win',
        moves: 22,
      },
    });
    assert.equal(write.response.status, 201);
    assert.equal(write.data.entry.type, 'ai');
    const read = await api('/api/history', { cookie: guestCookie });
    assert.equal(read.data.entries.length, 1);
    assert.equal(read.data.entries[0].title, 'Match vs ChessVerse AI');
    assert.equal(read.data.session?.historyCount, undefined);
  });

  await check('upgrades a guest to a member and migrates the history', async () => {
    const email = `member${Date.now()}@example.com`;
    const upgrade = await api('/api/auth/register', {
      method: 'POST',
      cookie: guestCookie,
      body: {
        name: 'Upgraded Knight',
        email,
        password: 'correct-horse-battery',
        migrateGuest: true,
      },
    });
    assert.equal(upgrade.response.status, 201, JSON.stringify(upgrade.data));
    assert.equal(upgrade.data.session.role, 'member');
    assert.equal(upgrade.data.session.migratedMatches, 1);
    const history = await api('/api/history', { cookie: upgrade.cookie });
    assert.equal(history.data.entries.length, 1);
    const oldGuest = await api('/api/auth/session', { cookie: guestCookie });
    assert.equal(oldGuest.data.session, null);
    const login = await api('/api/auth/login', {
      method: 'POST',
      body: { email, password: 'correct-horse-battery' },
    });
    assert.equal(login.response.status, 200);
    const wrong = await api('/api/auth/login', {
      method: 'POST',
      body: { email, password: 'wrong-password' },
    });
    assert.equal(wrong.response.status, 401);
    const logout = await api('/api/auth/logout', {
      method: 'POST',
      cookie: login.cookie,
    });
    assert.equal(logout.response.status, 200);
    const after = await api('/api/auth/session', { cookie: login.cookie });
    assert.equal(after.data.session, null);
  });

  await check('expires guest sessions server-side and erases guest history', async () => {
    const expiring = await api('/api/auth/guest', {
      method: 'POST',
      body: { displayName: 'Expiring Guest' },
    });
    const expiringCookie = expiring.cookie;
    const expiringId = expiring.data.session.guestId;
    await api('/api/history', {
      method: 'POST',
      cookie: expiringCookie,
      body: { type: 'puzzle', title: 'Temp solve', result: 'solved', moves: 1 },
    });
    await sleep(guestTtl + 400);
    const expired = await api('/api/auth/session', { cookie: expiringCookie });
    assert.equal(expired.data.session, null);
    assert.equal(expired.data.expiredGuest, true);
    await sleep(250);
    const stored = JSON.parse(
      fs.readFileSync(path.join(dataDir, 'store.json'), 'utf8'),
    );
    assert.equal(stored.guestHistory[expiringId], undefined);
  });

  const host = await registerMember('Host Knight', `host${Date.now()}@example.com`);
  const challenger = await registerMember(
    'Challenger Rook',
    `challenger${Date.now()}@example.com`,
  );
  const watcher = await registerMember('Watcher Pawn', `watch${Date.now()}@example.com`);

  const hostSocket = await connectSocket(host.cookie);
  let challengerSocket = await connectSocket(challenger.cookie);
  const watcherSocket = await connectSocket(watcher.cookie);
  sockets.push(hostSocket, challengerSocket, watcherSocket);

  let roomId;
  let roomCode;
  let latestState;

  await check('creates a private room with a server-generated invitation code', async () => {
    const created = await emitAck(hostSocket, 'room:create', {
      name: 'Test Table',
      visibility: 'private',
      timeControl: '5+3',
    });
    assert.equal(created.ok, true, JSON.stringify(created));
    assert.match(created.state.code, /^[A-Z0-9]{6}$/);
    roomId = created.state.roomId;
    roomCode = created.state.code;
    assert.equal(created.state.players.w.displayName, 'Host Knight');
    assert.equal(created.state.status, 'waiting');
  });

  await check('lets a second player join by code and starts the server game', async () => {
    const hostActive = waitForEvent(
      hostSocket,
      'room:state',
      (state) => state.roomId === roomId && state.status === 'active',
    );
    const joined = await emitAck(challengerSocket, 'room:join', { code: roomCode });
    assert.equal(joined.ok, true, JSON.stringify(joined));
    assert.equal(joined.state.status, 'active');
    assert.equal(joined.state.players.w.displayName, 'Host Knight');
    assert.equal(joined.state.players.b.displayName, 'Challenger Rook');
    latestState = joined.state;
    const synced = await hostActive;
    assert.equal(synced.players.b.displayName, 'Challenger Rook');
    latestState = synced;
  });

  await check('rejects an illegal move instead of trusting the client', async () => {
    const illegal = await emitAck(hostSocket, 'match:move', {
      roomId,
      from: 'e2',
      to: 'e5',
      promotion: 'q',
    });
    assert.equal(illegal.ok, false);
    assert.equal(illegal.code, 'ILLEGAL_MOVE');
  });

  await check('accepts legal moves and broadcasts the authoritative position', async () => {
    const challengerSeesMove = waitForEvent(
      challengerSocket,
      'room:state',
      (state) => state.roomId === roomId && state.moves.includes('e4'),
    );
    const move = await emitAck(hostSocket, 'match:move', {
      roomId,
      from: 'e2',
      to: 'e4',
      promotion: 'q',
    });
    assert.equal(move.ok, true, JSON.stringify(move));
    assert.match(move.state.fen, /4P3/);
    assert.equal(move.state.turn, 'b');
    latestState = move.state;
    const seen = await challengerSeesMove;
    assert.equal(seen.turn, 'b');
    latestState = seen;
    const reply = await emitAck(challengerSocket, 'match:move', {
      roomId,
      from: 'e7',
      to: 'e5',
      promotion: 'q',
    });
    assert.equal(reply.ok, true);
    assert.deepEqual(reply.state.moves, ['e4', 'e5']);
    latestState = reply.state;
  });

  await check('delivers live in-room chat', async () => {
    const chatPromise = waitForEvent(
      hostSocket,
      'match:chat',
      (message) => message.roomId === roomId,
    );
    const sent = await emitAck(challengerSocket, 'match:chat', {
      roomId,
      message: 'Good luck — sharp reply!',
    });
    assert.equal(sent.ok, true);
    const chat = await chatPromise;
    assert.equal(chat.text, 'Good luck — sharp reply!');
    assert.equal(chat.from.displayName, 'Challenger Rook');
    assert.equal(chat.color, 'b');
  });

  await check('restores a disconnected player to their live seat before forfeit', async () => {
    challengerSocket.disconnect();
    await sleep(150);
    const reconnected = await connectSocket(challenger.cookie);
    sockets.push(reconnected);
    challengerSocket = reconnected;
    const restored = await emitAck(challengerSocket, 'room:request-state', {});
    assert.ok(restored.state, JSON.stringify(restored));
    assert.equal(restored.state.status, 'active');
    assert.equal(restored.state.players.b.displayName, 'Challenger Rook');
    assert.equal(restored.state.players.b.connected, true);
    assert.deepEqual(restored.state.moves, ['e4', 'e5']);
    latestState = restored.state;
  });

  await check('lets a spectator watch the live game', async () => {
    const watched = await emitAck(watcherSocket, 'room:join', {
      roomId,
      code: roomCode,
      asSpectator: true,
    });
    assert.equal(watched.ok, true, JSON.stringify(watched));
    assert.equal(watched.spectator, true);
    assert.equal(watched.state.players.w.displayName, 'Host Knight');
    assert.equal(watched.state.spectators.length, 1);
    const spectatorMove = await emitAck(watcherSocket, 'match:move', {
      roomId,
      from: 'd2',
      to: 'd4',
    });
    assert.equal(spectatorMove.ok, false);
    assert.equal(spectatorMove.code, 'SPECTATOR');
  });

  await check('handles draw offers and agreement on the server', async () => {
    const offered = await emitAck(hostSocket, 'match:draw-offer', { roomId });
    assert.equal(offered.ok, true);
    assert.equal(offered.state.drawOffer.color, 'w');
    const response = await emitAck(challengerSocket, 'match:draw-respond', {
      roomId,
      accept: true,
    });
    assert.equal(response.ok, true);
    assert.equal(response.state.status, 'finished');
    assert.equal(response.state.result.winner, null);
    assert.equal(response.state.result.reason, 'agreement');
    latestState = response.state;
  });

  await check('writes the completed online result to both players’ history', async () => {
    const hostHistory = await api('/api/history', { cookie: host.cookie });
    const challengerHistory = await api('/api/history', {
      cookie: challenger.cookie,
    });
    assert.equal(hostHistory.data.entries[0].type, 'online');
    assert.equal(hostHistory.data.entries[0].result, 'draw');
    assert.equal(challengerHistory.data.entries[0].result, 'draw');
    assert.equal(hostHistory.data.entries[0].opponent, 'Challenger Rook');
  });

  await check('supports rematch, swaps colours and starts a fresh clock', async () => {
    const first = await emitAck(hostSocket, 'match:rematch', { roomId });
    assert.equal(first.ok, true);
    assert.equal(first.state.status, 'finished');
    const second = await emitAck(challengerSocket, 'match:rematch', { roomId });
    assert.equal(second.ok, true);
    assert.equal(second.state.status, 'active');
    assert.equal(second.state.round, 2);
    assert.equal(second.state.players.w.displayName, 'Challenger Rook');
    assert.equal(second.state.players.b.displayName, 'Host Knight');
    assert.equal(second.state.moves.length, 0);
    latestState = second.state;
  });

  await check('resignation ends the rematch and records the winner', async () => {
    const resigned = await emitAck(challengerSocket, 'match:resign', { roomId });
    assert.equal(resigned.ok, true);
    assert.equal(resigned.state.status, 'finished');
    assert.equal(resigned.state.result.winner, 'b');
    assert.equal(resigned.state.result.winnerName, 'Host Knight');
    const hostHistory = await api('/api/history', { cookie: host.cookie });
    assert.equal(hostHistory.data.entries[0].result, 'win');
    assert.equal(hostHistory.data.entries.length, 2);
  });

  await check('reports live rooms through the authenticated lobby endpoint', async () => {
    const lobby = await api('/api/lobby', { cookie: host.cookie });
    assert.equal(lobby.response.status, 200);
    assert.ok(lobby.data.online >= 3);
    assert.ok(Array.isArray(lobby.data.rooms));
  });

  console.log(`\n${checks} server checks passed.\n`);
} catch (error) {
  console.error('\nServer integration failed.');
  console.error(error);
  if (serverLog) console.error(`\nServer output:\n${serverLog}`);
  process.exitCode = 1;
} finally {
  for (const socket of sockets) {
    try {
      socket.close();
    } catch {
      /* ignore */
    }
  }
  server.kill();
  await new Promise((resolve) => setTimeout(resolve, 250));
  try {
    fs.rmSync(dataDir, { recursive: true, force: true });
  } catch {
    /* Windows can briefly hold the file */
  }
}
