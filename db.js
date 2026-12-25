const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const { v4: uuidv4 } = require('uuid');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

function normalizeUsername(name) {
  return String(name || '').trim().toLowerCase();
}

async function ensureSingleAdmin(client) {
  const envUser = normalizeUsername(process.env.ADMIN_USERNAME);
  const envPass = process.env.ADMIN_PASSWORD;

  if (!envUser || !envPass) {
    console.warn('⚠️ لم يتم ضبط ADMIN_USERNAME أو ADMIN_PASSWORD في متغيرات البيئة');
    return;
  }

  const hash = await bcrypt.hash(envPass, 12);
  const existingAdmins = await client.query(
    `SELECT id, username FROM users WHERE role = 'admin' ORDER BY id ASC`
  );

  if (existingAdmins.rows.length === 0) {
    const conflict = await client.query('SELECT id FROM users WHERE username = $1', [envUser]);
    if (conflict.rows.length > 0) {
      await client.query(
        `UPDATE users SET role = 'admin', password_hash = $1, is_active = TRUE WHERE id = $2`,
        [hash, conflict.rows[0].id]
      );
    } else {
      await client.query(
        `INSERT INTO users (username, password_hash, role, is_active, alert_key)
         VALUES ($1, $2, 'admin', TRUE, $3)`,
        [envUser, hash, uuidv4().replace(/-/g, '')]
      );
    }
    return;
  }

  const primaryAdmin = existingAdmins.rows[0];
  await client.query(
    `UPDATE users SET username = $1, password_hash = $2, role = 'admin', is_active = TRUE WHERE id = $3`,
    [envUser, hash, primaryAdmin.id]
  );

  // إزالة أي حساب أدمن إضافي إن وُجد (إبقاء حساب أدمن واحد فقط)
  if (existingAdmins.rows.length > 1) {
    await client.query(`DELETE FROM users WHERE role = 'admin' AND id <> $1`, [primaryAdmin.id]);
  }
}

async function initDB() {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        username VARCHAR(50) UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role VARCHAR(20) DEFAULT 'streamer',
        is_active BOOLEAN DEFAULT FALSE,
        subscription_expires_at TIMESTAMP NULL,
        trial_used BOOLEAN DEFAULT FALSE,
        max_rooms INT DEFAULT 2,
        max_players INT DEFAULT 100,
        alert_key VARCHAR(100) UNIQUE NOT NULL,
        tiktok_open_id VARCHAR(100) NULL,
        tiktok_display_name VARCHAR(100) NULL,
        tiktok_avatar TEXT NULL,
        tiktok_followers INT DEFAULT 0,
        tiktok_likes INT DEFAULT 0,
        tiktok_videos INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS rooms (
        id SERIAL PRIMARY KEY,
        code VARCHAR(10) UNIQUE NOT NULL,
        streamer_id INT REFERENCES users(id) ON DELETE CASCADE,
        game_type VARCHAR(30) DEFAULT 'roulette',
        status VARCHAR(20) DEFAULT 'open',
        max_players INT DEFAULT 100,
        peak_players INT DEFAULT 0,
        total_players INT DEFAULT 0,
        winner_name VARCHAR(100) NULL,
        last_activity_at TIMESTAMP DEFAULT NOW(),
        created_at TIMESTAMP DEFAULT NOW(),
        closed_at TIMESTAMP NULL
      );

      CREATE TABLE IF NOT EXISTS alert_settings (
        id SERIAL PRIMARY KEY,
        user_id INT REFERENCES users(id) ON DELETE CASCADE,
        event_type VARCHAR(30) NOT NULL,
        message_template TEXT NOT NULL,
        media_url TEXT NULL,
        sound_url TEXT NULL,
        duration_sec INT DEFAULT 5,
        text_color VARCHAR(20) DEFAULT '#ffffff',
        accent_color VARCHAR(20) DEFAULT '#00f2ea',
        UNIQUE(user_id, event_type)
      );

      CREATE TABLE IF NOT EXISTS chat_commands (
        id SERIAL PRIMARY KEY,
        user_id INT REFERENCES users(id) ON DELETE CASCADE,
        command_word VARCHAR(50) NOT NULL,
        action VARCHAR(50) DEFAULT 'join',
        UNIQUE(user_id, command_word)
      );
    `);

    await ensureSingleAdmin(client);
    console.log('✅ قاعدة البيانات وحساب الأدمن جاهزان');
  } finally {
    client.release();
  }
}

module.exports = { pool, initDB, normalizeUsername };
