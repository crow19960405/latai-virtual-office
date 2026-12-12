import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../server/app.js';
import { sanitizeDescription, countGraphemes } from '../server/sanitize.js';
import { effectiveStatus } from '../server/store.js';

const PASSWORD = 'test-password';
const WRITE_KEY = 'test-write-key';
const TEN_MINUTES = 10 * 60 * 1000;

function listen(app) {
  const server = http.createServer(app);
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({
        server,
        port: server.address().port,
        close: () => new Promise((done) => server.close(done)),
      });
    });
  });
}

function request(port, { method = 'GET', path = '/', headers = {}, body, cookie } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        method,
        path,
        headers: {
          ...(body ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } : {}),
          ...(cookie ? { Cookie: cookie } : {}),
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = JSON.parse(text);
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode, headers: res.headers, text, json });
        });
      },
    );
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

function sessionCookie(response) {
  const raw = response.headers['set-cookie'];
  const line = Array.isArray(raw) ? raw[0] : raw;
  assert.ok(line, 'missing set-cookie');
  assert.match(line, /HttpOnly/i);
  assert.match(line, /SameSite=Lax/i);
  return line.split(';')[0];
}

async function boot(now = () => Date.now()) {
  const { app } = createApp({ password: PASSWORD, writeApiKey: WRITE_KEY, now });
  return listen(app);
}

test('sanitize strips tags and control characters, then caps at 80 graphemes', () => {
  const tagged = `<b>你好</b><script>alert(1)</script>${'甲'.repeat(90)}`;
  const clean = sanitizeDescription(tagged);
  assert.equal(clean.includes('<'), false);
  assert.equal(clean.includes('>'), false);
  assert.equal(countGraphemes(clean), 80);
  assert.ok(clean.startsWith('你好alert(1)'));
  assert.equal(sanitizeDescription('甲\u0000乙\n丙\u0007'), '甲乙丙');
  assert.equal(countGraphemes(sanitizeDescription('👍'.repeat(81))), 80);
  const family = '👨‍👩‍👧‍👦';
  assert.equal(countGraphemes(family), 1);
  assert.equal(countGraphemes(sanitizeDescription(family.repeat(81))), 80);
});

test('working older than ten minutes becomes idle, other statuses do not', () => {
  const now = 1_700_000_000_000;
  assert.equal(effectiveStatus({ status: 'working', updatedAt: now - TEN_MINUTES }, now, TEN_MINUTES), 'working');
  assert.equal(effectiveStatus({ status: 'working', updatedAt: now - TEN_MINUTES - 1 }, now, TEN_MINUTES), 'idle');
  assert.equal(effectiveStatus({ status: 'error', updatedAt: now - TEN_MINUTES * 5 }, now, TEN_MINUTES), 'error');
  assert.equal(effectiveStatus({ status: 'done', updatedAt: 0 }, now, TEN_MINUTES), 'done');
  assert.equal(effectiveStatus({ status: 'waiting', updatedAt: 0 }, now, TEN_MINUTES), 'waiting');
});

test('pages and read APIs require a session, health and login stay open', async () => {
  const ctx = await boot();
  try {
    const health = await request(ctx.port, { path: '/api/health' });
    assert.equal(health.status, 200);
    assert.equal(health.json.ok, true);
    const loginPage = await request(ctx.port, { path: '/login' });
    assert.equal(loginPage.status, 200);
    assert.match(loginPage.text, /通行密碼/);
    const home = await request(ctx.port, { path: '/' });
    assert.equal(home.status, 302);
    assert.equal(home.headers.location, '/login');
    const script = await request(ctx.port, { path: '/js/main.js' });
    assert.equal(script.status, 302);
    const status = await request(ctx.port, { path: '/api/status' });
    assert.equal(status.status, 401);
    assert.equal(status.json.error, '未登入');
    const events = await request(ctx.port, { path: '/api/events' });
    assert.equal(events.status, 401);
    const bad = await request(ctx.port, {
      method: 'POST',
      path: '/api/login',
      body: JSON.stringify({ password: 'nope' }),
    });
    assert.equal(bad.status, 401);
    const css = await request(ctx.port, { path: '/login-assets/login.css' });
    assert.equal(css.status, 200);
  } finally {
    await ctx.close();
  }
});

test('login cookie unlocks the roster and logout revokes it', async () => {
  const ctx = await boot();
  try {
    const login = await request(ctx.port, {
      method: 'POST',
      path: '/api/login',
      body: JSON.stringify({ password: PASSWORD }),
    });
    assert.equal(login.status, 200);
    const cookie = sessionCookie(login);
    const status = await request(ctx.port, { path: '/api/status', cookie });
    assert.equal(status.status, 200);
    assert.equal(status.json.live, false);
    assert.equal(status.json.members.length, 14);
    const manager = status.json.members.find((member) => member.name === '私域轉換與數據主管');
    assert.equal(manager.department, '私域與數據技術部');
    assert.equal(manager.color, '#0284C7');
    assert.equal(manager.role, 'manager');
    assert.equal(manager.status, 'idle');
    assert.ok(status.json.zones.some((zone) => zone.name === '休息區'));
    const dataMembers = status.json.members.filter((member) => member.department === '私域與數據技術部');
    assert.equal(dataMembers.length, 4);
    const logout = await request(ctx.port, { method: 'POST', path: '/api/logout', cookie });
    assert.equal(logout.status, 200);
    const again = await request(ctx.port, { path: '/api/status', cookie });
    assert.equal(again.status, 401);
  } finally {
    await ctx.close();
  }
});

