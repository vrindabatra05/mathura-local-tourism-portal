import { createContext, useContext, useEffect, useState } from 'react';
import { Link, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Compass, Heart, Info, MapPin, Plus, LogIn, LogOut } from 'lucide-react';
import { api, getToken } from './api.js';
import { Discover, Details, MyList, Suggest, About, Auth } from './pages/pages.jsx';

const Ctx = createContext();
export const useApp = () => useContext(Ctx);

function Private({ children }) {
  const { user, ready } = useApp();
  const loc = useLocation();
  if (!ready) return <p className="wrap">Loading…</p>;
  return user ? children : <Navigate to="/login" state={{ from: loc.pathname }} replace />;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [savedIds, setSavedIds] = useState(new Set());
  const [toast, setToast] = useState(null);
  const nav = useNavigate();
  const loc = useLocation();

  const notify = (msg, action) => { setToast({ msg, action }); clearTimeout(window.__t); window.__t = setTimeout(() => setToast(null), 6000); };
  const loadSaved = () => api.saved().then((d) => setSavedIds(new Set(d.places.map((p) => p.id)))).catch(() => {});
  const flag = (id, on) => setSavedIds((s) => { const n = new Set(s); on ? n.add(id) : n.delete(id); return n; });

  useEffect(() => {
    if (!getToken()) { setReady(true); return; }
    api.me().then((d) => { setUser(d.user); return loadSaved(); })
      .catch(() => localStorage.removeItem('token')).finally(() => setReady(true));
  }, []);

  const login = (d) => { localStorage.setItem('token', d.token); setUser(d.user); loadSaved(); };
  const logout = () => { localStorage.removeItem('token'); setUser(null); setSavedIds(new Set()); nav('/'); };

  const toggle = async (p) => {
    if (!user) { nav('/login', { state: { from: loc.pathname } }); return; }
    const was = savedIds.has(p.id);
    try {
      await (was ? api.unsave(p.id) : api.save(p.id));
      flag(p.id, !was);
      notify(was ? 'Removed from your visit list' : 'Saved to your visit list', was ? { label: 'Undo', run: () => toggleBack(p) } : null);
    } catch (e) { notify(e.message, { label: 'Retry', run: () => toggle(p) }); }
  };
  const toggleBack = async (p) => { try { await api.save(p.id); flag(p.id, true); setToast(null); } catch (e) { notify(e.message); } };

  return (
    <Ctx.Provider value={{ user, ready, login, savedIds, toggle, notify, flag }}>
      <header><div className="nav">
        <Link to="/" className="logo"><i><MapPin size={22} /></i><span><b>Braj Local</b><small>MATHURA DISCOVERY GUIDE</small></span></Link>
        <nav>
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'on' : '')}><Compass size={18} />Discover</NavLink>
          <NavLink to="/my-list" className={({ isActive }) => (isActive ? 'on' : '')}><Heart size={18} />My Visit List <span className="badge">{savedIds.size}</span></NavLink>
          <NavLink to="/suggest" className={({ isActive }) => (isActive ? 'on' : '')}><Plus size={18} />Suggest a Place</NavLink>
          <NavLink to="/about" className={({ isActive }) => (isActive ? 'on' : '')}><Info size={18} />About</NavLink>
          {user ? <button onClick={logout} title={user.email}><LogOut size={18} />Logout</button>
                : <NavLink to="/login"><LogIn size={18} />Login</NavLink>}
        </nav>
      </div></header>
      <main>
        <Routes>
          <Route path="/" element={<Discover />} />
          <Route path="/place/:id" element={<Details />} />
          <Route path="/my-list" element={<Private><MyList /></Private>} />
          <Route path="/suggest" element={<Private><Suggest /></Private>} />
          <Route path="/about" element={<About />} />
          <Route path="/login" element={<Auth mode="login" />} />
          <Route path="/signup" element={<Auth mode="signup" />} />
          <Route path="*" element={<div className="wrap empty"><h2>Page not found</h2><Link className="btn" to="/">Back to Discover</Link></div>} />
        </Routes>
      </main>
      <footer><div className="wrap"><b>Super 300 · GLA University</b><span className="mut">Built to help you explore Mathura with confidence.</span></div></footer>
      {toast && <div className="toast" role="status">{toast.msg}{toast.action && <button onClick={() => { toast.action.run(); }}>{toast.action.label}</button>}</div>}
    </Ctx.Provider>
  );
}
