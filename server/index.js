import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { Server as SocketServer } from 'socket.io';
import {
  AuthError,
  createGuestSession,
  destroySession,
  getExpiredSessionRole,
  getHistoryForSession,
  getSessionByToken,
  loginUser,
  recordHistoryForSession,
  registerUser,
  SESSION_COOKIE,
  sessionView,
  sweepSessions,
} from './auth.js';
import { configureRealtime, getLobbySnapshot } from './realtime.js';
import { saveStore } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const PORT = Number(process.env.PORT) || 3001;
const COOKIE_SECURE =
  process.env.COOKIE_SECURE != null
    ? String(process.env.COOKIE_SECURE).toLowerCase() === 'true'
    : process.env.NODE_ENV === 'production';

const app = express();
const httpServer = http.createServer(app);

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '32kb' }));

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

app.use((req, _res, next) => {
  req.cookies = parseCookies(req.headers.cookie || '');
  next();
});

const configuredOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

function isAllowedOrigin(origin) {
  if (!origin) return true;
  try {
    const url = new URL(origin);
    if (['localhost', '127.0.0.1', '::1'].includes(url.hostname)) return true;
  } catch {
    return false;
  }
  if (configuredOrigins.includes(origin)) return true;
  if (process.env.APP_ORIGIN && origin === process.env.APP_ORIGIN) return true;
  return false;
}

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    const ownOrigin = `${req.protocol}://${req.get('host')}`;
    const allowed = origin === ownOrigin || isAllowedOrigin(origin);
    if (!allowed) {
      res.status(403).json({
        ok: false,
        code: 'ORIGIN_DENIED',
        message: 'This origin is not allowed to use the ChessVerse API.',
      });
      return;
    }
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  next();
});

function sessionToken(req) {
  return req.cookies[SESSION_COOKIE] || null;
}

function cookieOptions(maxAge) {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: COOKIE_SECURE,
    path: '/',
    ...(maxAge ? { maxAge } : {}),
  };
}

function setSessionCookie(res, session) {
  res.cookie(SESSION_COOKIE, session.token, cookieOptions(session.expiresAt - Date.now()));
}

function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions());
}

function sendError(res, status, code, message) {
  res.status(status).json({ ok: false, code, message });
}

function requireSession(req, res, next) {
  const session = getSessionByToken(sessionToken(req));
  if (!session) {
    sendError(res, 401, 'AUTH_REQUIRED', 'Sign in or continue as a guest.');
    return;
  }
  req.session = session;
  next();
}

function rateLimit({ limit = 30, windowMs = 60_000 } = {}) {
  const buckets = new Map();
  return (req, res, next) => {
    const key = `${req.ip}:${req.path}`;
    const now = Date.now();
    const bucket = buckets.get(key) || { count: 0, resetAt: now + windowMs };
    if (now > bucket.resetAt) {
      bucket.count = 0;
      bucket.resetAt = now + windowMs;
    }
    bucket.count += 1;
    buckets.set(key, bucket);
    if (bucket.count > limit) {
      const retry = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', retry);
      sendError(res, 429, 'RATE_LIMITED', 'Too many attempts. Wait a moment and try again.');
      return;
    }
    next();
  };
}

const authLimiter = rateLimit({
  limit: Number(process.env.AUTH_RATE_LIMIT) || 30,
  windowMs: 60_000,
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'chessverse',
    time: new Date().toISOString(),
    uptime: Math.round(process.uptime()),
  });
});

app.get('/api/auth/session', (req, res) => {
  const token = sessionToken(req);
  const session = getSessionByToken(token);
  if (!session) {
    const expiredRole = getExpiredSessionRole(token);
    if (token) clearSessionCookie(res);
    res.json({
      ok: true,
      session: null,
      expired: Boolean(expiredRole),
      expiredGuest: expiredRole === 'guest',
    });
    return;
  }
  res.json({ ok: true, session: sessionView(session) });
});