test('status writes require the API key and ignore the session', async () => {
  const ctx = await boot();
  try {
    const missing = await request(ctx.port, {
      method: 'POST',
      path: '/api/status',
      body: JSON.stringify({ name: '執行長', status: 'working', description: '處理中' }),
    });
    assert.equal(missing.status, 401);
    const wrong = await request(ctx.port, {
      method: 'POST',
      path: '/api/status',
      headers: { 'X-API-Key': 'short' },
      body: JSON.stringify({ name: '執行長', status: 'working', description: '處理中' }),
    });
    assert.equal(wrong.status, 401);
    const bearer = await request(ctx.port, {
      method: 'POST',
      path: '/api/status',
      headers: { Authorization: `Bearer ${WRITE_KEY}` },
      body: JSON.stringify({ name: '私域轉換與數據主管', status: 'working', description: '整理私域轉換' }),
    });
    assert.equal(bearer.status, 200);
    assert.equal(bearer.json.member.status, 'working');
    assert.equal(bearer.json.member.storedStatus, 'working');
    const login = await request(ctx.port, {
      method: 'POST',
      path: '/api/login',
      body: JSON.stringify({ password: PASSWORD }),
    });
    const cookie = sessionCookie(login);
    const view = await request(ctx.port, { path: '/api/status', cookie });
    assert.equal(view.json.live, true);
    const manager = view.json.members.find((member) => member.name === '私域轉換與數據主管');
    assert.equal(manager.status, 'working');
    assert.equal(manager.description, '整理私域轉換');
  } finally {
    await ctx.close();
  }
});

test('descriptions are sanitized to 80 plain-text characters', async () => {
  const ctx = await boot();
  try {
    const payload = {
      name: '執行長',
      status: 'waiting',
      description: `<img src=x onerror=alert(1)>你好${'測'.repeat(90)}\u0000`,
    };
    const posted = await request(ctx.port, {
      method: 'POST',
      path: '/api/status',
      headers: { 'X-API-Key': WRITE_KEY },
      body: JSON.stringify(payload),
    });
    assert.equal(posted.status, 200);
    const description = posted.json.member.description;
    assert.equal(description.includes('<'), false);
    assert.equal(description.includes('>'), false);
    assert.equal(description.includes('onerror'), false);
    assert.equal(countGraphemes(description), 80);
    assert.ok(description.startsWith('你好'));
    const badStatus = await request(ctx.port, {
      method: 'POST',
      path: '/api/status',
      headers: { 'X-API-Key': WRITE_KEY },
      body: JSON.stringify({ name: '執行長', status: 'busy', description: 'x' }),
    });
    assert.equal(badStatus.status, 400);
    const unknown = await request(ctx.port, {
      method: 'POST',
      path: '/api/status',
      headers: { Authorization: `Bearer ${WRITE_KEY}` },
      body: JSON.stringify({ name: '不存在', status: 'idle', description: 'x' }),
    });
    assert.equal(unknown.status, 400);
  } finally {
    await ctx.close();
  }
});

test('a working status older than ten minutes is served as idle', async () => {
  let clock = 1_700_000_000_000;
  const ctx = await boot(() => clock);
  try {
    const posted = await request(ctx.port, {
      method: 'POST',
      path: '/api/status',
      headers: { 'X-API-Key': WRITE_KEY },
      body: JSON.stringify({ name: '發文專員', status: 'working', description: '排程發文' }),
    });
    assert.equal(posted.json.member.status, 'working');
    clock += TEN_MINUTES;
    const login = await request(ctx.port, {
      method: 'POST',
      path: '/api/login',
      body: JSON.stringify({ password: PASSWORD }),
    });
    const cookie = sessionCookie(login);
    const exact = await request(ctx.port, { path: '/api/status', cookie });
    const atTen = exact.json.members.find((member) => member.name === '發文專員');
    assert.equal(atTen.status, 'working');
    assert.equal(atTen.storedStatus, 'working');
    clock += 1;
    const after = await request(ctx.port, { path: '/api/status', cookie });
    const expired = after.json.members.find((member) => member.name === '發文專員');
    assert.equal(expired.status, 'idle');
    assert.equal(expired.storedStatus, 'working');
    assert.equal(expired.description, '排程發文');
    await request(ctx.port, {
      method: 'POST',
      path: '/api/status',
      headers: { 'X-API-Key': WRITE_KEY },
      body: JSON.stringify({ name: '影片製作專員', status: 'error', description: '轉檔失敗' }),
    });
    clock += TEN_MINUTES * 3;
    const held = await request(ctx.port, { path: '/api/status', cookie });
    const stillError = held.json.members.find((member) => member.name === '影片製作專員');
    assert.equal(stillError.status, 'error');
  } finally {
    await ctx.close();
  }
});

test('server-sent events require auth and include the roster', async () => {
  const ctx = await boot();
  try {
    const login = await request(ctx.port, {
      method: 'POST',
      path: '/api/login',
      body: JSON.stringify({ password: PASSWORD }),
    });
    const cookie = sessionCookie(login);
    const chunk = await new Promise((resolve, reject) => {
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port: ctx.port,
          path: '/api/events',
          headers: { Cookie: cookie },
        },
        (res) => {
          assert.equal(res.statusCode, 200);
          res.once('data', (data) => {
            resolve(data.toString('utf8'));
            req.destroy();
          });
        },
      );
      req.on('error', (error) => {
        if (error.code !== 'ECONNRESET') reject(error);
      });
      req.end();
    });
    assert.match(chunk, /私域轉換與數據主管/);
    assert.match(chunk, /data: /);
  } finally {
    await ctx.close();
  }
});
