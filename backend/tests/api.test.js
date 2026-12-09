process.env.NODE_ENV = 'test';
process.env.DB_FILE = ':memory:';
process.env.ADMIN_EMAIL = 'admin@test.com';
const test = require('node:test');
const assert = require('node:assert');
require('../db/seed'); // seeds the in-memory DB
const app = require('../src/app');

let base; let server;
test.before(async () => { server = app.listen(0); base = `http://localhost:${server.address().port}/api`; });
test.after(() => server.close());

async function call(method, path, { token, body } = {}) {
  const r = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await r.text();
  return { status: r.status, data: text ? JSON.parse(text) : null };
}
const signup = async (email) => (await call('POST', '/auth/signup', { body: { email, password: 'password123' } })).data.token;

let alice, bob, admin;
test('setup users', async () => { alice = await signup('alice@test.com'); bob = await signup('bob@test.com'); admin = await signup('admin@test.com'); });

test('T1: Heritage + selected area returns only matching places', async () => {
  const { status, data } = await call('GET', '/places?category=Heritage&area=Vrindavan');
  assert.equal(status, 200);
  assert.ok(data.count >= 1);
  for (const p of data.places) { assert.equal(p.category, 'Heritage'); assert.equal(p.area, 'Vrindavan'); }
  const all = await call('GET', '/places?category=Heritage');
  assert.ok(all.data.count >= 5, 'at least 5 heritage places');
  assert.ok(new Set(all.data.places.map(p => p.area)).size >= 3, 'heritage spans at least 3 areas');
});

test('T1b: search + filter + empty result', async () => {
  const s = await call('GET', '/places?q=museum');
  assert.ok(s.data.places.some(p => p.name.includes('Museum')));
  const none = await call('GET', '/places?category=Heritage&area=Barsana');
  assert.equal(none.data.count, 0);
});

test('T2: logged-in user saves a place and sees it in My Visit List', async () => {
  const { data: { places } } = await call('GET', '/places');
  const id = places[0].id;
  assert.equal((await call('POST', `/saved/${id}`, { token: alice })).status, 201);
  assert.equal((await call('POST', `/saved/${id}`, { token: alice })).status, 200, 'saving twice is harmless');
  const list = await call('GET', '/saved', { token: alice });
  assert.equal(list.data.count, 1);
  assert.equal(list.data.places[0].id, id);
  const disc = await call('GET', '/places', { token: alice });
  assert.equal(disc.data.places.find(p => p.id === id).saved, true);
});

test('T3: removing a place deletes it from the list', async () => {
  const { data: { places } } = await call('GET', '/saved', { token: alice });
  await call('DELETE', `/saved/${places[0].id}`, { token: alice });
  assert.equal((await call('GET', '/saved', { token: alice })).data.count, 0);
});

