require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const session = require('express-session');
const cors = require('cors');
const bcrypt = require('bcrypt');
const axios = require('axios');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const { pool, initDB, normalizeUsername } = require('./db');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.SITE_URL || '*', credentials: true }
});

const TRIAL_DAYS = parseInt(process.env.TRIAL_DAYS || '7', 10);
const DEFAULT_MAX_ROOMS = parseInt(process.env.MAX_ROOMS_PER_STREAMER || '2', 10);
const DEFAULT_MAX_PLAYERS = parseInt(process.env.MAX_PLAYERS_PER_ROOM || '100', 10);
const INACTIVITY_HOURS = parseInt(process.env.ROOM_INACTIVITY_HOURS || '2', 10);

const MAX_FAILED_ATTEMPTS = parseInt(process.env.LOGIN_MAX_ATTEMPTS || '5', 10);
const LOCKOUT_MINUTES = parseInt(process.env.LOGIN_LOCKOUT_MINUTES || '15', 10);
const failedLoginAttempts = new Map();

const activeRoomPlayers = new Map();

app.set('trust proxy', 1);
app.use(cors({ origin: process.env.SITE_URL || true, credentials: true }));
app.use(express.json());

app.use(session({
  secret: process.env.SESSION_SECRET || 'change_this_secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000
  }
}));

// منع الوصول المباشر لأي مسار يبدأ بـ /private أو /admin.html
app.use((req, res, next) => {
  if (req.path === '/admin.html' || req.path.startsWith('/private')) {
    return res.status(404).send('Not Found');
  }
  next();
});

app.use(express.static(path.join(__dirname, 'public'), { index: 'index.html' }));

function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'غير مصرح' });
  next();
}

function requireAdminApi(req, res, next) {
  if (!req.session.userId || req.session.role !== 'admin') {
    return res.status(404).json({ error: 'Not Found' });
  }
  next();
}

function requireAdminPage(req, res, next) {
  if (!req.session.userId || req.session.role !== 'admin') {
    return res.status(404).send('Not Found');
  }
  next();
}

function getAttemptKey(req, username) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  return `${ip}:${normalizeUsername(username)}`;
}

function checkLoginLock(req, username) {
  const key = getAttemptKey(req, username);
  const entry = failedLoginAttempts.get(key);
  if (!entry) return { locked: false, key };
  const now = Date.now();
  if (entry.lockedUntil && entry.lockedUntil > now) {
    return { locked: true, retryAfterSec: Math.ceil((entry.lockedUntil - now) / 1000), key };
  }
  if (entry.lockedUntil && entry.lockedUntil <= now) {
    failedLoginAttempts.delete(key);
  }
  return { locked: false, key };
}

function recordFailedLogin(key) {
  const now = Date.now();
  const entry = failedLoginAttempts.get(key) || { count: 0, lockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= MAX_FAILED_ATTEMPTS) {
    entry.lockedUntil = now + LOCKOUT_MINUTES * 60 * 1000;
    entry.count = 0;
  }
  failedLoginAttempts.set(key, entry);
}

function clearFailedLogin(key) {
  failedLoginAttempts.delete(key);
}

function isSubscriptionActive(user) {
  if (user.role === 'admin') return true;
  if (!user.is_active || !user.subscription_expires_at) return false;
  return new Date(user.subscription_expires_at) > new Date();
}

// صفحة لوحة الأدمن خارج public ولا تُرسل إلا للأدمن المسجل
app.get('/admin', requireAdminPage, (req, res) => {
  res.sendFile(path.join(__dirname, 'private', 'admin', 'admin.html'));
});

// التسجيل العام: ستريمر فقط، ولا يسمح بأي اسم مستخدم مطابق للأدمن
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    const cleanUser = normalizeUsername(username);
    const reservedAdmin = normalizeUsername(process.env.ADMIN_USERNAME);

    if (!cleanUser || !password || String(password).length < 6) {
      return res.status(400).json({ error: 'اسم المستخدم وكلمة المرور (6 أحرف على الأقل) مطلوبان' });
    }
    if (reservedAdmin && cleanUser === reservedAdmin) {
      return res.status(403).json({ error: 'هذا الاسم محجوز ولا يمكن استخدامه' });
    }
    if (Object.prototype.hasOwnProperty.call(req.body || {}, 'role')) {
      return res.status(400).json({ error: 'طلب غير صالح' });
    }

    const exists = await pool.query('SELECT id FROM users WHERE username = $1', [cleanUser]);
    if (exists.rows.length > 0) {
      return res.status(409).json({ error: 'اسم المستخدم مستخدم مسبقاً' });
    }

    const hash = await bcrypt.hash(password, 12);
    const alertKey = uuidv4().replace(/-/g, '') + uuidv4().replace(/-/g, '').slice(0, 12);

    const result = await pool.query(
      `INSERT INTO users (username, password_hash, role, is_active, max_rooms, max_players, alert_key)
       VALUES ($1, $2, 'streamer', FALSE, $3, $4, $5)
       RETURNING id, username, is_active`,
      [cleanUser, hash, DEFAULT_MAX_ROOMS, DEFAULT_MAX_PLAYERS, alertKey]
    );

    res.status(201).json({
      message: 'تم إنشاء الحساب بنجاح. الحساب بانتظار التفعيل.',
      user: result.rows[0]
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'حدث خطأ في السيرفر' });
  }
});

