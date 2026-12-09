// Service layer: the ONLY file that talks to the backend.
const BASE = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
export const getToken = () => localStorage.getItem('token');

async function req(method, path, body) {
  let r;
  try {
    r = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(getToken() ? { Authorization: 'Bearer ' + getToken() } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw { message: 'Network problem. Please check your connection and try again.', fields: {} };
  }
  const text = await r.text();
  const data = text ? JSON.parse(text) : null;
  if (!r.ok) throw { status: r.status, message: data?.error || 'Something went wrong.', fields: data?.fields || {} };
  return data;
}
const qs = (o) => { const p = new URLSearchParams(); Object.entries(o).forEach(([k, v]) => v && p.set(k, v)); const s = p.toString(); return s ? '?' + s : ''; };

export const api = {
  signup: (email, password) => req('POST', '/auth/signup', { email, password }),
  login: (email, password) => req('POST', '/auth/login', { email, password }),
  me: () => req('GET', '/auth/me'),
  places: (f) => req('GET', '/places' + qs(f)),
  filters: () => req('GET', '/places/filters'),
  place: (id) => req('GET', '/places/' + id),
  saved: () => req('GET', '/saved'),
  save: (id) => req('POST', '/saved/' + id),
  unsave: (id) => req('DELETE', '/saved/' + id),
  suggestions: () => req('GET', '/suggestions'),
  suggest: (name, note) => req('POST', '/suggestions', { name, note }),
  plan: (interest, time) => req('POST', '/ai/suggest-plan', { interest, time }),
};
