import { useState, useRef, useLayoutEffect } from 'react';
import { Routes, Route, Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useApp } from './context';
import { Guard, CartDrawer } from './components';
import { Brand } from './Logo';
import Intro from './Intro';
import Cursor from './Cursor';
import { gsap, lenis, reduced } from './motion';
import Home from './pages/Home';
import VendorPage from './pages/VendorPage';
import { Login, Register, VendorRegister } from './pages/Auth';
import CartPage from './pages/CartPage';
import { MyOrders, OrderDetail } from './pages/Orders';
import BulletTrain from './pages/BulletTrain';
import VendorDashboard from './pages/VendorDashboard';
import RiderDashboard from './pages/RiderDashboard';
import AdminDashboard from './pages/AdminDashboard';

function Nav() {
  const { user, logout, cartCount, setDrawer, theme, toggleTheme } = useApp(); const nav = useNavigate();
  const [q, setQ] = useState('');
  const shop = !user || user.role === 'customer';
  return (
    <header className="nav">
      <Link to="/" className="brand"><Brand id="nav-lg" /></Link>
      {shop && <form className="nav-search" onSubmit={(e) => { e.preventDefault(); nav(`/?q=${encodeURIComponent(q)}`); }}>
        <span className="si"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg></span><input placeholder="Search dishes, cafés, restaurants" value={q} onChange={(e) => setQ(e.target.value)} /></form>}
      <nav>
        {user?.role === 'customer' && <>
          {user.address && <span className="addr" title={user.address}>{user.address}</span>}
          <NavLink to="/bullet-train">Bullet Train</NavLink><NavLink to="/orders">Orders</NavLink></>}
        {user?.role?.startsWith('vendor_') && <NavLink to="/vendor">Vendor Dashboard</NavLink>}
        {user?.role === 'delivery' && <NavLink to="/rider">My Deliveries</NavLink>}
        {user?.role === 'admin' && <NavLink to="/admin">Admin Panel</NavLink>}
        <button className="icon-btn theme-btn" onClick={toggleTheme} title="Toggle dark mode" aria-label="Toggle dark mode">
          {theme === 'dark'
            ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4.5" /><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" /></svg>
            : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 13.2A9 9 0 1 1 10.8 3a7 7 0 0 0 10.2 10.2Z" /></svg>}
        </button>
        {user?.role === 'customer' && <button id="cart-btn" className="cart-btn" data-magnet onClick={() => setDrawer(true)}>Cart{cartCount > 0 && <b className="pill">{cartCount}</b>}</button>}
        {!user ? <><NavLink to="/login">Log in</NavLink><Link to="/register" className="cta" data-magnet>Sign up</Link></>
          : <><span className="chip">{user.name}</span><button className="ghost" onClick={() => { logout(); nav('/'); }}>Logout</button></>}
      </nav>
    </header>
  );
}

export default function App() {
  const { toast, user } = useApp(); const loc = useLocation();
  const first = useRef(true);
  // route change: orange bullet-streak wipe, then the new page rises in; always restart at the top
  useLayoutEffect(() => {
    lenis?.scrollTo(0, { immediate: true });
    if (first.current) { first.current = false; return; }
    if (reduced()) return;
    gsap.set('main.page', { autoAlpha: 0 });
    gsap.timeline().set('.wipe', { xPercent: -115, autoAlpha: 1 }).to('.wipe', { xPercent: 115, duration: 0.8, ease: 'power4.inOut' })
      .fromTo('main.page', { autoAlpha: 0, y: 34 }, { autoAlpha: 1, y: 0, duration: 0.75, ease: 'power3.out', clearProps: 'transform' }, 0.28).set('.wipe', { autoAlpha: 0 });
  }, [loc.pathname]);
  const home = !user || user.role === 'customer' ? <Home /> : <Guard><Home /></Guard>;
  return (
    <>
      <Intro /><Cursor /><div className="wipe" aria-hidden="true" /><div className="bg-blobs" aria-hidden="true"><i /><i /><i /></div>
      <Nav />
      <main className="container page" key={loc.pathname}>
        <Routes location={loc}>
          <Route path="/" element={home} />
          <Route path="/vendors/:id" element={<VendorPage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/vendor-register" element={<VendorRegister />} />
          <Route path="/cart" element={<Guard roles={['customer']}><CartPage /></Guard>} />
          <Route path="/orders" element={<Guard roles={['customer']}><MyOrders /></Guard>} />
          <Route path="/orders/:id" element={<Guard><OrderDetail /></Guard>} />
          <Route path="/bullet-train" element={<Guard roles={['customer']}><BulletTrain /></Guard>} />
          <Route path="/vendor" element={<Guard roles={['vendor_owner', 'vendor_staff']}><VendorDashboard /></Guard>} />
          <Route path="/rider" element={<Guard roles={['delivery']}><RiderDashboard /></Guard>} />
          <Route path="/admin" element={<Guard roles={['admin']}><AdminDashboard /></Guard>} />
          <Route path="*" element={<p className="center">Page not found.</p>} />
        </Routes>
      </main>
      {user?.role === 'customer' && <CartDrawer />}
      <footer className="footer"><Brand id="ft-lg" size={30} /><span>One cart · Many vendors · One delivery</span><Link to="/vendor-register" className="muted">Sell on Bullet</Link></footer>
      {toast && <div className={`toast ${toast.kind}`}>{toast.msg}</div>}
    </>
  );
}
