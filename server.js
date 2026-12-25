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
const { pool, initDB } = require('./db');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.SITE_URL || '*',
    credentials: true
  }
});

const DEFAULT_MAX_ROOMS = parseInt(process.env.MAX_ROOMS_PER_STREAMER || '2', 10);
const DEFAULT_MAX_PLAYERS = parseInt(process.env.MAX_PLAYERS_PER_ROOM || '100', 10);
const INACTIVITY_HOURS = parseInt(process.env.ROOM_INACTIVITY_HOURS || '2', 10);
const TRIAL_DAYS = parseInt(process.env.TRIAL_DAYS || '7', 10);

app.use(cors({ origin: process.env.SITE_URL || true, credentials: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.set('trust proxy', 1);
app.use(session({
  secret: process.env.SESSION_SECRET || 'skoon_dev_secret_change_me',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,
    maxAge: 7 * 24 * 60 * 60 * 1000
  }
}));

// تخزين اللاعبين النشطين مؤقتاً في الذاكرة لكل غرفة لسرعة التفاعل
const activeRoomPlayers = new Map(); // roomCode -> Map(socketId/name -> { name, source })

// ==================== Middleware التحقق من الصلاحيات ====================
function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'يجب تسجيل الدخول أولاً' });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.userId || req.session.role !== 'admin') {
    return res.status(403).json({ error: 'غير مصرح - خاص بالأدمن فقط' });
  }
  next();
}

function isSubscriptionActive(user) {
  if (user.role === 'admin') return true;
  if (!user.is_active) return false;
  if (!user.subscription_expires_at) return false;
  return new Date(user.subscription_expires_at) > new Date();
}

