const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const bcrypt = require('bcryptjs');
const db = require('./db');
const { sign, optionalAuth, requireAuth, requireAdmin } = require('./auth');
const { validateSuggestion, validatePlace, validateCredentials } = require('./validate');
const { buildPlan, INTEREST_TO_CATEGORIES, TIME_TO_COUNT } = require('./ai');
require('dotenv').config();

const app = express();
app.use(helmet());
const allowed = (process.env.CORS_ORIGIN || '').split(',').map((o) => o.trim()).filter(Boolean);
// No CORS_ORIGIN set (local dev): allow any origin. Otherwise allow only the listed origins.
app.use(cors({ origin: allowed.length && !allowed.includes('*') ? allowed : true }));
app.use(express.json({ limit: '50kb' }));
app.use(optionalAuth);
if (process.env.NODE_ENV !== 'test') {
  app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 50, standardHeaders: true, legacyHeaders: false }));
}

const bad = (res, errors) => res.status(400).json({ error: 'Please fix the highlighted fields.', fields: errors });
const hasErrors = (e) => Object.keys(e).length > 0;
const idParam = (req) => Number.parseInt(req.params.id ?? req.params.placeId, 10);

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

// ---------------- AUTH ----------------
app.post('/api/auth/signup', (req, res) => {
  const { errors, value } = validateCredentials(req.body);
  if (hasErrors(errors)) return bad(res, errors);
  if (db.prepare('SELECT 1 FROM users WHERE email=?').get(value.email))
    return res.status(409).json({ error: 'An account with this email already exists.', fields: { email: 'Email already registered.' } });
  const role = process.env.ADMIN_EMAIL && process.env.ADMIN_EMAIL.toLowerCase() === value.email ? 'admin' : 'user';
  const hash = bcrypt.hashSync(value.password, 10);
  const info = db.prepare('INSERT INTO users (email,password_hash,role) VALUES (?,?,?)').run(value.email, hash, role);
  const user = { id: info.lastInsertRowid, email: value.email, role };
  res.status(201).json({ token: sign(user), user });
});

app.post('/api/auth/login', (req, res) => {
  const { value } = validateCredentials(req.body);
  const row = db.prepare('SELECT * FROM users WHERE email=?').get(value.email);
  if (!row || !bcrypt.compareSync(value.password || '', row.password_hash))
    return res.status(401).json({ error: 'Incorrect email or password.' });
  const user = { id: row.id, email: row.email, role: row.role };
  res.json({ token: sign(user), user });
});

app.get('/api/auth/me', requireAuth, (req, res) => res.json({ user: req.user }));

// ---------------- PLACES (public read, admin write) ----------------
app.get('/api/places', (req, res) => {
  const where = []; const args = [];
  const { area, category, q } = req.query;
  if (area)     { where.push('area = ? COLLATE NOCASE');     args.push(String(area)); }
  if (category) { where.push('category = ? COLLATE NOCASE'); args.push(String(category)); }
  if (q) {
    where.push('(name LIKE ? OR description LIKE ?)');
    const like = `%${String(q).replace(/[%_]/g, '')}%`; args.push(like, like);
  }
  const sql = `SELECT * FROM places ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY area, name`;
  let places = db.prepare(sql).all(...args);
  if (req.user) {
    const saved = new Set(db.prepare('SELECT place_id FROM saved_places WHERE user_id=?').all(req.user.id).map(r => r.place_id));
    places = places.map(p => ({ ...p, saved: saved.has(p.id) }));
  }
  res.json({ count: places.length, places });
});

app.get('/api/places/filters', (_req, res) => res.json({
  areas: db.prepare('SELECT DISTINCT area FROM places ORDER BY area').all().map(r => r.area),
  categories: db.prepare('SELECT DISTINCT category FROM places ORDER BY category').all().map(r => r.category),
}));

app.get('/api/places/:id', (req, res) => {
  const place = db.prepare('SELECT * FROM places WHERE id=?').get(idParam(req));
  if (!place) return res.status(404).json({ error: 'Place not found.' });
  if (req.user) place.saved = !!db.prepare('SELECT 1 FROM saved_places WHERE user_id=? AND place_id=?').get(req.user.id, place.id);
  res.json({ place });
});

const uniqueMsg = (e) => String(e.code || '').startsWith('SQLITE_CONSTRAINT');
app.post('/api/places', requireAdmin, (req, res) => {
  const { errors, value } = validatePlace(req.body);
  if (hasErrors(errors)) return bad(res, errors);
  try {
    const info = db.prepare(`INSERT INTO places (name,area,category,description,access_note,source_url,checked_on)
      VALUES (@name,@area,@category,@description,@access_note,@source_url,@checked_on)`).run({ access_note: null, ...value });
    res.status(201).json({ place: db.prepare('SELECT * FROM places WHERE id=?').get(info.lastInsertRowid) });
  } catch (e) {
    if (uniqueMsg(e)) return res.status(409).json({ error: 'A place with this name already exists.' });
    throw e;
  }
});
app.put('/api/places/:id', requireAdmin, (req, res) => {
  const id = idParam(req);
  if (!db.prepare('SELECT 1 FROM places WHERE id=?').get(id)) return res.status(404).json({ error: 'Place not found.' });
  const { errors, value } = validatePlace(req.body, true);
  if (hasErrors(errors)) return bad(res, errors);
  const keys = Object.keys(value);
  if (!keys.length) return bad(res, { body: 'No fields to update.' });
  db.prepare(`UPDATE places SET ${keys.map(k => `${k}=@${k}`).join(',')} WHERE id=@id`).run({ ...value, id });
  res.json({ place: db.prepare('SELECT * FROM places WHERE id=?').get(id) });
});
app.delete('/api/places/:id', requireAdmin, (req, res) => {
  const info = db.prepare('DELETE FROM places WHERE id=?').run(idParam(req));
  if (!info.changes) return res.status(404).json({ error: 'Place not found.' });
  res.status(204).end();
});