app.post('/api/auth/guest', authLimiter, (req, res) => {
  try {
    const session = createGuestSession(req.body?.displayName, sessionToken(req));
    setSessionCookie(res, session);
    res.status(201).json({ ok: true, session: sessionView(session) });
  } catch (error) {
    if (error instanceof AuthError) {
      sendError(res, error.status, error.code, error.message);
      return;
    }
    throw error;
  }
});

app.post('/api/auth/login', authLimiter, (req, res) => {
  try {
    const session = loginUser(
      { email: req.body?.email, password: req.body?.password },
      sessionToken(req),
    );
    setSessionCookie(res, session);
    res.json({ ok: true, session: sessionView(session) });
  } catch (error) {
    if (error instanceof AuthError) {
      sendError(res, error.status, error.code, error.message);
      return;
    }
    throw error;
  }
});

app.post('/api/auth/register', authLimiter, (req, res) => {
  try {
    const session = registerUser(
      {
        name: req.body?.name,
        email: req.body?.email,
        password: req.body?.password,
        migrateGuest: req.body?.migrateGuest !== false,
      },
      sessionToken(req),
    );
    setSessionCookie(res, session);
    res.status(201).json({ ok: true, session: sessionView(session) });
  } catch (error) {
    if (error instanceof AuthError) {
      sendError(res, error.status, error.code, error.message);
      return;
    }
    throw error;
  }
});

app.post('/api/auth/logout', (req, res) => {
  destroySession(sessionToken(req));
  clearSessionCookie(res);
  res.json({ ok: true });
});

app.get('/api/history', requireSession, (req, res) => {
  res.json({ ok: true, entries: getHistoryForSession(req.session) });
});

app.post('/api/history', requireSession, (req, res) => {
  try {
    const entry = recordHistoryForSession(req.session, req.body);
    res.status(201).json({
      ok: true,
      entry,
      session: sessionView(req.session),
    });
  } catch (error) {
    if (error instanceof AuthError) {
      sendError(res, error.status, error.code, error.message);
      return;
    }
    throw error;
  }
});

app.get('/api/lobby', requireSession, (_req, res) => {
  res.json({ ok: true, ...getLobbySnapshot() });
});

if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { index: false, maxAge: '1h' }));
}

app.use('/api', (_req, res) => {
  sendError(res, 404, 'NOT_FOUND', 'API endpoint not found.');
});

if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use((req, res, next) => {
    if (req.method !== 'GET') {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.use((_req, res) => {
    res
      .status(503)
      .type('text/plain')
      .send('ChessVerse frontend is not built. Run "npm run dev" or "npm run build".');
  });
}

app.use((error, _req, res, _next) => {
  console.error('[chessverse] request failed:', error);
  if (res.headersSent) return;
  sendError(res, 500, 'SERVER_ERROR', 'The server could not complete that request.');
});

const io = new SocketServer(httpServer, {
  cors: {
    origin(origin, callback) {
      callback(null, isAllowedOrigin(origin));
    },
    credentials: true,
  },
  maxHttpBufferSize: 64 * 1024,
  pingTimeout: 25_000,
  pingInterval: 20_000,
});

configureRealtime(io);

const sweeper = setInterval(sweepSessions, 30_000);
if (sweeper.unref) sweeper.unref();

httpServer.listen(PORT, () => {
  console.log(`[chessverse] server listening on http://127.0.0.1:${PORT}`);
  console.log(
    `[chessverse] secure cookies: ${COOKIE_SECURE ? 'enabled' : 'disabled (local development)'}`,
  );
});

function shutdown(signal) {
  console.log(`[chessverse] ${signal} received, closing server…`);
  try {
    saveStore();
  } catch (error) {
    console.error('[chessverse] could not save store:', error.message);
  }
  io.close();
  httpServer.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 4000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

export { app, httpServer, io, isAllowedOrigin };
