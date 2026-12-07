/**
 * ChessVerse session service — server-backed sessions.
 *
 * Authentication, guest identities, permissions and history are owned by the
 * ChessVerse Node server. The browser only keeps an in-memory cache of the
 * public session view; the credential itself lives in an httpOnly cookie that
 * JavaScript cannot read.
 */

const API_BASE = (
  import.meta.env?.VITE_API_BASE ||
  import.meta.env?.VITE_AUTH_API_BASE ||
  ''
).replace(/\/$/, '');

export const GUEST_TTL_MS = 2 * 60 * 60 * 1000;
export const MEMBER_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const REMOTE_CONTRACT = {
  createGuest: 'POST /api/auth/guest',
  register: 'POST /api/auth/register',
  login: 'POST /api/auth/login',
  logout: 'POST /api/auth/logout',
  session: 'GET /api/auth/session',
  history: 'GET /api/history',
  recordMatch: 'POST /api/history',
  lobby: 'GET /api/lobby',
};

export const GUEST_PERMISSIONS = Object.freeze({
  playAI: true,
  playOnline: true,
  joinPublicRooms: true,
  joinPrivateRooms: true,
  chatInMatch: true,
  viewSessionHistory: true,
  saveStats: false,
  accessRankings: false,
  permanentProfile: false,
  retainData: false,
});

export const MEMBER_PERMISSIONS = Object.freeze(
  Object.fromEntries(Object.keys(GUEST_PERMISSIONS).map((key) => [key, true])),
);

export const GUEST_RESTRICTIONS = Object.freeze([
  'Statistics are not saved permanently',
  'Global rankings are unavailable',
  'No permanent profile can be created',
  'All guest data is erased when the session expires',
]);

export class SessionError extends Error {
  constructor(code, message) {
    super(message || code);
    this.name = 'SessionError';
    this.code = code;
  }
}

let currentSession = null;
let bootstrapPromise = null;
let lastExpired = false;
let lastExpiredGuest = false;
let lastError = null;
const listeners = new Set();

function setCachedSession(session) {
  currentSession = session || null;
  for (const listener of listeners) {
    try {
      listener(currentSession);
    } catch {
      /* a subscriber must not break the auth service */
    }
  }
}

export function subscribeSession(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getSession() {
  return currentSession;
}

export function getAuthMeta() {
  return {
    expired: lastExpired,
    expiredGuest: lastExpiredGuest,
    error: lastError,
  };
}

export function hasExpiredGuestSession() {
  return lastExpiredGuest;
}

export function isBackendConfigured() {
  return true;
}

async function request(path, { method = 'GET', body } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    lastError = 'Could not reach the ChessVerse server. Check your connection and try again.';
    throw new SessionError('NETWORK_ERROR', lastError);
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      data?.message || `The server could not complete that request (${response.status}).`;
    lastError = message;
    throw new SessionError(data?.code || `HTTP_${response.status}`, message);
  }

  lastError = null;
  return data;
}

export async function bootstrapSession({ force = false } = {}) {
  if (bootstrapPromise && !force) return bootstrapPromise;
  bootstrapPromise = (async () => {
    try {
      const data = await request('/api/auth/session');
      lastExpired = Boolean(data?.expired);
      lastExpiredGuest = Boolean(data?.expiredGuest);
      setCachedSession(data?.session || null);
      return currentSession;
    } catch (error) {
      // Keep the UI usable when the server is temporarily unreachable, but do
      // not invent a local identity. The protected route will show the login
      // screen with a clear connection error.
      lastExpired = false;
      lastExpiredGuest = false;
      setCachedSession(null);
      throw error;
    } finally {
      bootstrapPromise = null;
    }
  })();
  return bootstrapPromise;
}

export async function createGuestSession({ displayName } = {}) {
  const data = await request('/api/auth/guest', {
    method: 'POST',
    body: { displayName: sanitiseDisplayName(displayName) },
  });
  lastExpired = false;
  lastExpiredGuest = false;
  setCachedSession(data.session);
  return data.session;
}

export async function login({ email, password }) {
  const data = await request('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  lastExpired = false;
  lastExpiredGuest = false;
  setCachedSession(data.session);
  return data.session;
}

export async function registerAccount({
  name,
  email,
  password,
  migrateGuest = true,
}) {
  const data = await request('/api/auth/register', {
    method: 'POST',
    body: {
      name: sanitiseDisplayName(name),
      email,
      password,
      migrateGuest: Boolean(migrateGuest),
    },
  });
  lastExpired = false;
  lastExpiredGuest = false;
  setCachedSession(data.session);
  return data.session;
}

export async function endSession() {
  try {
    await request('/api/auth/logout', { method: 'POST' });
  } catch {
    // Logging out locally still clears the in-memory identity. If the network
    // failed the server session will expire on its own.
  }
  setCachedSession(null);
}

export async function getHistory(session = currentSession) {
  if (!session) return [];
  const data = await request('/api/history');
  return Array.isArray(data?.entries) ? data.entries : [];
}

export async function recordMatch(session, entry) {
  if (!session) throw new SessionError('NO_SESSION', 'No active session.');
  const data = await request('/api/history', {
    method: 'POST',
    body: entry,
  });
  if (data?.session) setCachedSession(data.session);
  return data?.entry || null;
}

export function guestHistoryCount(session = currentSession) {
  return Number(session?.historyCount) || 0;
}

export function can(session, permission) {
  return Boolean(session?.permissions?.[permission]);
}

export function requirePermission(session, permission) {
  if (!can(session, permission)) {
    throw new SessionError('PERMISSION_DENIED', `Guest sessions cannot ${permission}.`);
  }
  return true;
}

export function sanitiseDisplayName(input) {
  return String(input || '')
    .replace(/[<>{}[\]\\/|`~^]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
}

export function sessionRemaining(session) {
  if (!session) return 0;
  return Math.max(0, session.expiresAt - Date.now());
}

export function formatRemaining(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (total >= 86400) {
    return `${Math.floor(total / 86400)}d ${Math.floor((total % 86400) / 3600)}h`;
  }
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function initialsFor(name) {
  return (
    String(name || 'G')
      .split(/[\s_-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('') || 'G'
  );
}
