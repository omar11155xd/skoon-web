import http from 'node:http';
import { TikTokLiveConnection, WebcastEvent } from 'tiktok-live-connector';

const PORT = Number(process.env.PORT) || 3000;
const sessions = new Map(); // uniqueId -> { connection, comments, lastActive }
const MAX_COMMENTS = 200;

function getOrCreateSession(rawUser) {
  const uniqueId = String(rawUser || '').replace(/^@/, '').trim();
  if (!uniqueId) return null;

  let session = sessions.get(uniqueId);
  if (session) {
    session.lastActive = Date.now();
    return session;
  }

  const connection = new TikTokLiveConnection(uniqueId, {
    processInitialData: false,
    enableExtendedGiftInfo: false,
  });

  session = {
    uniqueId,
    connection,
    comments: [],
    connected: false,
    lastError: null,
    lastActive: Date.now(),
  };

  connection.on(WebcastEvent.CHAT, (data) => {
    session.comments.push({
      userId: data.userId,
      uniqueId: data.uniqueId,
      nickname: data.nickname,
      comment: data.comment,
      timestamp: new Date().toISOString(),
    });
    if (session.comments.length > MAX_COMMENTS) session.comments.shift();
  });

  connection.on('disconnected', () => {
    session.connected = false;
  });

  connection.on('error', (err) => {
    session.lastError = err?.message || String(err);
  });

  connection
    .connect()
    .then(() => {
      session.connected = true;
      session.lastError = null;
    })
    .catch((err) => {
      session.connected = false;
      session.lastError = err?.message || String(err);
    });

  sessions.set(uniqueId, session);
  return session;
}

// تنظيف الجلسات الخاملة بعد 10 دقائق
setInterval(() => {
  const now = Date.now();
  for (const [key, session] of sessions.entries()) {
    if (now - session.lastActive > 10 * 60 * 1000) {
      try { session.connection.disconnect(); } catch {}
      sessions.delete(key);
    }
  }
}, 60 * 1000);

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const url = new URL(req.url, `http://localhost:${PORT}`);

  if (url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, activeSessions: sessions.size }));
  }

  if (url.pathname === '/api/comments') {
    const user = url.searchParams.get('user');
    const session = getOrCreateSession(user);
    if (!session) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'Missing ?user=username' }));
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      user: session.uniqueId,
      connected: session.connected,
      lastError: session.lastError,
      comments: session.comments,
    }));
  }

  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Multi-user TikTok Live Bridge is running.');
});

server.listen(PORT, () => {
  console.log(`Server listening on ${PORT}`);
});
