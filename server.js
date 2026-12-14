require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const fs = require('fs');
const db = require('./db');
const { tickGlobalMarket } = require('./economy');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST', 'DELETE'] }
});

// APK (file://, capacitor://) ve tarayıcılar için CORS desteği
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, 'public')));
['index.html', 'admin.html', 'manifest.json', 'icon.svg'].forEach((file) => {
  app.get('/' + file, (req, res, next) => {
    const pubPath = path.join(__dirname, 'public', file);
    const rootPath = path.join(__dirname, file);
    if (fs.existsSync(pubPath)) return res.sendFile(pubPath);
    if (fs.existsSync(rootPath)) return res.sendFile(rootPath);
    next();
  });
});
app.get('/', (req, res) => {
  const pubIndex = path.join(__dirname, 'public', 'index.html');
  const rootIndex = path.join(__dirname, 'index.html');
  if (fs.existsSync(pubIndex)) return res.sendFile(pubIndex);
  if (fs.existsSync(rootIndex)) return res.sendFile(rootIndex);
  res.status(404).send('index.html bulunamadi');
});

let globalMarket = {};

// API: Sunucu sağlık kontrolü
app.get('/api/health', (req, res) => {
  res.json({ ok: true, time: Date.now() });
});

const RANK_REWARDS = {
  1: { cash: 100000, xp: 500, label: 'Altın Şampiyon Ödülü' },
  2: { cash: 60000,  xp: 300, label: 'Gümüş İkincilik Ödülü' },
  3: { cash: 35000,  xp: 150, label: 'Bronz Üçüncülük Ödülü' }
};

// API: Canlı Oyuncu Sıralaması & Yeni Gelen Şirketler
app.get('/api/leaderboard', (req, res) => {
  db.all(
    'SELECT id, name, username, level, cash, net_worth, state_json, updated_at FROM companies ORDER BY net_worth DESC LIMIT 50',
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ ok: false, error: err.message });
      db.all(
        'SELECT id, name, username, level, cash, net_worth, state_json, updated_at FROM companies ORDER BY rowid DESC LIMIT 12',
        [],
        (rErr, recentRows) => {
          res.json({
            ok: true,
            leaderboard: rows || [],
            recent: rErr ? [] : (recentRows || []),
            rank_rewards: RANK_REWARDS
          });
        }
      );
    }
  );
});

// API: İlk 3 Sıralama Ödülünü Talep Et (Günde 1 Kez)
app.post('/api/leaderboard/claim-reward', (req, res) => {
  const playerId = String(req.body?.player_id || '').trim();
  if (!playerId) return res.status(400).json({ ok: false, error: 'Oyuncu kimliği eksik.' });
  const today = new Date().toISOString().slice(0, 10);

  db.all('SELECT id FROM companies ORDER BY net_worth DESC LIMIT 3', [], (err, topRows) => {
    if (err) return res.status(500).json({ ok: false, error: err.message });
    const rankIdx = (topRows || []).findIndex(r => r.id === playerId);
    if (rankIdx === -1) {
      return res.status(400).json({ ok: false, error: 'Sıralama ödülü yalnızca ilk 3 sıradaki şirketlere verilir.' });
    }
    const rank = rankIdx + 1;
    const reward = RANK_REWARDS[rank];
    db.get('SELECT * FROM rank_rewards WHERE player_id = ? AND reward_date = ?', [playerId, today], (cErr, existing) => {
      if (cErr) return res.status(500).json({ ok: false, error: cErr.message });
      if (existing) {
        return res.status(400).json({ ok: false, error: 'Bugünkü sıralama ödülünüzü zaten aldınız.' });
      }
      db.run(
        'INSERT INTO rank_rewards (player_id, reward_date, rank, amount, xp, claimed_at) VALUES (?, ?, ?, ?, ?, ?)',
        [playerId, today, rank, reward.cash, reward.xp, Date.now()],
        (iErr) => {
          if (iErr) return res.status(500).json({ ok: false, error: iErr.message });
          res.json({ ok: true, rank, cash: reward.cash, xp: reward.xp, label: reward.label, date: today });
        }
      );
    });
  });
});

// API: Şirket kaydını getir veya kaydet
app.get('/api/company/:id', (req, res) => {
  db.get('SELECT * FROM companies WHERE id = ?', [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(row || null);
  });
});

