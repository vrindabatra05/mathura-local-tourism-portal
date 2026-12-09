import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowRight, Heart, Search, Send, SlidersHorizontal, ExternalLink } from 'lucide-react';
import { api } from '../api.js';
import { useApp } from '../App.jsx';

const SaveBtn = ({ p }) => {
  const { savedIds, toggle } = useApp();
  const on = savedIds.has(p.id);
  return <button className={'btn sm' + (on ? '' : ' ghost')} onClick={() => toggle(p)}><Heart size={16} fill={on ? '#fff' : 'none'} />{on ? 'Saved' : 'Save'}</button>;
};

function Planner() {
  const [interest, setInterest] = useState('Heritage');
  const [time, setTime] = useState('half day');
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  const run = () => { setErr(''); api.plan(interest, time).then(setRes).catch((e) => setErr(e.message)); };
  return (
    <section className="panel">
      <div className="row"><h2 style={{ margin: 0 }}>Plan my visit</h2><span className="mock">Mock AI — no live API used</span></div>
      <p style={{ color: '#e6d6c0' }}>Pick your time and interest and get a short route from the directory.</p>
      <div className="row" style={{ justifyContent: 'flex-start' }}>
        <select aria-label="Interest" value={interest} onChange={(e) => setInterest(e.target.value)}>{['Heritage', 'Spiritual', 'Food', 'Nature'].map((x) => <option key={x}>{x}</option>)}</select>
        <select aria-label="Time" value={time} onChange={(e) => setTime(e.target.value)}>{['2h', 'half day', 'full day'].map((x) => <option key={x}>{x}</option>)}</select>
        <button className="btn" onClick={run}>Suggest a plan</button>
      </div>
      {err && <p className="err" style={{ color: '#ffb4ab' }}>{err}</p>}
      {res && (res.plan.length ? <ol className="plan" style={{ padding: 0 }}>{res.plan.map((s) => <li key={s.place_id}><b>{s.order}. <Link to={'/place/' + s.place_id}>{s.name}</Link></b> · {s.area}<div style={{ color: '#e6d6c0' }}>{s.reason}</div></li>)}</ol> : <p>No places match that interest yet.</p>)}
    </section>
  );
}

export function Discover() {
  const [f, setF] = useState({ area: '', category: '', q: '' });
  const [opts, setOpts] = useState({ areas: [], categories: [] });
  const [st, setSt] = useState({ loading: true, places: [], error: '' });
  const { toggle, savedIds } = useApp();
  const load = useCallback(() => {
    setSt((s) => ({ ...s, loading: true, error: '' }));
    api.places(f).then((d) => setSt({ loading: false, places: d.places, error: '' })).catch((e) => setSt({ loading: false, places: [], error: e.message }));
  }, [f]);
  useEffect(() => { api.filters().then(setOpts).catch(() => {}); }, []);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const dirty = f.area || f.category || f.q;
  return (
    <>
      <section className="hero"><div className="wrap">
        <h1>Find your way into the<br /><em>heart of Mathura.</em></h1>
        <p>Practical, source-linked places for students and local explorers—from old-city ghats to quiet Braj heritage.</p>
        <div className="search"><Search size={20} /><input value={f.q} onChange={set('q')} placeholder="Search a place or experience…" aria-label="Search places" /></div>
      </div></section>
      <div className="wrap">
        <div className="filters">
          <b style={{ display: 'flex', gap: 8, alignItems: 'center', paddingBottom: 14 }}><SlidersHorizontal size={18} />Filter places</b>
          <div className="fg"><label htmlFor="area">Area</label><select id="area" value={f.area} onChange={set('area')}><option value="">All areas</option>{opts.areas.map((a) => <option key={a}>{a}</option>)}</select></div>
          <div className="fg"><label htmlFor="cat">Category</label><select id="cat" value={f.category} onChange={set('category')}><option value="">All categories</option>{opts.categories.map((a) => <option key={a}>{a}</option>)}</select></div>
          <button className="btn ghost" disabled={!dirty} onClick={() => setF({ area: '', category: '', q: '' })}>Clear filters</button>
        </div>
        <div className="row"><div><div className="eyebrow">Explore the directory</div><h2>Places worth knowing</h2></div>
          {!st.loading && !st.error && <span className="mut">Showing {st.places.length} place{st.places.length === 1 ? '' : 's'} {f.area ? 'in ' + f.area : 'across Mathura'}{f.category ? ' · ' + f.category : ''}</span>}</div>
        {st.error ? <div className="empty"><h3>Couldn’t load places</h3><p className="mut">{st.error}</p><button className="btn" onClick={load}>Retry</button></div>
          : st.loading ? <div className="grid">{[1, 2, 3].map((i) => <div className="skel" key={i} />)}</div>
          : st.places.length === 0 ? <div className="empty"><h3>No places match these filters</h3><p className="mut">Try a different area or category.</p><button className="btn" onClick={() => setF({ area: '', category: '', q: '' })}>Reset filters</button></div>
          : <div className="grid">{st.places.map((p) => (
              <article className="card" key={p.id}>
                <div className="row"><span className="tag">{p.category}</span><span className="mut">{p.area}</span></div>
                <h3>{p.name}</h3><p className="mut" style={{ margin: 0 }}>{p.description}</p>
                <div className="row"><SaveBtn p={p} /><Link className="btn sm ghost" to={'/place/' + p.id}>View details <ArrowRight size={16} /></Link></div>
              </article>))}</div>}
        <Planner />
      </div>
    </>
  );
}