// تسجيل الدخول مع تحديد عدد المحاولات الخاطئة
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body || {};
    const cleanUser = normalizeUsername(username);
    const lock = checkLoginLock(req, cleanUser);

    if (lock.locked) {
      res.set('Retry-After', String(lock.retryAfterSec));
      return res.status(429).json({
        error: `تم إيقاف المحاولات مؤقتاً بسبب كثرة المحاولات الخاطئة. حاول بعد ${lock.retryAfterSec} ثانية.`
      });
    }

    const result = await pool.query('SELECT * FROM users WHERE username = $1', [cleanUser]);
    if (result.rows.length === 0) {
      recordFailedLogin(lock.key);
      return res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });
    }

    const user = result.rows[0];
    const match = await bcrypt.compare(String(password || ''), user.password_hash);
    if (!match) {
      recordFailedLogin(lock.key);
      return res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });
    }

    clearFailedLogin(lock.key);
    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ error: 'تعذر إنشاء الجلسة' });
      req.session.userId = user.id;
      req.session.role = user.role;
      res.json({
        message: 'تم تسجيل الدخول',
        role: user.role === 'admin' ? 'admin' : 'streamer',
        username: user.username,
        subscriptionActive: isSubscriptionActive(user)
      });
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'خطأ في تسجيل الدخول' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => res.json({ message: 'تم تسجيل الخروج' }));
});

// مسارات الأدمن محمية بالكامل على السيرفر
app.get('/api/admin/overview', requireAdminApi, async (req, res) => {
  const usersRes = await pool.query(
    `SELECT id, username, role, is_active, subscription_expires_at, trial_used, max_rooms, max_players, tiktok_display_name, created_at
     FROM users WHERE role = 'streamer' ORDER BY created_at DESC`
  );
  const openRoomsRes = await pool.query(
    `SELECT r.*, u.username AS streamer_name
     FROM rooms r JOIN users u ON r.streamer_id = u.id
     WHERE r.status = 'open' ORDER BY r.created_at DESC`
  );
  let totalOnlinePlayers = 0;
  for (const m of activeRoomPlayers.values()) totalOnlinePlayers += m.size;

  res.json({
    stats: {
      total_streamers: usersRes.rows.length,
      open_rooms: openRoomsRes.rows.length,
      online_players: totalOnlinePlayers
    },
    users: usersRes.rows,
    openRooms: openRoomsRes.rows
  });
});

app.post('/api/admin/users/:id/subscription', requireAdminApi, async (req, res) => {
  const { id } = req.params;
  const { is_active, days, use_trial, max_rooms, max_players } = req.body || {};

  const userRes = await pool.query(`SELECT * FROM users WHERE id = $1 AND role = 'streamer'`, [id]);
  if (userRes.rows.length === 0) return res.status(404).json({ error: 'المستخدم غير موجود' });
  const user = userRes.rows[0];

  let expiresAt = user.subscription_expires_at ? new Date(user.subscription_expires_at) : new Date();
  if (expiresAt < new Date()) expiresAt = new Date();

  let trialUsed = user.trial_used;
  if (use_trial) {
    if (trialUsed) return res.status(400).json({ error: 'تم استخدام الفترة التجريبية مسبقاً' });
    expiresAt.setDate(expiresAt.getDate() + TRIAL_DAYS);
    trialUsed = true;
  } else if (days) {
    expiresAt.setDate(expiresAt.getDate() + parseInt(days, 10));
  }

  await pool.query(
    `UPDATE users
     SET is_active = $1, subscription_expires_at = $2, trial_used = $3,
         max_rooms = COALESCE($4, max_rooms), max_players = COALESCE($5, max_players)
     WHERE id = $6`,
    [is_active !== undefined ? Boolean(is_active) : user.is_active, expiresAt, trialUsed, max_rooms || null, max_players || null, id]
  );

  res.json({ message: 'تم تحديث الاشتراك', subscription_expires_at: expiresAt });
});

