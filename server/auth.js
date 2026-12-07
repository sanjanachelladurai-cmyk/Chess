import crypto from 'node:crypto';
import { db, saveStore, saveStoreSoon } from './store.js';

export const SESSION_COOKIE = 'cv_session';

const parsedGuestTtl = Number(process.env.GUEST_TTL_MS);
const parsedMemberTtl = Number(process.env.MEMBER_TTL_MS);

export const GUEST_TTL_MS =
  Number.isFinite(parsedGuestTtl) && parsedGuestTtl > 0
    ? parsedGuestTtl
    : 2 * 60 * 60 * 1000;
export const MEMBER_TTL_MS =
  Number.isFinite(parsedMemberTtl) && parsedMemberTtl > 0
    ? parsedMemberTtl
    : 7 * 24 * 60 * 60 * 1000;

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

const sessions = new Map();
const expiredSessions = new Map();

export class AuthError extends Error {
  constructor(code, message, status = 400) {
    super(message || code);
    this.name = 'AuthError';
    this.code = code;
    this.status = status;
  }
}

function randomHex(bytes = 16) {
  return crypto.randomBytes(bytes).toString('hex');
}

function randomDigits(length = 4) {
  return String(crypto.randomInt(0, 10 ** length)).padStart(length, '0');
}