export function Details() {
  const { id } = useParams();
  const [st, setSt] = useState({ loading: true });
  const load = () => api.place(id).then((d) => setSt({ place: d.place })).catch((e) => setSt({ error: e.message, notFound: e.status === 404 }));
  useEffect(() => { setSt({ loading: true }); load(); }, [id]);
  if (st.loading) return <div className="wrap"><div className="skel" style={{ margin: '40px 0' }} /></div>;
  if (st.error) return <div className="wrap empty"><h2>{st.notFound ? 'Place not found' : 'Couldn’t load this place'}</h2><p className="mut">{st.error}</p>{!st.notFound && <button className="btn" onClick={load}>Retry</button>} <Link className="btn ghost" to="/">Back to Discover</Link></div>;
  const p = st.place;
  return (
    <div className="wrap" style={{ padding: '40px 24px' }}>
      <Link to="/" className="mut">← Back to Discover</Link>
      <div className="card" style={{ marginTop: 16, padding: 32 }}>
        <div className="row"><span className="tag">{p.category}</span><span className="mut">{p.area}</span></div>
        <h1 style={{ fontSize: '2.4rem' }}>{p.name}</h1><p>{p.description}</p>
        <div className="tip"><b>How to access</b><p style={{ margin: '4px 0 0' }}>{p.access_note || 'No access note yet.'}</p></div>
        <p><b>Source: </b><a href={p.source_url} target="_blank" rel="noreferrer" style={{ color: 'var(--rust)', textDecoration: 'underline' }}>{p.source_url} <ExternalLink size={14} /></a><br /><span className="mut">Last checked on {p.checked_on}</span></p>
        <div><SaveBtn p={p} /></div>
      </div>
    </div>
  );
}

export function MyList() {
  const { flag, notify, toggle } = useApp();
  const [st, setSt] = useState({ loading: true, places: [], error: '' });
  const load = () => api.saved().then((d) => setSt({ loading: false, places: d.places, error: '' })).catch((e) => setSt({ loading: false, places: [], error: e.message }));
  useEffect(() => { load(); }, []);
  const remove = async (p) => {
    try { await api.unsave(p.id); flag(p.id, false); setSt((s) => ({ ...s, places: s.places.filter((x) => x.id !== p.id) }));
      notify('Removed from your visit list', { label: 'Undo', run: async () => { await api.save(p.id); flag(p.id, true); load(); } });
    } catch (e) { notify(e.message, { label: 'Retry', run: () => remove(p) }); }
  };
  return (
    <div className="wrap" style={{ padding: '40px 24px', maxWidth: 1000 }}>
      <div className="row"><h1 style={{ fontSize: '3rem' }}>My Visit List</h1><span className="tag" style={{ fontSize: '1rem', padding: '10px 20px' }}>{st.places.length} visit{st.places.length === 1 ? '' : 's'} planned</span></div>
      {st.error ? <div className="empty"><p>{st.error}</p><button className="btn" onClick={load}>Retry</button></div>
        : st.loading ? <div className="skel" />
        : st.places.length === 0 ? <div className="empty"><h2>Your visit list is ready for ideas</h2><p className="mut">Save places from Discover and they’ll stay here for easy planning.</p><Link className="btn" to="/">Explore places <ArrowRight size={18} /></Link></div>
        : <div className="grid">{st.places.map((p) => (
            <article className="card" key={p.id}><div className="row"><span className="tag">{p.category}</span><span className="mut">{p.area}</span></div><h3>{p.name}</h3><p className="mut" style={{ margin: 0 }}>{p.access_note}</p>
              <div className="row"><Link className="btn sm ghost" to={'/place/' + p.id}>Details</Link><button className="btn sm" onClick={() => remove(p)}>Remove</button></div></article>))}</div>}
    </div>
  );
}

