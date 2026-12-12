import { fileURLToPath } from 'node:url';
import path from 'node:path';
import crypto from 'node:crypto';
import express from 'express';
import { safeEqual } from './secret.js';
import { loadTeam } from './team.js';
import { sanitizeDescription } from './sanitize.js';
import { STATUS_IDS, STATUS_LABELS, createStore, effectiveStatus } from './store.js';

const SESSION_COOKIE = 'office_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index === -1) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

function extractApiKey(req) {
  const header = req.headers['x-api-key'];
  if (typeof header === 'string' && header.length > 0) return header;
  const authorization = req.headers.authorization;
  if (typeof authorization === 'string' && authorization.startsWith('Bearer ')) {
    return authorization.slice('Bearer '.length).trim();
  }
  return '';
}

function cookieHeader(token, { secure }) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function clearCookie({ secure }) {
  const parts = [
    `${SESSION_COOKIE}=`,
    'HttpOnly',
    'SameSite=Lax',
    'Path=/',
    'Max-Age=0',
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function createApp(options = {}) {
  const password = options.password ?? process.env.APP_PASSWORD;
  const writeApiKey = options.writeApiKey ?? process.env.WRITE_API_KEY;
  if (!password || !writeApiKey) {
    throw new Error('APP_PASSWORD and WRITE_API_KEY are required');
  }

  const root = options.root ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const teamPath = options.teamPath ?? path.join(root, 'config', 'team.json');
  const team = loadTeam(teamPath);
  const timeoutMs = options.timeoutMs ?? (Number(team.timeoutMinutes) || 10) * 60 * 1000;
  team.timeoutMs = timeoutMs;
  const now = options.now ?? (() => Date.now());
  const secureCookie = options.secureCookie ?? process.env.COOKIE_SECURE === '1';
  const store = createStore(team, now);
  const sessions = new Map();
  const streams = new Set();

  function sessionToken(req) {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE];
    if (!token) return null;
    const session = sessions.get(token);
    if (!session) return null;
    if (session.expiresAt <= now()) {
      sessions.delete(token);
      return null;
    }
    return token;
  }

  function snapshot() {
    const current = now();
    return {
      live: store.live,
      serverTime: current,
      timeoutMs,
      statuses: STATUS_IDS.map((id) => ({ id, label: STATUS_LABELS[id] })),
      zones: team.zones,
      members: store.snapshot(current),
    };
  }

  function broadcast() {
    const payload = `data: ${JSON.stringify(snapshot())}\n\n`;
    for (const res of streams) res.write(payload);
  }

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self' 'sha256-ptcTDe304+Ki37P+DVnUO0mL/0gN5861fr3xLREP4iQ='",
        "style-src 'self' 'unsafe-inline'",
        "img-src 'self' data: blob:",
        "font-src 'self'",
        "connect-src 'self'",
        "worker-src 'none'",
        "object-src 'none'",
        "base-uri 'none'",
        "frame-ancestors 'none'",
      ].join('; '),
    );
    next();
  });

  app.use((err, req, res, next) => {
    if (err?.type === 'entity.parse.failed') {
      res.status(400).json({ error: '無法解析內容' });
      return;
    }
    next(err);
  });

  const publicDir = path.join(root, 'public');
  app.use('/vendor/three', express.static(path.join(root, 'node_modules', 'three'), { index: false, dotfiles: 'deny' }));
  app.use(
    '/vendor/noto-sans-tc',
    express.static(path.join(root, 'node_modules', '@fontsource', 'noto-sans-tc'), { index: false, dotfiles: 'deny' }),
  );
  app.use('/login-assets', express.static(path.join(publicDir, 'login-assets'), { index: false, dotfiles: 'deny' }));

  function isPublic(req) {
    if (req.path === '/login' || req.path === '/api/health') return true;
    if (req.method === 'POST' && req.path === '/api/login') return true;
    if (req.path.startsWith('/login-assets/')) return true;
    if (req.path.startsWith('/vendor/')) return true;
    if (req.path === '/favicon.svg') return true;
    if (req.method === 'POST' && req.path === '/api/status') return true;
    return false;
  }

  app.use((req, res, next) => {
    if (isPublic(req)) return next();
    if (!sessionToken(req)) {
      if (req.path.startsWith('/api/')) {
        res.status(401).json({ error: '未登入' });
        return;
      }
      res.redirect(302, '/login');
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/login', (req, res) => {
    if (sessionToken(req)) {
      res.redirect(302, '/');
      return;
    }
    res.sendFile(path.join(publicDir, 'login.html'));
  });

  app.post('/api/login', (req, res) => {
    const given = req.body?.password;
    if (typeof given !== 'string' || given.length < 1 || given.length > 256 || !safeEqual(given, password)) {
      res.status(401).json({ error: '密碼不正確' });
      return;
    }
    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, { expiresAt: now() + SESSION_TTL_MS });
    res.setHeader('Set-Cookie', cookieHeader(token, { secure: secureCookie }));
    res.json({ ok: true });
  });

  app.post('/api/logout', (req, res) => {
    const token = sessionToken(req);
    if (token) sessions.delete(token);
    res.setHeader('Set-Cookie', clearCookie({ secure: secureCookie }));
    res.json({ ok: true });
  });

  app.get('/api/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(snapshot());
  });

  app.get('/api/events', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(`data: ${JSON.stringify(snapshot())}\n\n`);
    streams.add(res);
    const heartbeat = setInterval(() => {
      res.write(': ping\n\n');
    }, 20000);
    req.on('close', () => {
      clearInterval(heartbeat);
      streams.delete(res);
    });
  });

  app.post('/api/status', (req, res) => {
    const key = extractApiKey(req);
    if (!key || !safeEqual(key, writeApiKey)) {
      res.status(401).json({ error: '缺少或錯誤的 API 金鑰' });
      return;
    }
    const { name, status, description } = req.body ?? {};
    if (typeof name !== 'string' || !store.snapshot(now()).some((member) => member.name === name)) {
      res.status(400).json({ error: '找不到這位成員' });
      return;
    }
    if (typeof status !== 'string' || !STATUS_IDS.includes(status)) {
      res.status(400).json({ error: '狀態不正確' });
      return;
    }
    if (description !== undefined && typeof description !== 'string') {
      res.status(400).json({ error: '描述必須是文字' });
      return;
    }
    let clean = '';
    try {
      clean = sanitizeDescription(description ?? '');
    } catch {
      res.status(400).json({ error: '描述必須是文字' });
      return;
    }
    const member = store.update(name, status, clean, now());
    broadcast();
    res.json({ ok: true, member });
  });

  app.use(express.static(publicDir, { index: false, dotfiles: 'deny' }));
  app.get('/', (_req, res) => {
    res.sendFile(path.join(publicDir, 'index.html'));
  });

  app.use((err, _req, res, _next) => {
    if (res.headersSent) return;
    res.status(500).json({ error: '伺服器錯誤' });
  });

  return { app, store, sessions, team, timeoutMs, snapshot };
}

export { effectiveStatus, sanitizeDescription, STATUS_IDS, STATUS_LABELS };
