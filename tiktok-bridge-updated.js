// tiktok-bridge-updated.js — Multi-Customer TikTok Live Bridge Server
// Node.js 18+ required | Set "type": "module" in package.json
// Allows each customer to connect their own TikTok Live account directly from the platform.

import http from 'node:http';
import { TikTokLiveConnection, WebcastEvent } from 'tiktok-live-connector';

const PORT = Number(process.env.PORT) || 3000;
const FORWARD_URL = process.env.SERVER_URL || ''; // Optional external webhook URL
const MAX_COMMENTS_PER_USER = 200;

// Map of normalized username -> session state
const sessions = new Map();

function normalizeUsername(raw) {
  return String(raw || '').trim().replace(/^@+/, '').toLowerCase();
}

async function forwardComment(payload) {
  if (!FORWARD_URL) return;
  try {
    const res = await fetch(FORWARD_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      console.error(`Forward server responded with ${res.status}: ${await res.text()}`);
    }
  } catch (err) {
    console.error('Failed to forward comment:', err.message);
  }
}

function connectCustomer(rawUsername) {
  const username = normalizeUsername(rawUsername);
  if (!username) {
    return { ok: false, error: 'اسم مستخدم تيك توك مطلوب (username is required).' };
  }

  const existing = sessions.get(username);
  if (existing && (existing.status === 'connected' || existing.status === 'connecting')) {
    return { ok: true, username, status: existing.status, roomId: existing.roomId || null };
  }

  const connection = new TikTokLiveConnection(username, {
    processInitialData: false,
    enableExtendedGiftInfo: false,
  });

  const session = {
    username,
    connection,
    status: 'connecting',
    roomId: null,
    error: null,
    comments: existing ? existing.comments : [],
    connectedAt: null,
  };
  sessions.set(username, session);

  connection.on(WebcastEvent.CHAT, (data) => {
    const commentPayload = {
      streamerUsername: username,
      userId: data.userId,
      uniqueId: data.uniqueId,
      nickname: data.nickname,
      comment: data.comment,
      timestamp: new Date().toISOString(),
    };
    session.comments.push(commentPayload);
    if (session.comments.length > MAX_COMMENTS_PER_USER) session.comments.shift();
    console.log(`[@${username}] [${commentPayload.uniqueId}]: ${commentPayload.comment}`);
    forwardComment(commentPayload);
  });

  connection.on('disconnected', () => {
    session.status = 'disconnected';
    console.warn(`Disconnected from @${username}`);
  });

  connection.on('error', (err) => {
    session.error = err?.message || String(err);
    console.error(`TikTok error for @${username}:`, session.error);
  });

  connection
    .connect()
    .then((state) => {
      session.status = 'connected';
      session.roomId = state.roomId;
      session.connectedAt = new Date().toISOString();
      session.error = null;
      console.log(`Connected to @${username} (roomId: ${state.roomId})`);
    })
    .catch((err) => {
      session.status = 'error';
      session.error = err?.message || String(err);
      console.error(`Failed to connect to @${username}:`, session.error);
    });

  return { ok: true, username, status: 'connecting' };
}

function disconnectCustomer(rawUsername) {
  const username = normalizeUsername(rawUsername);
  const session = sessions.get(username);
  if (!session) return { ok: false, error: 'الحساب غير متصل.' };
  try {
    session.connection.disconnect();
  } catch (err) {
    console.error(`Error disconnecting @${username}:`, err.message);
  }
  session.status = 'disconnected';
  return { ok: true, username, status: 'disconnected' };
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try { resolve(JSON.parse(body || '{}')); }
      catch { reject(new Error('Invalid JSON')); }
    });
  });
}

function sendJson(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (req.method === 'GET' && url.pathname === '/health') {
    return sendJson(res, 200, {
      ok: true,
      mode: 'multi-customer',
      activeConnections: [...sessions.values()].filter((s) => s.status === 'connected').length,
      totalSessions: sessions.size,
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/connect') {
    try {
      const body = await readJsonBody(req);
      const result = connectCustomer(body.username);
      return sendJson(res, result.ok ? 200 : 400, result);
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON' });
    }
  }

  if (req.method === 'POST' && url.pathname === '/api/disconnect') {
    try {
      const body = await readJsonBody(req);
      const result = disconnectCustomer(body.username);
      return sendJson(res, result.ok ? 200 : 404, result);
    } catch {
      return sendJson(res, 400, { ok: false, error: 'Invalid JSON' });
    }
  }

  if (req.method === 'GET' && url.pathname === '/api/status') {
    const username = normalizeUsername(url.searchParams.get('username'));
    if (username) {
      const s = sessions.get(username);
      if (!s) return sendJson(res, 404, { ok: false, username, status: 'not_found' });
      return sendJson(res, 200, {
        ok: true,
        username: s.username,
        status: s.status,
        roomId: s.roomId,
        commentCount: s.comments.length,
        connectedAt: s.connectedAt,
        error: s.error,
      });
    }
    const list = [...sessions.values()].map((s) => ({
      username: s.username,
      status: s.status,
      roomId: s.roomId,
      commentCount: s.comments.length,
      connectedAt: s.connectedAt,
      error: s.error,
    }));
    return sendJson(res, 200, { ok: true, sessions: list });
  }

  if (req.method === 'GET' && url.pathname === '/api/comments') {
    const username = normalizeUsername(url.searchParams.get('username'));
    if (username) {
      const s = sessions.get(username);
      return sendJson(res, 200, { username, comments: s ? s.comments : [] });
    }
    const allComments = [...sessions.values()].flatMap((s) => s.comments);
    return sendJson(res, 200, { comments: allComments });
  }

  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Skoon Multi-Customer TikTok Live Bridge is running.');
});

server.listen(PORT, () => {
  console.log(`Multi-customer TikTok Bridge listening on http://localhost:${PORT}`);
});