export function Suggest() {
  const { notify } = useApp();
  const [v, setV] = useState({ name: '', note: '', area: '' });
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const [list, setList] = useState([]);
  const [areas, setAreas] = useState([]);
  const loadList = () => api.suggestions().then((d) => setList(d.suggestions)).catch(() => {});
  useEffect(() => { loadList(); api.filters().then((d) => setAreas(d.areas)).catch(() => {}); }, []);
  const check = () => {
    const e = {}; const name = v.name.trim(), note = v.note.trim();
    if (name.length < 3 || name.length > 80) e.name = 'Place name must be 3-80 characters.';
    if (note.length < 10 || note.length > 300) e.note = 'Note must be 10-300 characters.';
    return e;
  };
  const submit = async (ev) => {
    ev.preventDefault();
    const e = check(); setErrs(e); if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const note = v.note.trim() + (v.area ? ` [Area: ${v.area}]` : '');
      await api.suggest(v.name.trim(), note);
      setV({ name: '', note: '', area: '' }); notify('Thank you! Your suggestion is pending review.'); loadList();
    } catch (er) { setErrs({ ...er.fields, form: er.message }); } finally { setBusy(false); }
  };
  return (
    <div className="wrap">
      <div className="two">
        <div><div className="eyebrow">Help the guide grow</div><h1>Know a place we should include?</h1>
          <p className="mut">Share a local favourite, practical tip, or overlooked stop. Suggestions are reviewed before appearing in the directory.</p>
          <div className="tip"><b>Good suggestions are specific.</b> Tell us what makes the place useful or interesting and how a first-time visitor can find it.</div></div>
        <form className="form" onSubmit={submit} noValidate>
          <div className="f"><label htmlFor="n"><b>Place name *</b></label><input id="n" className="t" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="e.g. Potra Kund" />{errs.name && <div className="err">{errs.name}</div>}</div>
          <div className="f"><div className="row"><label htmlFor="o"><b>Note *</b></label><span className="mut">{v.note.length}/300</span></div><textarea id="o" value={v.note} maxLength={300} onChange={(e) => setV({ ...v, note: e.target.value })} placeholder="What should visitors know about this place?" />{errs.note && <div className="err">{errs.note}</div>}</div>
          <div className="f"><label htmlFor="a"><b>Area</b> <span className="mut">(optional)</span></label><select id="a" value={v.area} onChange={(e) => setV({ ...v, area: e.target.value })}><option value="">Not sure / another area</option>{areas.map((a) => <option key={a}>{a}</option>)}</select></div>
          {errs.form && <div className="err" role="alert">{errs.form}</div>}
          <button className="btn" style={{ width: '100%', marginTop: 8 }} disabled={busy}><Send size={18} />{busy ? 'Submitting…' : 'Submit suggestion'}</button>
        </form>
      </div>
      <h2>Your suggestions</h2>
      {list.length === 0 ? <p className="mut">You haven’t suggested anything yet.</p> : <div className="grid">{list.map((s) => <article className="card" key={s.id}><div className="row"><h3 style={{ margin: 0 }}>{s.name}</h3><span className={'st ' + s.status}>{s.status}</span></div><p className="mut" style={{ margin: 0 }}>{s.note}</p></article>)}</div>}
    </div>
  );
}

export function About() {
  const items = [['Places', 'Attractions are stored in a database table (places) with a source link and last-checked date, served through the backend API.'], ['Your account data', 'saved_places and suggestions are stored per user in the database. Each user can only see their own.'], ['AI planner', 'The itinerary feature is a clearly labelled mock. It uses database records and makes no live AI or external API calls.']];
  return (
    <div className="wrap"><section className="about"><div className="eyebrow">About this project</div><h1>A practical local guide, built to grow.</h1>
      <p style={{ color: '#e6d6c0', maxWidth: 700 }}>Braj Local is the Local Tourism Discovery Portal—designed for students new to Mathura and local visitors looking beyond the obvious.</p></section>
      <div className="three">{items.map(([t, d]) => <div className="card" key={t} style={{ borderTop: '1px solid var(--line)' }}><h3>{t}</h3><p className="mut" style={{ margin: 0 }}>{d}</p></div>)}</div></div>
  );
}

export function Auth({ mode }) {
  const { login } = useApp();
  const nav = useNavigate();
  const from = useLocation().state?.from || '/';
  const [v, setV] = useState({ email: '', password: '' });
  const [errs, setErrs] = useState({});
  const [busy, setBusy] = useState(false);
  const isLogin = mode === 'login';
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErrs({});
    try { const d = await (isLogin ? api.login : api.signup)(v.email, v.password); login(d); nav(from, { replace: true }); }
    catch (er) { setErrs({ ...er.fields, form: er.message }); } finally { setBusy(false); }
  };
  return (
    <div className="wrap" style={{ maxWidth: 480, padding: '48px 24px' }}>
      <form className="form" onSubmit={submit} noValidate>
        <h2>{isLogin ? 'Welcome back' : 'Create your account'}</h2>
        <div className="f"><label htmlFor="e"><b>Email</b></label><input id="e" type="email" className="t" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} />{errs.email && <div className="err">{errs.email}</div>}</div>
        <div className="f"><label htmlFor="p"><b>Password</b></label><input id="p" type="password" className="t" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} />{errs.password && <div className="err">{errs.password}</div>}</div>
        {errs.form && <div className="err" role="alert">{errs.form}</div>}
        <button className="btn" style={{ width: '100%', marginTop: 8 }} disabled={busy}>{busy ? 'Please wait…' : isLogin ? 'Log in' : 'Sign up'}</button>
        <p className="mut">{isLogin ? <>New here? <Link to="/signup" state={{ from }} style={{ color: 'var(--rust)' }}>Create an account</Link></> : <>Already registered? <Link to="/login" state={{ from }} style={{ color: 'var(--rust)' }}>Log in</Link></>}</p>
      </form>
    </div>
  );
}
