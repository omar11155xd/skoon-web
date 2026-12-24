// tiktok-bridge.js — Combined Node.js Server + TikTok Live Connector
// Node.js 18+ required
// Install: npm install tiktok-live-connector
// Package note: set "type": "module" in package.json (or rename to .mjs)

import http from 'node:http';
import { TikTokLiveConnection, WebcastEvent } from 'tiktok-live-connector';

const PORT = Number(process.env.PORT) || 3000;
const TIKTOK_USERNAME = process.env.TIKTOK_USERNAME || 'your_tiktok_username';
const FORWARD_URL = process.env.SERVER_URL || ''; // Optional external webhook URL

const comments = [];
const MAX_COMMENTS = 200;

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

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, tiktokUsername: TIKTOK_USERNAME, commentCount: comments.length }));
    return;
  }

  if (req.method === 'GET' && req.url === '/api/comments') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ comments }));
    return;
  }

  if (req.method === 'POST' && req.url === '/api/comments') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try {
        const parsed = JSON.parse(body || '{}');
        comments.push({ ...parsed, timestamp: parsed.timestamp || new Date().toISOString() });
        if (comments.length > MAX_COMMENTS) comments.shift();
        res.writeHead(201, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: true }));
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }
    });
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('TikTok Live Bridge Server is running.');
});

server.listen(PORT, () => {
  console.log(`Combined server listening on http://localhost:${PORT}`);
});

const connection = new TikTokLiveConnection(TIKTOK_USERNAME, {
  processInitialData: false,
  enableExtendedGiftInfo: false,
});

connection.on(WebcastEvent.CHAT, (data) => {
  const commentPayload = {
    userId: data.userId,
    uniqueId: data.uniqueId,
    nickname: data.nickname,
    comment: data.comment,
    timestamp: new Date().toISOString(),
  };

  comments.push(commentPayload);
  if (comments.length > MAX_COMMENTS) comments.shift();

  console.log(`[${commentPayload.uniqueId}]: ${commentPayload.comment}`);
  forwardComment(commentPayload);
});

connection.on('disconnected', () => {
  console.warn('Disconnected from TikTok live stream.');
});

connection.on('error', (err) => {
  console.error('TikTok connection error:', err);
});

connection
  .connect()
  .then((state) => {
    console.log(`Connected to @${TIKTOK_USERNAME} (roomId: ${state.roomId})`);
  })
  .catch((err) => {
    console.error('Failed to connect to TikTok live stream:', err);
  });