app.post('/api/company/:id', (req, res) => {
  const { name, username, level, cash, net_worth, state_json } = req.body;
  db.run(
    `INSERT INTO companies (id, name, username, level, cash, net_worth, state_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
     ON CONFLICT(id) DO UPDATE SET
       name=excluded.name, username=excluded.username, level=excluded.level, cash=excluded.cash,
       net_worth=excluded.net_worth, state_json=excluded.state_json, updated_at=CURRENT_TIMESTAMP`,
    [req.params.id, name || 'Şirket', username || 'oyuncu', Number(level || 1), Number(cash || 0), Number(net_worth || 0), JSON.stringify(state_json || {})],
    (err) => {
      if (err) return res.status(500).json({ error: err.message });
      io.emit('leaderboard:update');
      res.json({ ok: true });
    }
  );
});

// API: Çok Oyunculu P2P Pazar İlanları
app.get('/api/p2p/listings', (req, res) => {
  db.all('SELECT * FROM p2p_listings WHERE qty > 0 ORDER BY created_at DESC LIMIT 100', [], (err, rows) => {
    if (err) return res.status(500).json({ ok: false, error: err.message });
    res.json({ ok: true, listings: rows || [] });
  });
});

app.post('/api/p2p/listings', (req, res) => {
  const { id, seller_id, seller_name, item_id, qty, unit_price } = req.body;
  const cleanQty = parseInt(qty, 10);
  const cleanPrice = Number(unit_price);
  if (!id || !seller_id || !item_id || !cleanQty || cleanQty <= 0 || !cleanPrice || cleanPrice <= 0) {
    return res.status(400).json({ ok: false, error: 'Geçersiz ilan bilgileri.' });
  }
  const now = Date.now();
  db.run(
    'INSERT INTO p2p_listings (id, seller_id, seller_name, item_id, qty, unit_price, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, seller_id, seller_name || 'Oyuncu', item_id, cleanQty, cleanPrice, now],
    (err) => {
      if (err) return res.status(500).json({ ok: false, error: err.message });
      io.emit('p2p:update');
      res.json({ ok: true });
    }
  );
});

app.post('/api/p2p/buy', (req, res) => {
  const { listing_id, buyer_id, buyer_name, qty } = req.body;
  const buyQty = parseInt(qty, 10);
  if (!listing_id || !buyer_id || !buyQty || buyQty <= 0) {
    return res.status(400).json({ ok: false, error: 'Geçersiz alım miktarı.' });
  }

  db.get('SELECT * FROM p2p_listings WHERE id = ?', [listing_id], (err, row) => {
    if (err) return res.status(500).json({ ok: false, error: err.message });
    if (!row || row.qty <= 0) return res.status(404).json({ ok: false, error: 'Bu ilan artık mevcut değil.' });
    if (row.seller_id === buyer_id) return res.status(400).json({ ok: false, error: 'Kendi ilanınızı satın alamazsınız.' });
    if (buyQty > row.qty) return res.status(400).json({ ok: false, error: `İlanda yalnızca ${row.qty} adet kaldı.` });

    const newQty = row.qty - buyQty;
    const totalCost = Math.round(buyQty * row.unit_price);

    const finishBuy = (uErr) => {
      if (uErr) return res.status(500).json({ ok: false, error: uErr.message });
      db.run(
        'INSERT INTO p2p_payouts (seller_id, amount, buyer_name, item_id, qty, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [row.seller_id, totalCost, buyer_name || 'Bir Oyuncu', row.item_id, buyQty, Date.now()],
        () => {
          io.emit('p2p:update');
          io.emit('p2p:sold', { seller_id: row.seller_id, amount: totalCost, buyer_name: buyer_name || 'Bir Oyuncu', item_id: row.item_id, qty: buyQty });
          res.json({ ok: true, item_id: row.item_id, qty: buyQty, total_cost: totalCost, seller_name: row.seller_name });
        }
      );
    };

    if (newQty <= 0) {
      db.run('DELETE FROM p2p_listings WHERE id = ?', [listing_id], finishBuy);
    } else {
      db.run('UPDATE p2p_listings SET qty = ? WHERE id = ?', [newQty, listing_id], finishBuy);
    }
  });
});