test('T4: place details include description, access note, source and checked date', async () => {
  const { data } = await call('GET', '/places/1');
  for (const f of ['description', 'access_note', 'source_url', 'checked_on']) assert.ok(data.place[f], f);
  assert.match(data.place.source_url, /^https?:\/\//);
  assert.equal((await call('GET', '/places/99999')).status, 404);
});

test('T5: valid suggestion is saved as pending', async () => {
  const r = await call('POST', '/suggestions', { token: alice, body: { name: '  Rangji Temple ', note: 'South Indian style temple in Vrindavan worth adding.', status: 'approved' } });
  assert.equal(r.status, 201);
  assert.equal(r.data.suggestion.status, 'pending', 'client cannot set status');
  assert.equal(r.data.suggestion.name, 'Rangji Temple', 'name trimmed');
  assert.equal((await call('GET', '/suggestions', { token: alice })).data.count, 1);
});

test('T6: invalid suggestion is blocked with field errors', async () => {
  const r = await call('POST', '/suggestions', { token: alice, body: { name: 'ab', note: 'short' } });
  assert.equal(r.status, 400);
  assert.ok(r.data.fields.name && r.data.fields.note);
});

test('duplicate suggestion (case-insensitive) rejected', async () => {
  const r = await call('POST', '/suggestions', { token: alice, body: { name: 'RANGJI temple', note: 'Duplicate attempt with different case.' } });
  assert.equal(r.status, 409);
});

test('rate limit: max 5 suggestions per user per day', async () => {
  for (let i = 0; i < 4; i++) {
    const r = await call('POST', '/suggestions', { token: alice, body: { name: `Spot number ${i}`, note: 'A valid note that is long enough.' } });
    assert.equal(r.status, 201);
  }
  const r = await call('POST', '/suggestions', { token: alice, body: { name: 'One too many', note: 'A valid note that is long enough.' } });
  assert.equal(r.status, 429);
});

test('PERMISSIONS: users cannot see each other\'s saved places or suggestions', async () => {
  await call('POST', '/saved/2', { token: alice });
  assert.equal((await call('GET', '/saved', { token: bob })).data.count, 0);
  assert.equal((await call('GET', '/suggestions', { token: bob })).data.count, 0);
  assert.equal((await call('GET', '/suggestions?all=1', { token: bob })).data.count, 0, 'normal user cannot list all');
});

test('PERMISSIONS: logged-out users are blocked from protected routes', async () => {
  assert.equal((await call('GET', '/saved')).status, 401);
  assert.equal((await call('POST', '/saved/1')).status, 401);
  assert.equal((await call('POST', '/suggestions', { body: { name: 'abc', note: 'long enough note here' } })).status, 401);
  assert.equal((await call('GET', '/places')).status, 200, 'browsing stays public');
});

test('PERMISSIONS: only admin can edit places or change suggestion status', async () => {
  const newPlace = { name: 'Test Ghat', area: 'Mathura City', category: 'Ghat', description: 'Test', source_url: 'https://example.com', checked_on: '2026-12-01' };
  assert.equal((await call('POST', '/places', { token: alice, body: newPlace })).status, 403);
  assert.equal((await call('POST', '/places', { body: newPlace })).status, 401);
  assert.equal((await call('PATCH', '/suggestions/1/status', { token: alice, body: { status: 'approved' } })).status, 403);
  assert.equal((await call('POST', '/places', { token: admin, body: newPlace })).status, 201);
  assert.equal((await call('POST', '/places', { token: admin, body: { ...newPlace, source_url: 'ftp://bad' } })).status, 400);
  const ok = await call('PATCH', '/suggestions/1/status', { token: admin, body: { status: 'approved' } });
  assert.equal(ok.data.suggestion.status, 'approved');
  assert.equal((await call('GET', '/suggestions?all=1', { token: admin })).data.count, 5);
});

test('AUTH: signup validation, duplicate email, wrong password', async () => {
  assert.equal((await call('POST', '/auth/signup', { body: { email: 'bad', password: '123' } })).status, 400);
  assert.equal((await call('POST', '/auth/signup', { body: { email: 'ALICE@test.com', password: 'password123' } })).status, 409);
  assert.equal((await call('POST', '/auth/login', { body: { email: 'alice@test.com', password: 'wrongpass1' } })).status, 401);
  assert.equal((await call('POST', '/auth/login', { body: { email: 'alice@test.com', password: 'password123' } })).status, 200);
  assert.equal((await call('GET', '/auth/me', { token: 'garbage' })).status, 401);
});

test('AI: labelled mock returns ordered plan with mode=mock', async () => {
  const r = await call('POST', '/ai/suggest-plan', { body: { interest: 'Heritage', time: 'half day' } });
  assert.equal(r.data.mode, 'mock');
  assert.ok(r.data.plan.length >= 3 && r.data.plan.length <= 4);
  assert.ok(r.data.plan.every(p => p.reason && p.name));
  assert.equal((await call('POST', '/ai/suggest-plan', { body: { interest: 'Nonsense' } })).status, 400);
});

test('SECURITY: SQL-injection style input is harmless; bad JSON gives clean error', async () => {
  const r = await call('GET', "/places?area=' OR 1=1 --");
  assert.equal(r.data.count, 0);
  const raw = await fetch(base + '/suggestions', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${alice}` }, body: '{bad' });
  assert.equal(raw.status, 400);
});
