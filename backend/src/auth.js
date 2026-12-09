const jwt = require('jsonwebtoken');
const db = require('./db');
require('dotenv').config();

const SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? null : 'dev-only-secret-change-me');
if (!SECRET) throw new Error('JWT_SECRET must be set in production');

const sign = (user) => jwt.sign({ sub: user.id, role: user.role }, SECRET, { expiresIn: '7d' });

// Attaches req.user if a valid token is present; never throws.
function optionalAuth(req, _res, next) {
  const h = req.headers.authorization || '';
  if (h.startsWith('Bearer ')) {
    try {
      const p = jwt.verify(h.slice(7), SECRET);
      const u = db.prepare('SELECT id,email,role FROM users WHERE id=?').get(p.sub);
      if (u) req.user = u;
    } catch { /* invalid token -> treated as logged out */ }
  }
  next();
}
const requireAuth = (req, res, next) =>
  req.user ? next() : res.status(401).json({ error: 'Please log in to continue.' });
const requireAdmin = (req, res, next) =>
  !req.user ? res.status(401).json({ error: 'Please log in to continue.' })
  : req.user.role !== 'admin' ? res.status(403).json({ error: 'Admin access required.' }) : next();

module.exports = { sign, optionalAuth, requireAuth, requireAdmin };