// ==================== حسابات الستريمرز ====================
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password || password.length < 6) {
      return res.status(400).json({ error: 'اسم المستخدم وكلمة المرور (6 أحرف على الأقل) مطلوبان' });
    }
    const cleanUser = username.trim().toLowerCase();
    const exists = await pool.query('SELECT id FROM users WHERE username = $1', [cleanUser]);
    if (exists.rows.length > 0) {
      return res.status(409).json({ error: 'اسم المستخدم مستخدم مسبقاً' });
    }
    const hash = await bcrypt.hash(password, 12);
    const alertKey = uuidv4().replace(/-/g, '') + uuidv4().replace(/-/g, '').slice(0, 12);

    const result = await pool.query(
      `INSERT INTO users (username, password_hash, role, is_active, max_rooms, max_players, alert_key)
       VALUES ($1, $2, 'streamer', FALSE, $3, $4, $5)
       RETURNING id, username, role, is_active`,
      [cleanUser, hash, DEFAULT_MAX_ROOMS, DEFAULT_MAX_PLAYERS, alertKey]
    );
    res.status(201).json({
      message: 'تم إنشاء الحساب بنجاح. الحساب غير مفعل حالياً، تواصل مع الأدمن لتفعيل اشتراكك أو فترتك التجريبية.',
      user: result.rows[0]
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'حدث خطأ في السيرفر' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const cleanUser = (username || '').trim().toLowerCase();
    const result = await pool.query('SELECT * FROM users WHERE username = $1', [cleanUser]);
    if (result.rows.length === 0) return res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });

    const user = result.rows[0];
    const match = await bcrypt.compare(password || '', user.password_hash);
    if (!match) return res.status(401).json({ error: 'بيانات الدخول غير صحيحة' });

    req.session.userId = user.id;
    req.session.role = user.role;
    res.json({
      message: 'تم تسجيل الدخول',
      role: user.role,
      username: user.username,
      subscriptionActive: isSubscriptionActive(user)
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'خطأ في تسجيل الدخول' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => res.json({ message: 'تم تسجيل الخروج' }));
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

  const roomsRes = await pool.query(
    `SELECT * FROM rooms WHERE streamer_id = $1 ORDER BY created_at DESC LIMIT 20`,
    [user.id]
  );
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

// ==================== ربط حساب تيك توك (Login Kit) ====================
app.get('/auth/tiktok', requireAuth, (req, res) => {
  const clientKey = process.env.TIKTOK_CLIENT_KEY;
  const redirectUri = `${process.env.SERVER_URL}/auth/tiktok/callback`;
  const state = uuidv4();
  req.session.tiktokState = state;
  const url = `https://www.tiktok.com/v2/auth/authorize/?client_key=${clientKey}&scope=user.info.basic,user.info.stats&response_type=code&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}`;
  res.redirect(url);
});

app.get('/auth/tiktok/callback', requireAuth, async (req, res) => {
  try {
    const { code, state } = req.query;
    if (!code || state !== req.session.tiktokState) {
      return res.redirect(`${process.env.SITE_URL}/dashboard.html?tiktok=error`);
    }
    const tokenRes = await axios.post('https://open.tiktokapis.com/v2/oauth/token/', new URLSearchParams({
      client_key: process.env.TIKTOK_CLIENT_KEY,
      client_secret: process.env.TIKTOK_CLIENT_SECRET,
      code,
      grant_type: 'authorization_code',
      redirect_uri: `${process.env.SERVER_URL}/auth/tiktok/callback`
    }), { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });

    const accessToken = tokenRes.data.access_token;
    const infoRes = await axios.get('https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,avatar_url,follower_count,likes_count,video_count', {
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    const d = infoRes.data.data.user;
    await pool.query(
      `UPDATE users SET tiktok_open_id=$1, tiktok_display_name=$2, tiktok_avatar=$3,
       tiktok_followers=$4, tiktok_likes=$5, tiktok_videos=$6 WHERE id=$7`,
      [d.open_id, d.display_name, d.avatar_url, d.follower_count || 0, d.likes_count || 0, d.video_count || 0, req.session.userId]
    );
    res.redirect(`${process.env.SITE_URL}/dashboard.html?tiktok=success`);
  } catch (err) {
    console.error('TikTok OAuth Error:', err.response?.data || err.message);
    res.redirect(`${process.env.SITE_URL}/dashboard.html?tiktok=error`);
  }
});

// ==================== إدارة الغرف (تنفيذ الحدود من السيرفر) ====================
app.post('/api/rooms', requireAuth, async (req, res) => {
  try {
    const userRes = await pool.query('SELECT * FROM users WHERE id = $1', [req.session.userId]);
    const user = userRes.rows[0];
    if (!isSubscriptionActive(user)) {
      return res.status(403).json({ error: 'اشتراكك غير مفعل أو منتهي. يرجى التواصل مع الأدمن لتفعيل الاشتراك.' });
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

// ==================== التنبيهات (Alerts) ====================
app.get('/api/alerts/settings', requireAuth, async (req, res) => {
  const result = await pool.query('SELECT * FROM alert_settings WHERE user_id = $1', [req.session.userId]);
  res.json({ alerts: result.rows });
});

app.post('/api/alerts/settings', requireAuth, async (req, res) => {
  const { event_type, message_template, media_url, sound_url, duration_sec, text_color, accent_color } = req.body;
  await pool.query(
    `INSERT INTO alert_settings (user_id, event_type, message_template, media_url, sound_url, duration_sec, text_color, accent_color)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     ON CONFLICT (user_id, event_type) DO UPDATE SET
       message_template=EXCLUDED.message_template,
       media_url=EXCLUDED.media_url,
       sound_url=EXCLUDED.sound_url,
       duration_sec=EXCLUDED.duration_sec,
       text_color=EXCLUDED.text_color,
       accent_color=EXCLUDED.accent_color`,
    [req.session.userId, event_type, message_template, media_url || '', sound_url || '', duration_sec || 5, text_color || '#ffffff', accent_color || '#00f2ea']
  );
  res.json({ message: 'تم حفظ إعدادات التنبيه' });
});

app.post('/api/alerts/test', requireAuth, async (req, res) => {
  const userRes = await pool.query('SELECT alert_key FROM users WHERE id = $1', [req.session.userId]);
  const alertKey = userRes.rows[0].alert_key;
  io.to(`alert_${alertKey}`).emit('trigger_alert', {
    event_type: req.body.event_type || 'follow',
    username: 'متابع تجريبي',
    message_template: req.body.message_template || 'شكراً لك يا {user} على التفاعل! 💜',
    media_url: req.body.media_url || '',
    sound_url: req.body.sound_url || '',
    duration_sec: req.body.duration_sec || 5,
    text_color: req.body.text_color || '#ffffff',
    accent_color: req.body.accent_color || '#00f2ea'
  });
  res.json({ message: 'تم إرسال التنبيه التجريبي إلى OBS' });
});

app.post('/api/alerts/regenerate-key', requireAuth, async (req, res) => {
  const newKey = uuidv4().replace(/-/g, '') + uuidv4().replace(/-/g, '').slice(0, 12);
  await pool.query('UPDATE users SET alert_key = $1 WHERE id = $2', [newKey, req.session.userId]);
  res.json({ alert_key: newKey });
});

// ==================== لوحة الأدمن ====================
app.get('/api/admin/overview', requireAdmin, async (req, res) => {
  const usersRes = await pool.query(
    `SELECT id, username, role, is_active, subscription_expires_at, trial_used, max_rooms, max_players, tiktok_display_name, created_at
     FROM users ORDER BY created_at DESC`
  );
  const openRoomsRes = await pool.query(
    `SELECT r.*, u.username AS streamer_name FROM rooms r JOIN users u ON r.streamer_id = u.id WHERE r.status = 'open' ORDER BY r.created_at DESC`
  );
  let totalOnlinePlayers = 0;
  for (const m of activeRoomPlayers.values()) totalOnlinePlayers += m.size;

  res.json({
    stats: {
      total_streamers: usersRes.rows.filter(u => u.role === 'streamer').length,
      open_rooms: openRoomsRes.rows.length,
      online_players: totalOnlinePlayers
    },
    users: usersRes.rows,
    openRooms: openRoomsRes.rows
  });
});

app.post('/api/admin/users/:id/subscription', requireAdmin, async (req, res) => {
  const { id } = req.params;
  const { is_active, days, use_trial, max_rooms, max_players } = req.body;

  const userRes = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
  if (userRes.rows.length === 0) return res.status(404).json({ error: 'المستخدم غير موجود' });
  const user = userRes.rows[0];

  let expiresAt = user.subscription_expires_at ? new Date(user.subscription_expires_at) : new Date();
  if (expiresAt < new Date()) expiresAt = new Date();

  let trialUsed = user.trial_used;
  if (use_trial) {
    if (trialUsed) return res.status(400).json({ error: 'استخدم هذا الحساب الفترة التجريبية مسبقاً' });
    expiresAt.setDate(expiresAt.getDate() + TRIAL_DAYS);
    trialUsed = true;
  } else if (days) {
    expiresAt.setDate(expiresAt.getDate() + parseInt(days, 10));
  }

  await pool.query(
    `UPDATE users SET is_active=$1, subscription_expires_at=$2, trial_used=$3,
     max_rooms=COALESCE($4, max_rooms), max_players=COALESCE($5, max_players) WHERE id=$6`,
    [is_active !== undefined ? is_active : user.is_active, expiresAt, trialUsed, max_rooms || null, max_players || null, id]
  );
  res.json({ message: 'تم تحديث بيانات الاشتراك والحدود بنجاح', subscription_expires_at: expiresAt });
});

// ==================== Socket.io (الروليت + التنبيهات) ====================
io.on('connection', (socket) => {
  // الانضمام لقناة التنبيهات الخاصة بالستريمر
  socket.on('join_alerts', (alertKey) => {
    if (alertKey) socket.join(`alert_${alertKey}`);
  });

  // الانضمام لغرفة لعبة
  socket.on('join_room', async ({ code, playerName }) => {
    const roomRes = await pool.query(`SELECT * FROM rooms WHERE code = $1 AND status = 'open'`, [code]);
    if (roomRes.rows.length === 0) {
      return socket.emit('error_msg', 'الغرفة غير موجودة أو مغلقة');
    }
    const room = roomRes.rows[0];
    socket.join(code);
    if (!activeRoomPlayers.has(code)) activeRoomPlayers.set(code, new Map());
    const playersMap = activeRoomPlayers.get(code);

    if (playerName) {
      if (playersMap.size >= room.max_players) {
        return socket.emit('error_msg', 'الغرفة ممتلئة حالياً');
      }
      playersMap.set(playerName, { name: playerName, joinedAt: Date.now() });
      const peak = Math.max(room.peak_players, playersMap.size);
      await pool.query(
        `UPDATE rooms SET last_activity_at=NOW(), peak_players=$1, total_players=total_players+1 WHERE code=$2`,
        [peak, code]
      );
    }
    io.to(code).emit('players_update', Array.from(playersMap.values()));
  });

  // أمر "العب" من شات اللعبة أو من قارئ تيك توك
  socket.on('chat_message', async ({ code, playerName, text }) => {
    const msg = (text || '').trim();
    if (msg === 'العب' || msg === 'انضم') {
      const playersMap = activeRoomPlayers.get(code);
      if (playersMap) {
        playersMap.set(playerName, { name: playerName, joinedAt: Date.now() });
        io.to(code).emit('players_update', Array.from(playersMap.values()));
        await pool.query(`UPDATE rooms SET last_activity_at=NOW() WHERE code=$1`, [code]);
      }
    }
    io.to(code).emit('new_chat', { playerName, text: msg });
  });

  // تدوير عجلة الروليت (السيرفر يختار الفائز عشوائياً)
  socket.on('spin_roulette', async ({ code }) => {
    const playersMap = activeRoomPlayers.get(code);
    if (!playersMap || playersMap.size === 0) return;
    const players = Array.from(playersMap.values());
    const winnerIndex = Math.floor(Math.random() * players.length);
    const winner = players[winnerIndex];
    await pool.query(`UPDATE rooms SET winner_name=$1, last_activity_at=NOW() WHERE code=$2`, [winner.name, code]);
    io.to(code).emit('roulette_result', { winner, winnerIndex, total: players.length });
  });
});

// إغلاق الغرف غير النشطة تلقائياً بعد ساعتين
setInterval(async () => {
  try {
    const res = await pool.query(
      `UPDATE rooms SET status='closed', closed_at=NOW()
       WHERE status='open' AND last_activity_at < NOW() - ($1 || ' hours')::interval
       RETURNING code`,
      [INACTIVITY_HOURS]
    );
    res.rows.forEach(r => {
      activeRoomPlayers.delete(r.code);
      io.to(r.code).emit('room_closed', { message: 'أُغلقت الغرفة تلقائياً لعدم وجود نشاط لمدة ساعتين' });
    });
  } catch (e) {
    console.error('Cleanup error:', e);
  }
}, 5 * 60 * 1000);

const PORT = process.env.PORT || 3000;
initDB().then(() => {
  server.listen(PORT, () => console.log(`🚀 سكون لايف يعمل على المنفذ ${PORT}`));
}).catch(err => {
  console.error('فشل تشغيل قاعدة البيانات:', err);
  process.exit(1);
});