// ---------------- SAVED PLACES (own rows only) ----------------
app.get('/api/saved', requireAuth, (req, res) => {
  const places = db.prepare(`SELECT p.* FROM saved_places s JOIN places p ON p.id = s.place_id
    WHERE s.user_id=? ORDER BY p.area, p.name`).all(req.user.id);
  res.json({ count: places.length, places });
});
app.post('/api/saved/:placeId', requireAuth, (req, res) => {
  const pid = idParam(req);
  if (!db.prepare('SELECT 1 FROM places WHERE id=?').get(pid)) return res.status(404).json({ error: 'Place not found.' });
  const info = db.prepare('INSERT OR IGNORE INTO saved_places (user_id,place_id) VALUES (?,?)').run(req.user.id, pid);
  res.status(info.changes ? 201 : 200).json({ saved: true, place_id: pid });
});
app.delete('/api/saved/:placeId', requireAuth, (req, res) => {
  db.prepare('DELETE FROM saved_places WHERE user_id=? AND place_id=?').run(req.user.id, idParam(req));
  res.json({ saved: false, place_id: idParam(req) });
});

// ---------------- SUGGESTIONS ----------------
app.get('/api/suggestions', requireAuth, (req, res) => {
  const rows = req.user.role === 'admin' && req.query.all === '1'
    ? db.prepare('SELECT * FROM suggestions ORDER BY created_at DESC, id DESC').all()
    : db.prepare('SELECT * FROM suggestions WHERE user_id=? ORDER BY created_at DESC, id DESC').all(req.user.id);
  res.json({ count: rows.length, suggestions: rows });
});
app.post('/api/suggestions', requireAuth, (req, res) => {
  const { errors, value } = validateSuggestion(req.body);
  if (hasErrors(errors)) return bad(res, errors);
  const today = db.prepare(`SELECT COUNT(*) c FROM suggestions WHERE user_id=? AND created_at > datetime('now','-1 day')`).get(req.user.id).c;
  if (today >= 5) return res.status(429).json({ error: 'Daily limit reached: you can send up to 5 suggestions per day.' });
  if (db.prepare('SELECT 1 FROM suggestions WHERE user_id=? AND lower(name)=lower(?)').get(req.user.id, value.name))
    return res.status(409).json({ error: 'You have already suggested this place.', fields: { name: 'Already suggested.' } });
  // status is never taken from the client: always starts as pending
  const info = db.prepare('INSERT INTO suggestions (user_id,name,note) VALUES (?,?,?)').run(req.user.id, value.name, value.note);
  res.status(201).json({ suggestion: db.prepare('SELECT * FROM suggestions WHERE id=?').get(info.lastInsertRowid) });
});
app.patch('/api/suggestions/:id/status', requireAdmin, (req, res) => {
  const status = req.body && req.body.status;
  if (!['pending', 'approved', 'rejected'].includes(status)) return bad(res, { status: 'Status must be pending, approved or rejected.' });
  const info = db.prepare('UPDATE suggestions SET status=? WHERE id=?').run(status, idParam(req));
  if (!info.changes) return res.status(404).json({ error: 'Suggestion not found.' });
  res.json({ suggestion: db.prepare('SELECT * FROM suggestions WHERE id=?').get(idParam(req)) });
});

// ---------------- AI-ASSISTED FEATURE (labelled mock) ----------------
app.post('/api/ai/suggest-plan', (req, res) => {
  const interest = req.body?.interest ?? 'Heritage';
  const time = req.body?.time ?? 'half day';
  if (!INTEREST_TO_CATEGORIES[interest]) return bad(res, { interest: `Interest must be one of: ${Object.keys(INTEREST_TO_CATEGORIES).join(', ')}.` });
  if (!TIME_TO_COUNT[time]) return bad(res, { time: `Time must be one of: ${Object.keys(TIME_TO_COUNT).join(', ')}.` });
  const places = db.prepare('SELECT id,name,area,category FROM places').all();
  res.json({ mode: 'mock', notice: 'Mock AI - no live API used', plan: buildPlan(places, interest, time) });
});

// ---------------- ERRORS (never leak raw DB errors) ----------------
app.use('/api', (_req, res) => res.status(404).json({ error: 'Route not found.' }));
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON body.' });
  console.error(err);
  res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

module.exports = app;
