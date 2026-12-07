import crypto from 'node:crypto';
import { Chess } from 'chess.js';
import {
  actorFromSession,
  appendHistoryForActor,
  getSessionByToken,
  SESSION_COOKIE,
} from './auth.js';
import { db, saveStoreSoon } from './store.js';

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const MAX_CHAT = 120;
const CHAT_LENGTH = 240;
const parsedGrace = Number(process.env.DISCONNECT_GRACE_MS);

const DISCONNECT_GRACE_MS =
  Number.isFinite(parsedGrace) && parsedGrace > 0 ? parsedGrace : 60_000;

const rooms = new Map();
const onlineSessions = new Set();
const connectionCounts = new Map();
const disconnectTimers = new Map();

let io = null;
let clockTimer = null;
let lobbyTimer = null;

const REASON_TEXT = {
  checkmate: 'Checkmate',
  resign: 'Resignation',
  timeout: 'Time forfeit',
  stalemate: 'Stalemate',
  agreement: 'Draw agreed',
  insufficient: 'Insufficient material',
  threefold: 'Threefold repetition',
  fifty: 'Fifty-move rule',
  leave: 'Opponent left the room',
  abandon: 'Disconnect forfeit',
  draw: 'Draw',
};

function randomId(prefix, bytes = 6) {
  return `${prefix}${crypto.randomBytes(bytes).toString('hex')}`;
}

function roomCode() {
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += ROOM_CODE_ALPHABET[crypto.randomInt(0, ROOM_CODE_ALPHABET.length)];
  }
  return rooms.size && [...rooms.values()].some((room) => room.code === code)
    ? roomCode()
    : code;
}

