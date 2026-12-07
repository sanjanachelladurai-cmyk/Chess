import { io } from 'socket.io-client';

const SOCKET_URL = (import.meta.env?.VITE_SOCKET_URL || '').replace(/\/$/, '');

let socket = null;

export class MultiplayerError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = 'MultiplayerError';
    this.code = code;
  }
}

export function isMultiplayerConfigured() {
  return true;
}

export function getSocket() {
  if (socket) return socket;
  socket = io(SOCKET_URL || undefined, {
    path: '/socket.io',
    withCredentials: true,
    autoConnect: false,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 600,
    reconnectionDelayMax: 4000,
    timeout: 10_000,
  });
  return socket;
}

export function connectMultiplayer() {
  const instance = getSocket();
  if (!instance.connected && !instance.active) instance.connect();
  return instance;
}

export function ensureConnected(timeout = 10_000) {
  const instance = getSocket();
  if (instance.connected) return Promise.resolve(instance);
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new MultiplayerError('CONNECT_TIMEOUT', 'The multiplayer server did not respond.'));
    }, timeout);
    const onConnect = () => {
      cleanup();
      resolve(instance);
    };
    const onError = (error) => {
      cleanup();
      reject(
        new MultiplayerError(
          error?.message === 'AUTH_REQUIRED' ? 'AUTH_REQUIRED' : 'CONNECT_ERROR',
          error?.message === 'AUTH_REQUIRED'
            ? 'Your session has expired. Sign in again to play online.'
            : 'Could not reach the multiplayer server. Check that the backend is running.',
        ),
      );
    };
    function cleanup() {
      clearTimeout(timer);
      instance.off('connect', onConnect);
      instance.off('connect_error', onError);
    }
    instance.once('connect', onConnect);
    instance.once('connect_error', onError);
    if (!instance.active) instance.connect();
  });
}

export function disconnectMultiplayer() {
  if (!socket) return;
  socket.removeAllListeners();
  socket.disconnect();
  socket = null;
}

function request(event, payload = {}, timeout = 8_000) {
  const instance = getSocket();
  if (!instance.connected) {
    return Promise.reject(
      new MultiplayerError('NOT_CONNECTED', 'The multiplayer connection is not ready yet.'),
    );
  }
  return new Promise((resolve, reject) => {
    instance.timeout(timeout).emit(event, payload, (error, response) => {
      if (error) {
        reject(new MultiplayerError('TIMEOUT', 'The server did not reply in time.'));
        return;
      }
      if (!response?.ok) {
        reject(
          new MultiplayerError(
            response?.code || 'REQUEST_FAILED',
            response?.message || 'The server could not complete that action.',
          ),
        );
        return;
      }
      resolve(response);
    });
  });
}

export function requestLobby() {
  const instance = getSocket();
  if (instance.connected) instance.emit('lobby:request', {}, () => {});
}

export function requestRoomState() {
  const instance = getSocket();
  if (instance.connected) instance.emit('room:request-state', {}, () => {});
}

export function createRoom({ name, visibility = 'public', timeControl }) {
  return request('room:create', { name, visibility, timeControl });
}

export function joinRoom({ roomId, code, asSpectator = false }) {
  return request('room:join', { roomId, code, asSpectator });
}

export function spectateRoom({ roomId, code }) {
  return request('room:spectate', { roomId, code });
}

export function leaveRoom() {
  return request('room:leave');
}

export function sendMove({ roomId, from, to, promotion = 'q' }) {
  return request('match:move', { roomId, from, to, promotion });
}

export function sendChat({ roomId, message }) {
  return request('match:chat', { roomId, message });
}

export function resignGame({ roomId }) {
  return request('match:resign', { roomId });
}

export function offerDraw({ roomId }) {
  return request('match:draw-offer', { roomId });
}

export function respondToDraw({ roomId, accept }) {
  return request('match:draw-respond', { roomId, accept: Boolean(accept) });
}

export function requestRematch({ roomId }) {
  return request('match:rematch', { roomId });
}
