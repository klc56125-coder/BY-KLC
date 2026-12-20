const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data.json');

let db = { players: {}, generalChat: [], dms: {} };
if (fs.existsSync(DATA_FILE)) {
  try { db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch (e) {}
}
function saveDb() {
  try { fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2)); } catch (e) {}
}

const server = http.createServer((req, res) => {
  const reqPath = (req.url || '/').split('?')[0];
  if (reqPath === '/' || reqPath === '/index.html') {
    const filePath = path.join(__dirname, 'index.html');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    if (req.method === 'HEAD') { res.end(); return; }
    fs.createReadStream(filePath).pipe(res);
    return;
  }
  if (reqPath === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
    return;
  }
  res.writeHead(404);
  res.end('Bulunamadi');
});

const wss = new WebSocketServer({ server, path: '/ws' });
const clients = new Map(); // ws -> playerId

function broadcast(payload, exceptWs = null) {
  const raw = JSON.stringify(payload);
  for (const ws of wss.clients) {
    if (ws.readyState === 1 && ws !== exceptWs) ws.send(raw);
  }
}

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'history', generalChat: db.generalChat || [] }));
  ws.send(JSON.stringify({ type: 'leaderboard', players: Object.values(db.players || {}) }));
  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch { return; }

    if (msg.type === 'register') {
      const pid = String(msg.username || 'Bey').trim();
      clients.set(ws, pid);
      db.players[pid] = {
        id: pid,
        name: pid,
        beylik: String(msg.beylik || 'Beylik').trim(),
        stars: Number(msg.stars || 0),
        trophies: Number(msg.trophies || 0),
        online: true,
      };
      saveDb();
      broadcast({ type: 'leaderboard', players: Object.values(db.players) });
      return;
    }

    const sender = clients.get(ws) || 'Bey';
    const time = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

    if (msg.type === 'chat_general' && msg.text) {
      const entry = {
        from: sender,
        beylik: (db.players[sender] && db.players[sender].beylik) || 'Beylik',
        text: String(msg.text).slice(0, 160),
        time,
        mine: false,
      };
      db.generalChat.push(entry);
      if (db.generalChat.length > 80) db.generalChat.shift();
      saveDb();
      broadcast({ type: 'chat_general', entry }, ws);
    } else if (msg.type === 'chat_dm' && msg.to && msg.text) {
      const entry = { from: sender, text: String(msg.text).slice(0, 160), time, mine: false };
      for (const [sock, pid] of clients.entries()) {
        if (pid === msg.to && sock.readyState === 1) {
          sock.send(JSON.stringify({ type: 'chat_dm', peerId: sender, entry }));
        }
      }
    } else if (msg.type === 'send_troops' && msg.to && msg.troop && msg.qty > 0) {
      for (const [sock, pid] of clients.entries()) {
        if (pid === msg.to && sock.readyState === 1) {
          sock.send(JSON.stringify({
            type: 'troops_received',
            from: sender,
            troop: String(msg.troop),
            qty: Math.max(1, Math.floor(Number(msg.qty))),
          }));
        }
      }
    }
  });

  ws.on('close', () => {
    const pid = clients.get(ws);
    if (pid && db.players[pid]) {
      db.players[pid].online = false;
      saveDb();
    }
    clients.delete(ws);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Osmanli Savaslari Online calisiyor: http://localhost:${PORT}`);
});