function sanitiseText(value, max) {
  return String(value || '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

function parseCookies(header = '') {
  return header.split(';').reduce((cookies, part) => {
    const index = part.indexOf('=');
    if (index === -1) return cookies;
    const key = part.slice(0, index).trim();
    if (!key) return cookies;
    try {
      cookies[key] = decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      cookies[key] = part.slice(index + 1).trim();
    }
    return cookies;
  }, {});
}

function timeControlFromInput(input) {
  let minutes = 5;
  let increment = 3;
  if (typeof input === 'string') {
    const match = input.match(/^(\d{1,2})\+(\d{1,2})$/);
    if (match) {
      minutes = Number(match[1]);
      increment = Number(match[2]);
    }
  } else if (input && typeof input === 'object') {
    minutes = Number(input.minutes ?? input.initialMinutes ?? 5);
    increment = Number(input.increment ?? input.incrementSeconds ?? 3);
  }
  minutes = Math.max(1, Math.min(60, Number.isFinite(minutes) ? minutes : 5));
  increment = Math.max(0, Math.min(60, Number.isFinite(increment) ? increment : 3));
  return {
    initialMs: minutes * 60_000,
    incrementMs: increment * 1000,
    label: `${minutes}+${increment}`,
  };
}

function publicActor(actor) {
  if (!actor) return null;
  return {
    sessionId: actor.sessionId,
    actorId: actor.actorId,
    role: actor.role,
    displayName: actor.displayName,
    avatarSeed: actor.avatarSeed,
    connected: Boolean(actor.connected),
    joinedAt: actor.joinedAt,
  };
}

function currentPlayers(room) {
  return [room.players.w, room.players.b].filter(Boolean);
}

function playerCount(room) {
  return currentPlayers(room).length;
}

function actorForSessionInRoom(room, sessionId) {
  if (room.players.w?.sessionId === sessionId) return { actor: room.players.w, color: 'w' };
  if (room.players.b?.sessionId === sessionId) return { actor: room.players.b, color: 'b' };
  const spectator = room.spectators.get(sessionId);
  if (spectator) return { actor: spectator, color: null };
  return null;
}

function publicRoom(room) {
  const host =
    room.players.w?.sessionId === room.hostSessionId
      ? room.players.w
      : room.players.b?.sessionId === room.hostSessionId
        ? room.players.b
        : room.players.w || room.players.b;
  return {
    id: room.id,
    name: room.name,
    host: host?.displayName || 'Awaiting host',
    timeControl: room.timeControl.label,
    players: playerCount(room),
    capacity: 2,
    spectators: room.spectators.size,
    visibility: room.visibility,
    status: room.game.status,
    createdAt: room.createdAt,
  };
}

export function getLobbySnapshot() {
  return {
    connected: Boolean(io),
    rooms: [...rooms.values()]
      .filter((room) => room.visibility === 'public')
      .sort((a, b) => {
        const order = { waiting: 0, active: 1, finished: 2 };
        return (order[a.game.status] ?? 3) - (order[b.game.status] ?? 3) || a.createdAt - b.createdAt;
      })
      .map(publicRoom),
    online: onlineSessions.size,
    checkedAt: Date.now(),
  };
}

function scheduleLobbyBroadcast() {
  if (!io || lobbyTimer) return;
  lobbyTimer = setTimeout(() => {
    lobbyTimer = null;
    io.emit('lobby:snapshot', getLobbySnapshot());
  }, 80);
}

function roomView(room) {
  const game = room.game;
  return {
    roomId: room.id,
    name: room.name,
    code: room.code,
    visibility: room.visibility,
    hostSessionId: room.hostSessionId,
    timeControl: room.timeControl,
    status: game.status,
    gameId: game.id,
    round: game.round,
    fen: game.chess.fen(),
    turn: game.chess.turn(),
    lastMove: game.lastMove,
    moves: game.moveLog.map((move) => move.san),
    moveLog: game.moveLog,
    clocks: { ...game.clocks },
    clockUpdatedAt: game.lastTick,
    serverNow: Date.now(),
    players: {
      w: publicActor(room.players.w),
      b: publicActor(room.players.b),
    },
    spectators: [...room.spectators.values()].map(publicActor),
    chat: game.chat.slice(-MAX_CHAT),
    drawOffer: game.drawOffer
      ? {
          color: game.drawOffer.color,
          sessionId: game.drawOffer.sessionId,
          displayName:
            (game.drawOffer.color === 'w' ? room.players.w : room.players.b)
              ?.displayName || 'Opponent',
        }
      : null,
    rematchRequests: [...game.rematchRequests.values()].map((entry) => ({
      sessionId: entry.sessionId,
      displayName: entry.displayName,
      color: entry.color,
    })),
    result: game.result,
    createdAt: room.createdAt,
  };
}

function broadcastRoomState(room) {
  if (!io) return;
  io.to(room.id).emit('room:state', roomView(room));
}

function broadcastClock(room) {
  if (!io) return;
  io.to(room.id).emit('match:clock', {
    roomId: room.id,
    gameId: room.game.id,
    turn: room.game.chess.turn(),
    clocks: { ...room.game.clocks },
    serverNow: Date.now(),
    status: room.game.status,
  });
}

function ackError(ack, code, message) {
  if (typeof ack === 'function') ack({ ok: false, code, message });
}

function ackOk(ack, extra = {}) {
  if (typeof ack === 'function') ack({ ok: true, ...extra });
}

function newGameState(timeControl, round = 1) {
  return {
    id: randomId('game_', 8),
    round,
    chess: new Chess(),
    status: 'waiting',
    clocks: {
      w: timeControl.initialMs,
      b: timeControl.initialMs,
    },
    lastTick: null,
    lastMove: null,
    moveLog: [],
    chat: [],
    drawOffer: null,
    rematchRequests: new Map(),
    result: null,
    startedAt: null,
    endedAt: null,
  };
}

function startGame(room) {
  const previousChat = room.game.chat;
  const nextRound = room.game.round + 1;
  room.game = newGameState(room.timeControl, nextRound);
  room.game.chat = previousChat.slice(-MAX_CHAT);
  room.game.status = 'active';
  room.game.startedAt = Date.now();
  room.game.lastTick = Date.now();
  room.game.clocks = {
    w: room.timeControl.initialMs,
    b: room.timeControl.initialMs,
  };
  broadcastRoomState(room);
  broadcastClock(room);
  scheduleLobbyBroadcast();
}

function resultForActor(room, color, actor) {
  const game = room.game;
  const opponent = color === 'w' ? room.players.b : room.players.w;
  const result = !game.result?.winner
    ? 'draw'
    : game.result.winner === color
      ? 'win'
      : 'loss';
  return {
    type: 'online',
    title: `Online match vs ${opponent?.displayName || 'Opponent'}`,
    opponent: opponent?.displayName || 'Opponent',
    result,
    moves: game.moveLog.length,
    reason: REASON_TEXT[game.result?.reason] || game.result?.reason,
    roomId: room.id,
    gameId: game.id,
  };
}

function finishGame(room, { winner = null, reason = 'draw' } = {}) {
  const game = room.game;
  if (game.status !== 'active') return;
  game.status = 'finished';
  game.endedAt = Date.now();
  game.lastTick = null;
  game.drawOffer = null;
  game.rematchRequests.clear();
  const white = room.players.w;
  const black = room.players.b;
  const winnerName =
    winner === 'w' ? white?.displayName : winner === 'b' ? black?.displayName : null;
  const loserName =
    winner === 'w' ? black?.displayName : winner === 'b' ? white?.displayName : null;
  game.result = {
    winner,
    reason,
    reasonText: REASON_TEXT[reason] || reason,
    winnerName: winnerName || null,
    loserName: loserName || null,
    whiteName: white?.displayName || 'White',
    blackName: black?.displayName || 'Black',
    at: Date.now(),
  };

  for (const [color, actor] of [
    ['w', white],
    ['b', black],
  ]) {
    if (actor) appendHistoryForActor(actor, resultForActor(room, color, actor));
  }

  db.matches.push({
    roomId: room.id,
    gameId: game.id,
    white: white?.displayName || null,
    black: black?.displayName || null,
    winner,
    reason,
    moves: game.moveLog.length,
    at: new Date().toISOString(),
  });
  db.matches = db.matches.slice(-500);
  saveStoreSoon();

  io?.to(room.id).emit('match:result', roomView(room).result);
  broadcastRoomState(room);
  scheduleLobbyBroadcast();
}

function deleteRoom(room, reason = 'Room closed') {
  for (const actor of [...currentPlayers(room), ...room.spectators.values()]) {
    disconnectTimers.delete(`${room.id}:${actor.sessionId}`);
  }
  io?.to(room.id).emit('room:closed', { roomId: room.id, reason });
  rooms.delete(room.id);
  scheduleLobbyBroadcast();
}

function attachSocketToRoom(socket, room, actor, color, spectator = false) {
  socket.join(room.id);
  socket.data.roomId = room.id;
  if (spectator) {
    actor.connected = true;
    actor.socketId = socket.id;
    actor.joinedAt = actor.joinedAt || Date.now();
    room.spectators.set(actor.sessionId, actor);
  } else {
    actor.connected = true;
    actor.socketId = socket.id;
    actor.joinedAt = actor.joinedAt || Date.now();
    room.players[color] = actor;
  }
  disconnectTimers.delete(`${room.id}:${actor.sessionId}`);
  socket.emit('room:state', roomView(room));
  broadcastRoomState(room);
  scheduleLobbyBroadcast();
}

function makeActor(session) {
  return {
    ...actorFromSession(session),
    connected: true,
    socketId: null,
    joinedAt: Date.now(),
  };
}

function hasOtherLiveSocket(roomId, sessionId, socketId) {
  if (!io) return false;
  for (const candidate of io.sockets.sockets.values()) {
    if (
      candidate.id !== socketId &&
      candidate.connected &&
      candidate.data.roomId === roomId &&
      candidate.data.sessionId === sessionId
    ) {
      return true;
    }
  }
  return false;
}

function removeSocketFromRoom(socket, room, { forfeit = true, reason = 'leave' } = {}) {
  const sessionId = socket.data.sessionId;
  if (!sessionId || !rooms.has(room.id)) return;
  const found = actorForSessionInRoom(room, sessionId);
  if (!found) return;

  if (found.color && room.game.status === 'active' && forfeit) {
    finishGame(room, {
      winner: found.color === 'w' ? 'b' : 'w',
      reason,
    });
  }

  socket.leave(room.id);
  if (socket.data.roomId === room.id) socket.data.roomId = null;

  if (found.color) {
    room.players[found.color] = null;
    disconnectTimers.delete(`${room.id}:${sessionId}`);
  } else {
    room.spectators.delete(sessionId);
  }

  if (room.hostSessionId === sessionId) {
    const nextHost = room.players.w || room.players.b;
    room.hostSessionId = nextHost?.sessionId || null;
  }

  if (!room.players.w && !room.players.b) {
    deleteRoom(room, 'All players left');
    return;
  }
  broadcastRoomState(room);
  scheduleLobbyBroadcast();
}

function scheduleForfeit(room, sessionId) {
  const key = `${room.id}:${sessionId}`;
  if (disconnectTimers.has(key)) return;
  const timeout = setTimeout(() => {
    disconnectTimers.delete(key);
    if (!rooms.has(room.id)) return;
    if (hasOtherLiveSocket(room.id, sessionId, null)) return;
    const found = actorForSessionInRoom(room, sessionId);
    if (!found || found.actor.connected) return;

    if (found.color && room.game.status === 'active') {
      finishGame(room, {
        winner: found.color === 'w' ? 'b' : 'w',
        reason: 'abandon',
      });
      return;
    }

    if (found.color && room.game.status === 'waiting') {
      room.players[found.color] = null;
      if (!room.players.w && !room.players.b) {
        deleteRoom(room, 'Room closed');
      } else {
        broadcastRoomState(room);
        scheduleLobbyBroadcast();
      }
    } else {
      room.spectators.delete(sessionId);
      broadcastRoomState(room);
    }
  }, DISCONNECT_GRACE_MS);
  disconnectTimers.set(key, timeout);
}

function handleJoin(socket, session, payload, ack, { spectator = false } = {}) {
  if (socket.data.roomId && rooms.has(socket.data.roomId)) {
    ackError(ack, 'ALREADY_IN_ROOM', 'Leave your current room before joining another.');
    return;
  }

  const id = sanitiseText(payload?.roomId, 60);
  const code = sanitiseText(payload?.code, 12).toUpperCase();
  let room = id ? rooms.get(id) : null;
  if (!room && code) {
    room = [...rooms.values()].find((candidate) => candidate.code === code) || null;
  }
  if (!room) {
    ackError(ack, 'ROOM_NOT_FOUND', 'That room does not exist or has closed.');
    return;
  }
  if (room.visibility === 'private' && code !== room.code) {
    ackError(ack, 'INVITE_REQUIRED', 'Enter the room invitation code to join.');
    return;
  }

  const existing = actorForSessionInRoom(room, session.sessionId);
  if (existing) {
    attachSocketToRoom(socket, room, existing.actor, existing.color, !existing.color);
    ackOk(ack, { roomId: room.id, state: roomView(room) });
    return;
  }

  if (spectator || (room.players.w && room.players.b)) {
    const actor = makeActor(session);
    attachSocketToRoom(socket, room, actor, null, true);
    ackOk(ack, { roomId: room.id, state: roomView(room), spectator: true });
    return;
  }

  if (room.game.status === 'finished') {
    ackError(ack, 'ROOM_FINISHED', 'This game has finished. Watch it or choose another room.');
    return;
  }

  const color = room.players.w ? 'b' : 'w';
  const actor = makeActor(session);
  if (!room.hostSessionId) room.hostSessionId = session.sessionId;
  attachSocketToRoom(socket, room, actor, color, false);
  if (room.players.w && room.players.b && room.game.status === 'waiting') {
    startGame(room);
  }
  ackOk(ack, { roomId: room.id, state: roomView(room), color });
}

function handleMove(socket, session, payload, ack) {
  const room = rooms.get(socket.data.roomId);
  if (!room) {
    ackError(ack, 'NOT_IN_ROOM', 'Join a room before moving.');
    return;
  }
  const game = room.game;
  if (game.status !== 'active') {
    ackError(ack, 'GAME_NOT_ACTIVE', 'The game is not active.');
    return;
  }
  const found = actorForSessionInRoom(room, session.sessionId);
  if (!found?.color) {
    ackError(ack, 'SPECTATOR', 'Spectators cannot move pieces.');
    return;
  }
  const turn = game.chess.turn();
  if (found.color !== turn) {
    ackError(ack, 'NOT_YOUR_TURN', 'It is not your turn.');
    return;
  }

  const now = Date.now();
  const elapsed = now - (game.lastTick || now);
  game.clocks[turn] = Math.max(0, game.clocks[turn] - elapsed);
  game.lastTick = now;
  if (game.clocks[turn] <= 0) {
    game.clocks[turn] = 0;
    finishGame(room, { winner: turn === 'w' ? 'b' : 'w', reason: 'timeout' });
    ackOk(ack, { state: roomView(room) });
    return;
  }

  const from = sanitiseText(payload?.from, 2).toLowerCase();
  const to = sanitiseText(payload?.to, 2).toLowerCase();
  const promotion = ['q', 'r', 'b', 'n'].includes(payload?.promotion)
    ? payload.promotion
    : 'q';

  let move;
  try {
    move = game.chess.move({ from, to, promotion });
  } catch {
    move = null;
  }
  if (!move) {
    ackError(ack, 'ILLEGAL_MOVE', 'That move is not legal in this position.');
    return;
  }

  game.clocks[found.color] += room.timeControl.incrementMs;
  game.lastTick = now;
  game.lastMove = { from: move.from, to: move.to };
  game.drawOffer = null;
  game.moveLog.push({
    san: move.san,
    from: move.from,
    to: move.to,
    color: found.color,
  });

  const chess = game.chess;
  const finished = (() => {
    if (chess.isCheckmate()) {
      finishGame(room, {
        winner: found.color,
        reason: 'checkmate',
      });
      return true;
    }
    if (chess.isStalemate()) {
      finishGame(room, { winner: null, reason: 'stalemate' });
      return true;
    }
    if (chess.isThreefoldRepetition()) {
      finishGame(room, { winner: null, reason: 'threefold' });
      return true;
    }
    if (chess.isInsufficientMaterial()) {
      finishGame(room, { winner: null, reason: 'insufficient' });
      return true;
    }
    if (chess.isDraw()) {
      finishGame(room, { winner: null, reason: 'fifty' });
      return true;
    }
    return false;
  })();

  if (!finished) {
    broadcastRoomState(room);
    broadcastClock(room);
  }
  ackOk(ack, { state: roomView(room), move: move.san });
}

function handleChat(socket, session, payload, ack) {
  const room = rooms.get(socket.data.roomId);
  if (!room) {
    ackError(ack, 'NOT_IN_ROOM', 'Join a room to chat.');
    return;
  }
  const found = actorForSessionInRoom(room, session.sessionId);
  if (!found) {
    ackError(ack, 'NOT_IN_ROOM', 'Join a room to chat.');
    return;
  }
  const now = Date.now();
  if (socket.data.lastChatAt && now - socket.data.lastChatAt < 700) {
    ackError(ack, 'CHAT_RATE_LIMIT', 'Give the room a moment between messages.');
    return;
  }
  const message = sanitiseText(payload?.message, CHAT_LENGTH);
  if (!message) {
    ackError(ack, 'EMPTY_MESSAGE', 'Write a message first.');
    return;
  }
  socket.data.lastChatAt = now;
  const chat = {
    id: randomId('chat_', 5),
    roomId: room.id,
    at: now,
    text: message,
    from: {
      sessionId: session.sessionId,
      displayName: session.displayName,
      avatarSeed: session.avatarSeed,
      role: session.role,
    },
    spectator: !found.color,
    color: found.color,
  };
  room.game.chat.push(chat);
  room.game.chat = room.game.chat.slice(-MAX_CHAT);
  io?.to(room.id).emit('match:chat', chat);
  ackOk(ack, { chat });
}

function setupClock() {
  if (clockTimer) clearInterval(clockTimer);
  clockTimer = setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      const game = room.game;
      if (game.status !== 'active' || !game.lastTick) continue;
      const turn = game.chess.turn();
      game.clocks[turn] = Math.max(0, game.clocks[turn] - (now - game.lastTick));
      game.lastTick = now;
      if (game.clocks[turn] <= 0) {
        game.clocks[turn] = 0;
        finishGame(room, {
          winner: turn === 'w' ? 'b' : 'w',
          reason: 'timeout',
        });
      } else {
        broadcastClock(room);
      }
    }
  }, 1000);
}