app.delete('/api/p2p/listings/:id', (req, res) => {
  const sellerId = String(req.query.seller_id || '').trim();
  db.get('SELECT * FROM p2p_listings WHERE id = ?', [req.params.id], (err, row) => {
    if (err) return res.status(500).json({ ok: false, error: err.message });
    if (!row) return res.status(404).json({ ok: false, error: 'İlan bulunamadı.' });
    if (sellerId && row.seller_id !== sellerId) return res.status(403).json({ ok: false, error: 'Yetkisiz işlem.' });

    db.run('DELETE FROM p2p_listings WHERE id = ?', [req.params.id], (dErr) => {
      if (dErr) return res.status(500).json({ ok: false, error: dErr.message });
      io.emit('p2p:update');
      res.json({ ok: true, returned_item: row.item_id, returned_qty: row.qty });
    });
  });
});

// API: Satıcının bekleyen P2P kazançlarını tahsil etmesi
app.get('/api/p2p/payouts/:sellerId', (req, res) => {
  const sellerId = req.params.sellerId;
  db.all('SELECT * FROM p2p_payouts WHERE seller_id = ? ORDER BY id ASC', [sellerId], (err, rows) => {
    if (err) return res.status(500).json({ ok: false, error: err.message });
    if (!rows || rows.length === 0) return res.json({ ok: true, payouts: [] });
    const ids = rows.map(r => r.id);
    db.run(`DELETE FROM p2p_payouts WHERE id IN (${ids.map(() => '?').join(',')})`, ids, () => {
      res.json({ ok: true, payouts: rows });
    });
  });
});

const WEEKLY_TOP3_REWARDS = {
  1: { cash: 250000, xp: 1000, label: 'Haftalık 1. Sıra Şampiyonu' },
  2: { cash: 150000, xp: 600,  label: 'Haftalık 2. Sıra Ödülü' },
  3: { cash: 90000,  xp: 350,  label: 'Haftalık 3. Sıra Ödülü' }
};

// API: Haftalık İlk 3 Koruma Kontrolü ve Otomatik Ödül
app.post('/api/leaderboard/weekly-check', (req, res) => {
  const playerId = String(req.body?.player_id || '').trim();
  if (!playerId) return res.status(400).json({ ok: false, error: 'Oyuncu kimliği eksik.' });
  const today = new Date().toISOString().slice(0, 10);
  const now = Date.now();

  db.all('SELECT id FROM companies ORDER BY net_worth DESC LIMIT 3', [], (err, topRows) => {
    if (err) return res.status(500).json({ ok: false, error: err.message });
    const rankIdx = (topRows || []).findIndex(r => r.id === playerId);
    const inTop3 = rankIdx !== -1;
    const rank = inTop3 ? rankIdx + 1 : 0;

    db.get('SELECT * FROM weekly_rank_streaks WHERE player_id = ?', [playerId], (sErr, row) => {
      if (sErr) return res.status(500).json({ ok: false, error: sErr.message });
      if (!inTop3) {
        db.run(
          'INSERT INTO weekly_rank_streaks (player_id, streak_days, last_checked_day, last_reward_at) VALUES (?, 0, ?, ?) ON CONFLICT(player_id) DO UPDATE SET streak_days=0, last_checked_day=excluded.last_checked_day',
          [playerId, today, row ? row.last_reward_at : 0],
          () => res.json({ ok: true, inTop3: false, streakDays: 0, reward: null })
        );
        return;
      }

      let streakDays = row ? Number(row.streak_days || 0) : 0;
      const lastDay = row ? String(row.last_checked_day || '') : '';
      let lastRewardAt = row ? Number(row.last_reward_at || 0) : 0;

      if (lastDay !== today) {
        streakDays = Math.min(7, streakDays + 1);
      } else if (streakDays === 0) {
        streakDays = 1;
      }

      let grantedReward = null;
      if (streakDays >= 7 && (now - lastRewardAt) >= 6 * 24 * 60 * 60 * 1000) {
        const rw = WEEKLY_TOP3_REWARDS[rank];
        grantedReward = { rank, cash: rw.cash, xp: rw.xp, label: rw.label };
        lastRewardAt = now;
        streakDays = 0;
      }

      db.run(
        `INSERT INTO weekly_rank_streaks (player_id, streak_days, last_checked_day, last_reward_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(player_id) DO UPDATE SET streak_days=excluded.streak_days, last_checked_day=excluded.last_checked_day, last_reward_at=excluded.last_reward_at`,
        [playerId, streakDays, today, lastRewardAt],
        () => res.json({ ok: true, inTop3: true, rank, streakDays, reward: grantedReward })
      );
    });
  });
});