app.all('/api/admin/*', requireAdminApi, (req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

app.get('/api/me', requireAuth, async (req, res) => {
  const userRes = await pool.query(
    `SELECT id, username, role, is_active, subscription_expires_at, trial_used,
            max_rooms, max_players, alert_key,
            tiktok_display_name, tiktok_avatar, tiktok_followers, tiktok_likes, tiktok_videos
     FROM users WHERE id = $1`,
    [req.session.userId]
  );
  if (userRes.rows.length === 0) return res.status(404).json({ error: 'المستخدم غير موجود' });
  const user = userRes.rows[0];
  const roomsRes = await pool.query(`SELECT * FROM rooms WHERE streamer_id = $1 ORDER BY created_at DESC LIMIT 20`, [user.id]);
  const statsRes = await pool.query(
    `SELECT COUNT(*)::int AS total_sessions, COALESCE(MAX(peak_players),0)::int AS max_peak,
            COALESCE(SUM(total_players),0)::int AS total_participants
     FROM rooms WHERE streamer_id = $1`,
    [user.id]
  );
  res.json({
    user: { ...user, subscriptionActive: isSubscriptionActive(user) },
    rooms: roomsRes.rows,
    stats: statsRes.rows[0]
  });
});

app.post('/api/rooms', requireAuth, async (req, res) => {
  try {
    const userRes = await pool.query('SELECT * FROM users WHERE id = $1', [req.session.userId]);
    const user = userRes.rows[0];
    if (!isSubscriptionActive(user)) {
      return res.status(403).json({ error: 'اشتراكك غير مفعل أو منتهي. يرجى التواصل مع الإدارة لتفعيل الاشتراك.' });
    }
    const openCountRes = await pool.query(
      `SELECT COUNT(*)::int AS cnt FROM rooms WHERE streamer_id = $1 AND status = 'open'`,
      [user.id]
    );
    if (openCountRes.rows[0].cnt >= user.max_rooms && user.role !== 'admin') {
      return res.status(400).json({ error: `وصلت للحد الأقصى للغرف المفتوحة (${user.max_rooms}). أغلق غرفة أولاً.` });
    }
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const roomRes = await pool.query(
      `INSERT INTO rooms (code, streamer_id, game_type, max_players)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [code, user.id, req.body.game_type || 'roulette', user.max_players]
    );
    activeRoomPlayers.set(code, new Map());
    res.status(201).json({ room: roomRes.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'فشل إنشاء الغرفة' });
  }
});

app.post('/api/rooms/:code/close', requireAuth, async (req, res) => {
  const { code } = req.params;
  const query = req.session.role === 'admin'
    ? `UPDATE rooms SET status='closed', closed_at=NOW() WHERE code=$1 RETURNING *`
    : `UPDATE rooms SET status='closed', closed_at=NOW() WHERE code=$1 AND streamer_id=$2 RETURNING *`;
  const params = req.session.role === 'admin' ? [code] : [code, req.session.userId];
  const result = await pool.query(query, params);
  if (result.rows.length === 0) return res.status(404).json({ error: 'الغرفة غير موجودة' });
  activeRoomPlayers.delete(code);
  io.to(code).emit('room_closed', { message: 'تم إغلاق الغرفة' });
  res.json({ message: 'تم إغلاق الغرفة بنجاح' });
});

app.get('/api/public/live-streamers', async (req, res) => {
  try {
    const r = await pool.query(`
      SELECT DISTINCT ON (u.id) u.id, u.username, COALESCE(u.tiktok_display_name, u.username) AS display_name,
             r.code AS room_code, r.game_type
      FROM rooms r JOIN users u ON r.streamer_id = u.id
      WHERE r.status = 'open' ORDER BY u.id, r.created_at DESC
    `);
    res.json({
      streamers: r.rows.map((x) => ({
        id: x.id,
        username: x.username,
        displayName: x.display_name,
        roomCode: x.room_code,
        gameType: x.game_type
      }))
    });
  } catch (err) {
    res.status(500).json({ streamers: [] });
  }
});

app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'Not Found' });
  res.status(404).send('Not Found');
});

io.on('connection', (socket) => {
  socket.on('join_alerts', (alertKey) => {
    if (alertKey) socket.join(`alert_${alertKey}`);
  });
});

setInterval(async () => {
  try {
    const res = await pool.query(
      `UPDATE rooms SET status='closed', closed_at=NOW()
       WHERE status='open' AND last_activity_at < NOW() - ($1 || ' hours')::interval
       RETURNING code`,
      [INACTIVITY_HOURS]
    );
    res.rows.forEach((r) => {
      activeRoomPlayers.delete(r.code);
      io.to(r.code).emit('room_closed', { message: 'أُغلقت الغرفة تلقائياً لعدم وجود نشاط لمدة ساعتين' });
    });
  } catch (e) {
    console.error('Cleanup error:', e);
  }
}, 5 * 60 * 1000);

const PORT = process.env.PORT || 3000;
initDB().then(() => {
  server.listen(PORT, () => console.log(`Server running on ${PORT}`));
}).catch((err) => {
  console.error(err);
  process.exit(1);
});