export function configureRealtime(server) {
  io = server;

  io.use((socket, next) => {
    const cookies = parseCookies(socket.handshake.headers.cookie || '');
    const session = getSessionByToken(cookies[SESSION_COOKIE]);
    if (!session) {
      next(new Error('AUTH_REQUIRED'));
      return;
    }
    socket.data.token = cookies[SESSION_COOKIE];
    socket.data.sessionId = session.sessionId;
    socket.data.displayName = session.displayName;
    next();
  });

  io.on('connection', (socket) => {
    const session = getSessionByToken(socket.data.token);
    if (!session) {
      socket.disconnect(true);
      return;
    }
    socket.data.session = session;
    socket.data.sessionId = session.sessionId;
    onlineSessions.add(session.sessionId);
    connectionCounts.set(
      session.sessionId,
      (connectionCounts.get(session.sessionId) || 0) + 1,
    );

    // Reconnect: attach to a room that already holds this session.
    const existingRoom = [...rooms.values()].find((room) => {
      const found = actorForSessionInRoom(room, session.sessionId);
      return Boolean(found);
    });
    if (existingRoom) {
      const found = actorForSessionInRoom(existingRoom, session.sessionId);
      if (found) {
        socket.data.roomId = existingRoom.id;
        socket.join(existingRoom.id);
        found.actor.connected = true;
        found.actor.socketId = socket.id;
        disconnectTimers.delete(`${existingRoom.id}:${session.sessionId}`);
        socket.emit('room:state', roomView(existingRoom));
        broadcastRoomState(existingRoom);
      }
    }

    socket.emit('lobby:snapshot', getLobbySnapshot());
    scheduleLobbyBroadcast();

    const liveSession = () => {
      const nextSession = getSessionByToken(socket.data.token);
      if (!nextSession) {
        socket.emit('auth:expired');
        socket.disconnect(true);
        return null;
      }
      socket.data.session = nextSession;
      return nextSession;
    };

    const guarded = (handler) => (payload, ack) => {
      const nextSession = liveSession();
      if (!nextSession) {
        ackError(ack, 'AUTH_REQUIRED', 'Your session has expired. Sign in again.');
        return;
      }
      handler(nextSession, payload || {}, ack);
    };

    socket.on(
      'lobby:request',
      guarded((_session, _payload, ack) => {
        const snapshot = getLobbySnapshot();
        socket.emit('lobby:snapshot', snapshot);
        ackOk(ack, { snapshot });
      }),
    );

    socket.on(
      'room:create',
      guarded((nextSession, payload, ack) => {
        if (socket.data.roomId && rooms.has(socket.data.roomId)) {
          ackError(ack, 'ALREADY_IN_ROOM', 'Leave your current room first.');
          return;
        }
        const visibility = payload.visibility === 'private' ? 'private' : 'public';
        const roomName =
          sanitiseText(payload.name, 40) || `${nextSession.displayName}'s Room`;
        const timeControl = timeControlFromInput(payload.timeControl);
        const room = {
          id: randomId('room_'),
          code: roomCode(),
          name: roomName,
          visibility,
          hostSessionId: nextSession.sessionId,
          timeControl,
          players: { w: null, b: null },
          spectators: new Map(),
          createdAt: Date.now(),
          game: newGameState(timeControl, 0),
        };
        rooms.set(room.id, room);
        const actor = makeActor(nextSession);
        attachSocketToRoom(socket, room, actor, 'w', false);
        ackOk(ack, { roomId: room.id, state: roomView(room), color: 'w' });
        scheduleLobbyBroadcast();
      }),
    );

    socket.on(
      'room:join',
      guarded((nextSession, payload, ack) => {
        handleJoin(socket, nextSession, payload, ack, {
          spectator: Boolean(payload.asSpectator),
        });
      }),
    );

    socket.on(
      'room:spectate',
      guarded((nextSession, payload, ack) => {
        handleJoin(socket, nextSession, payload, ack, { spectator: true });
      }),
    );

    socket.on(
      'room:request-state',
      guarded((_nextSession, _payload, ack) => {
        const room = rooms.get(socket.data.roomId);
        if (!room) {
          ackOk(ack, { state: null });
          return;
        }
        const view = roomView(room);
        socket.emit('room:state', view);
        ackOk(ack, { state: view });
      }),
    );

    socket.on(
      'room:leave',
      guarded((_nextSession, _payload, ack) => {
        const room = rooms.get(socket.data.roomId);
        if (room) removeSocketFromRoom(socket, room);
        socket.emit('room:left');
        ackOk(ack);
        scheduleLobbyBroadcast();
      }),
    );

    socket.on(
      'match:move',
      guarded((nextSession, payload, ack) => {
        handleMove(socket, nextSession, payload, ack);
      }),
    );

    socket.on(
      'match:chat',
      guarded((nextSession, payload, ack) => {
        handleChat(socket, nextSession, payload, ack);
      }),
    );

    socket.on(
      'match:resign',
      guarded((nextSession, _payload, ack) => {
        const room = rooms.get(socket.data.roomId);
        if (!room || room.game.status !== 'active') {
          ackError(ack, 'GAME_NOT_ACTIVE', 'The game is not active.');
          return;
        }
        const found = actorForSessionInRoom(room, nextSession.sessionId);
        if (!found?.color) {
          ackError(ack, 'SPECTATOR', 'Spectators cannot resign.');
          return;
        }
        finishGame(room, {
          winner: found.color === 'w' ? 'b' : 'w',
          reason: 'resign',
        });
        ackOk(ack, { state: roomView(room) });
      }),
    );

    socket.on(
      'match:draw-offer',
      guarded((nextSession, _payload, ack) => {
        const room = rooms.get(socket.data.roomId);
        if (!room || room.game.status !== 'active') {
          ackError(ack, 'GAME_NOT_ACTIVE', 'The game is not active.');
          return;
        }
        const found = actorForSessionInRoom(room, nextSession.sessionId);
        if (!found?.color) {
          ackError(ack, 'SPECTATOR', 'Spectators cannot offer a draw.');
          return;
        }
        if (room.game.drawOffer) {
          ackError(ack, 'DRAW_PENDING', 'A draw offer is already pending.');
          return;
        }
        room.game.drawOffer = {
          color: found.color,
          sessionId: nextSession.sessionId,
        };
        broadcastRoomState(room);
        ackOk(ack, { state: roomView(room) });
      }),
    );

    socket.on(
      'match:draw-respond',
      guarded((nextSession, payload, ack) => {
        const room = rooms.get(socket.data.roomId);
        if (!room || room.game.status !== 'active' || !room.game.drawOffer) {
          ackError(ack, 'NO_DRAW_OFFER', 'There is no draw offer to answer.');
          return;
        }
        const found = actorForSessionInRoom(room, nextSession.sessionId);
        if (!found?.color || found.color === room.game.drawOffer.color) {
          ackError(ack, 'NOT_OPPONENT', 'Only the opponent can answer the draw offer.');
          return;
        }
        if (payload.accept) {
          finishGame(room, { winner: null, reason: 'agreement' });
        } else {
          room.game.drawOffer = null;
          broadcastRoomState(room);
        }
        ackOk(ack, { state: roomView(room) });
      }),
    );

    socket.on(
      'match:rematch',
      guarded((nextSession, _payload, ack) => {
        const room = rooms.get(socket.data.roomId);
        if (!room || room.game.status !== 'finished') {
          ackError(ack, 'GAME_NOT_FINISHED', 'The game is not finished.');
          return;
        }
        const found = actorForSessionInRoom(room, nextSession.sessionId);
        if (!found?.color) {
          ackError(ack, 'SPECTATOR', 'Spectators cannot request a rematch.');
          return;
        }
        if (!room.players.w || !room.players.b) {
          ackError(ack, 'OPPONENT_MISSING', 'Your opponent has left the room.');
          return;
        }
        room.game.rematchRequests.set(nextSession.sessionId, {
          sessionId: nextSession.sessionId,
          displayName: nextSession.displayName,
          color: found.color,
        });
        if (room.game.rematchRequests.size >= 2) {
          const white = room.players.w;
          room.players.w = room.players.b;
          room.players.b = white;
          startGame(room);
        } else {
          broadcastRoomState(room);
        }
        ackOk(ack, { state: roomView(room) });
      }),
    );

    socket.on('disconnect', () => {
      const count = Math.max(1, connectionCounts.get(session.sessionId) || 1) - 1;
      if (count <= 0) {
        connectionCounts.delete(session.sessionId);
        onlineSessions.delete(session.sessionId);
      } else {
        connectionCounts.set(session.sessionId, count);
      }

      const room = rooms.get(socket.data.roomId);
      if (!room || socket.data.roomId == null) {
        scheduleLobbyBroadcast();
        return;
      }
      if (hasOtherLiveSocket(room.id, session.sessionId, socket.id)) {
        return;
      }
      const found = actorForSessionInRoom(room, session.sessionId);
      if (!found) return;
      if (found.actor.socketId && found.actor.socketId !== socket.id) return;
      found.actor.connected = false;
      if (socket.data.roomId === room.id) socket.data.roomId = null;
      scheduleForfeit(room, session.sessionId);
      broadcastRoomState(room);
      scheduleLobbyBroadcast();
    });
  });

  setupClock();
  const sweep = setInterval(() => {
    // Session cleanup is handled by the HTTP layer; realtime only expires rooms
    // that have no connected humans for an extended period.
    for (const room of rooms.values()) {
      if (room.game.status === 'finished' && !currentPlayers(room).some((p) => p.connected)) {
        deleteRoom(room, 'Room closed after inactivity');
      }
    }
  }, 30 * 60 * 1000);
  if (sweep.unref) sweep.unref();
  if (clockTimer.unref) clockTimer.unref();
}

export function getRoomCount() {
  return rooms.size;
}

export function parseSessionCookie(header = '') {
  return parseCookies(header)[SESSION_COOKIE] || null;
}
