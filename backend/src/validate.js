// Small validation helpers: every rule returns an error string or null.
const isHttpUrl = (s) => {
  try { const u = new URL(s); return u.protocol === 'http:' || u.protocol === 'https:'; }
  catch { return false; }
};

function validateSuggestion(body = {}) {
  const errors = {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const note = typeof body.note === 'string' ? body.note.trim() : '';
  if (!name) errors.name = 'Place name is required.';
  else if (name.length < 3 || name.length > 80) errors.name = 'Place name must be 3-80 characters.';
  if (!note) errors.note = 'Note is required.';
  else if (note.length < 10 || note.length > 300) errors.note = 'Note must be 10-300 characters.';
  return { errors, value: { name, note } };
}

function validatePlace(body = {}, partial = false) {
  const errors = {};
  const out = {};
  const req = ['name', 'area', 'category', 'description', 'source_url', 'checked_on'];
  for (const f of [...req, 'access_note']) {
    if (body[f] === undefined) { if (!partial && req.includes(f)) errors[f] = `${f} is required.`; continue; }
    const v = typeof body[f] === 'string' ? body[f].trim() : body[f];
    if (req.includes(f) && !v) { errors[f] = `${f} is required.`; continue; }
    out[f] = v;
  }
  if (out.source_url !== undefined && !isHttpUrl(out.source_url)) errors.source_url = 'source_url must be a valid http(s) URL.';
  if (out.checked_on !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(out.checked_on)) errors.checked_on = 'checked_on must be YYYY-MM-DD.';
  return { errors, value: out };
}

function validateCredentials(body = {}) {
  const errors = {};
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.';
  if (password.length < 8) errors.password = 'Password must be at least 8 characters.';
  return { errors, value: { email, password } };
}

module.exports = { validateSuggestion, validatePlace, validateCredentials, isHttpUrl };