// API: Genel & Özel (DM) Mesajlaşma
app.get('/api/messages', (req, res) => {
  const roomId = String(req.query.room_id || 'global').trim();
  const playerId = String(req.query.player_id || '').trim();
  if (roomId.startsWith('dm:')) {
    const parts = roomId.slice(3).split(':');
    if (!playerId || !parts.includes(playerId)) {
      return res.status(403).json({ ok: false, error: 'Bu özel sohbete erişim yetkiniz yok.' });
    }
  }
  db.all(
    'SELECT id, room_id, sender_id, sender_name, sender_title, text, created_at FROM messages WHERE room_id = ? ORDER BY id DESC LIMIT 60',
    [roomId],
    (err, rows) => {
      if (err) return res.status(500).json({ ok: false, error: err.message });
      res.json({ ok: true, messages: (rows || []).reverse() });
    }
  );
});

app.get('/api/dm-threads/:playerId', (req, res) => {
  const pid = String(req.params.playerId || '').trim();
  if (!pid) return res.json({ ok: true, threads: [] });
  db.all(
    `SELECT room_id, MAX(created_at) AS last_at
     FROM messages
     WHERE room_id LIKE 'dm:%' AND (room_id LIKE ? OR room_id LIKE ?)
     GROUP BY room_id
     ORDER BY last_at DESC LIMIT 25`,
    [`dm:${pid}:%`, `dm:%:${pid}`],
    (err, rows) => {
      if (err) return res.status(500).json({ ok: false, error: err.message });
      res.json({ ok: true, threads: rows || [] });
    }
  );
});

app.post('/api/messages', (req, res) => {
  const roomId = String(req.body?.room_id || 'global').trim();
  const senderId = String(req.body?.sender_id || '').trim();
  const senderName = String(req.body?.sender_name || 'Oyuncu').trim().slice(0, 60);
  const senderTitle = String(req.body?.sender_title || '').trim().slice(0, 40);
  const text = String(req.body?.text || '').trim().slice(0, 500);
  if (!senderId || !text) {
    return res.status(400).json({ ok: false, error: 'Mesaj boş olamaz.' });
  }
  if (roomId.startsWith('dm:')) {
    const parts = roomId.slice(3).split(':');
    if (!parts.includes(senderId)) {
      return res.status(403).json({ ok: false, error: 'Yetkisiz mesaj gönderimi.' });
    }
  }
  if (roomId === 'announcements') {
    const norm = (s) => String(s || '').toLowerCase()
      .replace(/ı/g, 'i').replace(/İ/g, 'i').replace(/ş/g, 's')
      .replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');
    const sn = norm(senderName);
    const isOwner = sn.includes('ihtiyar') || sn.includes('by klc') || sn.includes('byklc') || sn.includes('admin');
    if (!isOwner) {
      return res.status(403).json({ ok: false, error: 'Duyuru paneline yalnızca Admin mesaj gönderebilir.' });
    }
  }
  const now = Date.now();
  db.run(
    'INSERT INTO messages (room_id, sender_id, sender_name, sender_title, text, created_at) VALUES (?, ?, ?, ?, ?, ?)',
    [roomId, senderId, senderName, senderTitle, text, now],
    function (err) {
      if (err) return res.status(500).json({ ok: false, error: err.message });
      const msgObj = { id: this.lastID, room_id: roomId, sender_id: senderId, sender_name: senderName, sender_title: senderTitle, text, created_at: now };
      io.emit('chat:message', msgObj);
      res.json({ ok: true, message: msgObj });
    }
  );
});

io.on('connection', (socket) => {
  socket.emit('market:update', globalMarket);
  socket.on('company:sync', (data) => {
    if (!data || typeof data !== 'object') return;
    socket.broadcast.emit('competitor:update', {
      id: data.id,
      name: data.name,
      level: data.level,
      net_worth: data.net_worth
    });
  });
});

setInterval(() => {
  globalMarket = tickGlobalMarket(globalMarket);
  io.emit('market:update', globalMarket);
}, 5000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Ticaret İmparatorluğu 3D sunucusu http://localhost:${PORT} adresinde çalışıyor.`);
});
