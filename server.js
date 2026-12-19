const express = require('express');
const Database = require('better-sqlite3');
const path = require('path');

const crypto = require('crypto');
const PORT = process.env.PORT || 3000;
const db = new Database(process.env.DB_PATH || path.join(__dirname, 'data', 'stars.db'));
db.pragma('journal_mode = WAL');
db.exec(`
CREATE TABLE IF NOT EXISTS kids(id INTEGER PRIMARY KEY, name TEXT NOT NULL, emoji TEXT DEFAULT '🦊');
CREATE TABLE IF NOT EXISTS ledger(id INTEGER PRIMARY KEY, kid_id INTEGER NOT NULL, delta INTEGER NOT NULL, reason TEXT, ts INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS rewards(id INTEGER PRIMARY KEY, name TEXT NOT NULL, cost INTEGER NOT NULL);
`);

const app = express();
app.disable('x-powered-by');
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Live updates (Server-Sent Events)
const clients = new Set();
const broadcast = () => clients.forEach(r => r.write('data: update\n\n'));
app.get('/api/events', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.write('retry: 2000\n\n');
  clients.add(res);
  req.on('close', () => clients.delete(res));
});
setInterval(() => clients.forEach(r => r.write(': ping\n\n')), 25000);


// --- Parent PIN: stored hashed in the database, set on first run ---
const getPin = () => (db.prepare("SELECT value FROM settings WHERE key='pin'").get() || {}).value;
const validPin = p => /^\d{4,8}$/.test(String(p));
const savePin = pin => {
  const salt = crypto.randomBytes(16).toString('hex');
  const value = salt + ':' + crypto.scryptSync(String(pin), salt, 32).toString('hex');
  db.prepare("INSERT INTO settings(key,value) VALUES('pin',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(value);
};
const checkPin = pin => {
  const stored = getPin();
  if (!stored || !pin) return false;
  const [salt, hash] = stored.split(':');
  const a = Buffer.from(hash, 'hex'), b = crypto.scryptSync(String(pin), salt, 32);
  return crypto.timingSafeEqual(a, b);
};
// Optional: pre-seed the PIN from an environment variable on first start
if (!getPin() && validPin(process.env.PARENT_PIN)) savePin(process.env.PARENT_PIN);

const fails = new Map(); // simple brute-force protection: 5 wrong PINs = 1 minute lock
const parent = (req, res, next) => {
  if (!getPin()) return res.status(403).json({ error: 'Set up a parent PIN first' });
  const f = fails.get(req.ip) || { n: 0, until: 0 };
  if (Date.now() < f.until) return res.status(429).json({ error: 'Too many wrong PINs. Try again in a minute.' });
  if (checkPin(req.get('x-pin'))) { fails.delete(req.ip); return next(); }
  if (++f.n >= 5) { f.n = 0; f.until = Date.now() + 60000; }
  fails.set(req.ip, f);
  res.status(401).json({ error: 'Wrong PIN' });
};
const done = res => { broadcast(); res.json({ ok: true }); };

app.get('/api/state', (req, res) => {
  const kids = db.prepare(`SELECT k.*, COALESCE((SELECT SUM(delta) FROM ledger WHERE kid_id=k.id),0) AS stars FROM kids k ORDER BY k.id`).all();
  const rewards = db.prepare('SELECT * FROM rewards ORDER BY cost').all();
  const history = db.prepare(`SELECT l.*, k.name AS kid FROM ledger l JOIN kids k ON k.id=l.kid_id ORDER BY l.id DESC LIMIT 40`).all();
  res.json({ kids, rewards, history, needsSetup: !getPin() });
});

app.post('/api/setup', (req, res) => {
  if (getPin()) return res.status(409).json({ error: 'A PIN is already set' });
  if (!validPin(req.body.pin)) return res.status(400).json({ error: 'PIN must be 4 to 8 digits' });
  savePin(req.body.pin);
  done(res);
});
app.post('/api/pin', parent, (req, res) => {
  if (!validPin(req.body.pin)) return res.status(400).json({ error: 'PIN must be 4 to 8 digits' });
  savePin(req.body.pin);
  done(res);
});
app.post('/api/verify', parent, (req, res) => res.json({ ok: true }));

app.post('/api/kids', parent, (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 30);
  if (!name) return res.status(400).json({ error: 'Name is required' });
  db.prepare('INSERT INTO kids(name,emoji) VALUES(?,?)').run(name, String(req.body.emoji || '🦊').slice(0, 8));
  done(res);
});
app.patch('/api/kids/:id', parent, (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 30);
  if (!name) return res.status(400).json({ error: 'Name is required' });
  db.prepare('UPDATE kids SET name=?, emoji=? WHERE id=?').run(name, String(req.body.emoji || '🦊').slice(0, 8), req.params.id);
  done(res);
});
app.delete('/api/kids/:id', parent, (req, res) => {
  db.prepare('DELETE FROM ledger WHERE kid_id=?').run(req.params.id);
  db.prepare('DELETE FROM kids WHERE id=?').run(req.params.id);
  done(res);
});

app.post('/api/stars', parent, (req, res) => {
  const delta = parseInt(req.body.delta, 10);
  if (!delta || Math.abs(delta) > 100) return res.status(400).json({ error: 'Invalid star amount' });
  db.prepare('INSERT INTO ledger(kid_id,delta,reason,ts) VALUES(?,?,?,?)')
    .run(req.body.kid_id, delta, String(req.body.reason || '').slice(0, 80), Date.now());
  done(res);
});

app.post('/api/rewards', parent, (req, res) => {
  const name = String(req.body.name || '').trim().slice(0, 40);
  const cost = parseInt(req.body.cost, 10);
  if (!name || !(cost > 0)) return res.status(400).json({ error: 'Reward needs a name and a cost' });
  db.prepare('INSERT INTO rewards(name,cost) VALUES(?,?)').run(name, cost);
  done(res);
});
app.delete('/api/rewards/:id', parent, (req, res) => {
  db.prepare('DELETE FROM rewards WHERE id=?').run(req.params.id);
  done(res);
});

app.post('/api/redeem', parent, (req, res) => {
  const reward = db.prepare('SELECT * FROM rewards WHERE id=?').get(req.body.reward_id);
  const bal = db.prepare('SELECT COALESCE(SUM(delta),0) AS s FROM ledger WHERE kid_id=?').get(req.body.kid_id).s;
  if (!reward) return res.status(404).json({ error: 'Reward not found' });
  if (bal < reward.cost) return res.status(400).json({ error: 'Not enough stars yet' });
  db.prepare('INSERT INTO ledger(kid_id,delta,reason,ts) VALUES(?,?,?,?)')
    .run(req.body.kid_id, -reward.cost, 'Redeemed: ' + reward.name, Date.now());
  done(res);
});

app.listen(PORT, () => console.log(`Star Hunt running on :${PORT}`));
