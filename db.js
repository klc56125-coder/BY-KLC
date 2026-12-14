const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const db = new sqlite3.Database(path.join(__dirname, 'ticaret.db'));

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS companies (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    username TEXT DEFAULT 'oyuncu',
    level INTEGER DEFAULT 1,
    cash REAL DEFAULT 150000,
    net_worth REAL DEFAULT 150000,
    state_json TEXT,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`ALTER TABLE companies ADD COLUMN username TEXT DEFAULT 'oyuncu'`, () => {});

  db.run(`CREATE TABLE IF NOT EXISTS market_prices (
    item_id TEXT PRIMARY KEY,
    price REAL NOT NULL,
    demand INTEGER DEFAULT 100,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS p2p_listings (
    id TEXT PRIMARY KEY,
    seller_id TEXT NOT NULL,
    seller_name TEXT NOT NULL,
    item_id TEXT NOT NULL,
    qty INTEGER NOT NULL,
    unit_price REAL NOT NULL,
    created_at INTEGER NOT NULL
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS p2p_payouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    seller_id TEXT NOT NULL,
    amount REAL NOT NULL,
    buyer_name TEXT NOT NULL,
    item_id TEXT NOT NULL,
    qty INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS rank_rewards (
    player_id TEXT NOT NULL,
    reward_date TEXT NOT NULL,
    rank INTEGER NOT NULL,
    amount REAL NOT NULL,
    xp INTEGER NOT NULL,
    claimed_at INTEGER NOT NULL,
    PRIMARY KEY (player_id, reward_date)
  )`);
  db.run(`CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id TEXT NOT NULL,
    sender_id TEXT NOT NULL,
    sender_name TEXT NOT NULL,
    sender_title TEXT DEFAULT '',
    text TEXT NOT NULL,
    created_at INTEGER NOT NULL
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS weekly_rank_streaks (
    player_id TEXT PRIMARY KEY,
    streak_days INTEGER DEFAULT 0,
    last_checked_day TEXT DEFAULT '',
    last_reward_at INTEGER DEFAULT 0
  )`);
});

module.exports = db;