export function sanitiseDisplayName(input) {
  return String(input || '')
    .replace(/[<>{}[\]\\/|`~^]/g, '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
}

function normaliseEmail(input) {
  return String(input || '').trim().toLowerCase();
}

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString('hex');
}

function passwordMatches(password, account) {
  try {
    const candidate = Buffer.from(hashPassword(password, account.passwordSalt), 'hex');
    const expected = Buffer.from(account.passwordHash, 'hex');
    return (
      candidate.length === expected.length &&
      crypto.timingSafeEqual(candidate, expected)
    );
  } catch {
    return false;
  }
}

function permissionsFor(role) {
  return role === 'guest' ? { ...GUEST_PERMISSIONS } : { ...MEMBER_PERMISSIONS };
}

function actorIdFor(role, value) {
  return role === 'guest' ? value.guestId : value.userId;
}

function createSessionRecord(actor) {
  const isGuest = actor.role === 'guest';
  const now = Date.now();
  return {
    token: randomHex(32),
    sessionId: `ses_${randomHex(12)}`,
    role: actor.role,
    actorId: actor.actorId,
    guestId: isGuest ? actor.actorId : undefined,
    userId: isGuest ? undefined : actor.actorId,
    displayName: actor.displayName,
    email: isGuest ? undefined : actor.email,
    avatarSeed: actor.avatarSeed,
    createdAt: now,
    expiresAt: now + (isGuest ? GUEST_TTL_MS : MEMBER_TTL_MS),
    permissions: permissionsFor(actor.role),
    restrictions: isGuest ? [...GUEST_RESTRICTIONS] : [],
    upgradedFromGuest: actor.upgradedFromGuest || null,
    migratedMatches: actor.migratedMatches || 0,
  };
}

function historyKeyFor(role) {
  return role === 'guest' ? 'guestHistory' : 'userHistory';
}

function historyForActor(role, actorId) {
  const key = historyKeyFor(role);
  const history = db[key][actorId];
  return Array.isArray(history) ? history : [];
}

function historyCount(session) {
  return historyForActor(session.role, session.actorId).length;
}

export function sessionView(session) {
  if (!session) return null;
  const view = {
    sessionId: session.sessionId,
    role: session.role,
    actorId: session.actorId,
    displayName: session.displayName,
    avatarSeed: session.avatarSeed,
    createdAt: session.createdAt,
    expiresAt: session.expiresAt,
    permissions: { ...session.permissions },
    restrictions: [...session.restrictions],
    historyCount: historyCount(session),
  };
  if (session.role === 'guest') view.guestId = session.guestId;
  else view.email = session.email;
  if (session.upgradedFromGuest) view.upgradedFromGuest = session.upgradedFromGuest;
  if (session.migratedMatches) view.migratedMatches = session.migratedMatches;
  return view;
}

export function actorFromSession(session) {
  if (!session) return null;
  return {
    sessionId: session.sessionId,
    role: session.role,
    actorId: session.actorId,
    displayName: session.displayName,
    avatarSeed: session.avatarSeed,
  };
}

function forgetSession(token, { expired = false } = {}) {
  const record = sessions.get(token);
  if (!record) return null;
  sessions.delete(token);
  if (expired) {
    expiredSessions.set(token, { role: record.role, at: Date.now() });
  }
  if (record.role === 'guest') {
    delete db.guestHistory[record.guestId];
    saveStoreSoon();
  }
  return record;
}

function destroyPreviousSession(token) {
  if (!token) return;
  forgetSession(token, { expired: false });
  expiredSessions.delete(token);
}

export function getSessionByToken(token) {
  if (!token) return null;
  const record = sessions.get(token);
  if (!record) return null;
  if (record.expiresAt <= Date.now()) {
    forgetSession(token, { expired: true });
    return null;
  }
  return record;
}

export function getExpiredSessionRole(token) {
  const entry = expiredSessions.get(token);
  if (!entry) return null;
  if (Date.now() - entry.at > 10 * 60 * 1000) {
    expiredSessions.delete(token);
    return null;
  }
  return entry.role;
}

export function destroySession(token) {
  expiredSessions.delete(token);
  return forgetSession(token, { expired: false });
}

export function createGuestSession(displayName, previousToken) {
  const name =
    sanitiseDisplayName(displayName) || `Guest_${randomDigits(4)}`;
  destroyPreviousSession(previousToken);

  const guestId = `CV-G-${randomHex(3).toUpperCase()}`;
  const record = createSessionRecord({
    role: 'guest',
    actorId: guestId,
    displayName: name,
    avatarSeed: randomHex(4),
  });
  sessions.set(record.token, record);
  db.guestHistory[guestId] = [];
  saveStoreSoon();
  return record;
}

export function loginUser({ email, password }, previousToken) {
  const cleanEmail = normaliseEmail(email);
  if (!cleanEmail || !password) {
    throw new AuthError('MISSING_FIELDS', 'Enter your email and password.');
  }
  const account = db.users.find((user) => user.email === cleanEmail);
  if (!account || !passwordMatches(password, account)) {
    throw new AuthError(
      'INVALID_CREDENTIALS',
      'Email or password is incorrect.',
      401,
    );
  }

  destroyPreviousSession(previousToken);
  const record = createSessionRecord({
    role: 'member',
    actorId: account.id,
    displayName: account.name,
    email: account.email,
    avatarSeed: account.avatarSeed,
  });
  sessions.set(record.token, record);
  return record;
}

export function registerUser(
  { name, email, password, migrateGuest = true },
  previousToken,
) {
  const cleanName = sanitiseDisplayName(name);
  const cleanEmail = normaliseEmail(email);
  if (cleanName.length < 2) {
    throw new AuthError('INVALID_NAME', 'Choose a player name (2+ characters).');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new AuthError('INVALID_EMAIL', 'Enter a valid email address.');
  }
  if (String(password || '').length < 8) {
    throw new AuthError('WEAK_PASSWORD', 'Use at least 8 characters for your password.');
  }
  if (String(password).length > 128) {
    throw new AuthError('WEAK_PASSWORD', 'Password is too long.');
  }
  if (db.users.some((user) => user.email === cleanEmail)) {
    throw new AuthError('EMAIL_TAKEN', 'An account with this email already exists.', 409);
  }

  const previousSession = previousToken ? getSessionByToken(previousToken) : null;
  const migratingGuest =
    previousSession?.role === 'guest' && migrateGuest ? previousSession : null;
  const migratedHistory = migratingGuest
    ? [...historyForActor('guest', migratingGuest.guestId)]
    : [];

  const salt = randomHex(16);
  const account = {
    id: `CV-U-${randomHex(4).toUpperCase()}`,
    name: cleanName,
    email: cleanEmail,
    passwordSalt: salt,
    passwordHash: hashPassword(password, salt),
    avatarSeed: randomHex(4),
    createdAt: Date.now(),
    upgradedFromGuest: migratingGuest?.guestId || null,
  };
  db.users.push(account);
  db.userHistory[account.id] = migratedHistory;
  if (migratingGuest) delete db.guestHistory[migratingGuest.guestId];
  saveStore();

  destroyPreviousSession(previousToken);
  const record = createSessionRecord({
    role: 'member',
    actorId: account.id,
    displayName: account.name,
    email: account.email,
    avatarSeed: account.avatarSeed,
    upgradedFromGuest: account.upgradedFromGuest,
    migratedMatches: migratedHistory.length,
  });
  sessions.set(record.token, record);
  return record;
}

function cleanHistoryEntry(entry) {
  const allowedTypes = new Set(['ai', 'puzzle', 'online']);
  const allowedResults = new Set(['win', 'loss', 'draw', 'solved']);
  const type = allowedTypes.has(entry?.type) ? entry.type : 'ai';
  const result = allowedResults.has(entry?.result) ? entry.result : 'draw';
  const text = (value, max) =>
    String(value || '')
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .replace(/[<>]/g, '')
      .trim()
      .slice(0, max);

  return {
    id: `m_${randomHex(6)}`,
    at: Date.now(),
    type,
    result,
    title: text(entry?.title, 90) || 'ChessVerse match',
    opponent: text(entry?.opponent, 60) || 'Opponent',
    moves: Math.max(0, Math.min(1000, Number(entry?.moves) || 0)),
    reason: text(entry?.reason, 40) || undefined,
    roomId: text(entry?.roomId, 40) || undefined,
    gameId: text(entry?.gameId, 40) || undefined,
  };
}

export function appendHistoryForActor(actor, entry) {
  if (!actor) return null;
  if (actor.role === 'guest') {
    const active = [...sessions.values()].some(
      (session) =>
        session.role === 'guest' &&
        session.guestId === actor.actorId &&
        session.expiresAt > Date.now(),
    );
    if (!active) return null;
  } else if (!db.users.some((user) => user.id === actor.actorId)) {
    return null;
  }

  const key = historyKeyFor(actor.role);
  const list = db[key][actor.actorId] || [];
  const record = cleanHistoryEntry(entry);
  db[key][actor.actorId] = [record, ...list].slice(0, actor.role === 'guest' ? 100 : 500);
  saveStoreSoon();
  return record;
}

export function recordHistoryForSession(session, entry) {
  if (!session) throw new AuthError('NO_SESSION', 'No active session.', 401);
  return appendHistoryForActor(actorFromSession(session), entry);
}

export function getHistoryForSession(session) {
  if (!session) throw new AuthError('NO_SESSION', 'No active session.', 401);
  return historyForActor(session.role, session.actorId);
}

export function sweepSessions() {
  const now = Date.now();
  for (const [token, record] of sessions) {
    if (record.expiresAt <= now) forgetSession(token, { expired: true });
  }
  for (const [token, entry] of expiredSessions) {
    if (now - entry.at > 10 * 60 * 1000) expiredSessions.delete(token);
  }
}

export function countSessions() {
  return sessions.size;
}

export function guestHistoryKeyExists(guestId) {
  return Object.prototype.hasOwnProperty.call(db.guestHistory, guestId);
}
