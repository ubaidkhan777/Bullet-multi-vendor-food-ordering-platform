import { useEffect, useLayoutEffect, useState, useCallback, useRef } from 'react';
import { gsap, reduced } from './motion';
import { Navigate, useNavigate } from 'react-router-dom';
import { useApp } from './context';
import { errMsg, money } from './api';

export const Status = ({ s }) => <span className={`badge b-${String(s).replace(/\s/g, '').toLowerCase()}`}>{s}</span>;

export function Guard({ roles, children }) {
  const { user } = useApp();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

// load data with refresh + optional polling
export function useLoad(fn, deps = [], poll = 0) {
  const [data, setData] = useState(null); const [error, setError] = useState('');
  const { notify } = useApp();
  const load = useCallback(async () => { try { setData(await fn()); setError(''); } catch (e) { setError(errMsg(e)); } }, deps); // eslint-disable-line
  useEffect(() => { load(); if (poll) { const t = setInterval(load, poll); return () => clearInterval(t); } }, [load, poll]);
  const act = async (p, ok) => { try { await p; if (ok) notify(ok); await load(); } catch (e) { notify(errMsg(e), 'err'); } };
  return { data, error, reload: load, act };
}

export const Tabs = ({ tabs, value, onChange }) => (
  <div className="tabs">{tabs.map(([k, l]) => <button key={k} className={value === k ? 'active' : ''} onClick={() => onChange(k)}>{l}</button>)}</div>
);
export const Empty = ({ children = 'Nothing here yet.' }) => <p className="muted center">{children}</p>;
export const Err = ({ msg }) => (msg ? <p className="error">{msg}</p> : null);

// GSAP ScrollTrigger reveal (children stagger in when `stagger` is set)
export function Reveal({ children, className = '', delay = 0, stagger = 0, as: Tag = 'div' }) {
  const ref = useRef();
  useLayoutEffect(() => {
    if (reduced()) return;
    const ctx = gsap.context(() => {
      const t = stagger ? ref.current.children : ref.current;
      gsap.fromTo(t, { autoAlpha: 0, y: 34 },
        { autoAlpha: 1, y: 0, duration: 0.9, delay, stagger, ease: 'power2.out', clearProps: 'transform', scrollTrigger: { trigger: ref.current, start: 'top 90%', once: true } });
    }, ref);
    return () => ctx.revert();
  }, []);
  return <Tag ref={ref} className={className}>{children}</Tag>;
}

export function Carousel({ children }) {
  const ref = useRef();
  const go = (d) => ref.current.scrollBy({ left: d * ref.current.clientWidth * 0.8, behavior: 'smooth' });
  return (<div className="carousel"><button className="arrow l" aria-label="Previous" onClick={() => go(-1)}>‹</button>
    <div className="car-track" ref={ref}>{children}</div><button className="arrow r" aria-label="Next" onClick={() => go(1)}>›</button></div>);
}

export const Skeletons = ({ n = 4, h = 220 }) => <div className="grid">{Array.from({ length: n }).map((_, i) => <div key={i} className="skel" style={{ height: h }} />)}</div>;

// Uber-Eats-style cart side panel
export function CartDrawer() {
  const { cart, drawer, setDrawer, setQty, removeItem } = useApp(); const nav = useNavigate();
  const groups = cart.items.reduce((a, i) => ({ ...a, [i.vendorName]: [...(a[i.vendorName] || []), i] }), {});
  const subtotal = cart.items.reduce((s, i) => s + i.price * i.quantity, 0);
  const body = useRef();
  useEffect(() => { if (drawer && !reduced()) gsap.fromTo(body.current?.children || [], { x: 44, autoAlpha: 0 }, { x: 0, autoAlpha: 1, stagger: 0.07, duration: 0.55, ease: 'power3.out', delay: 0.12 }); }, [drawer]);
  return (<>
    <div className={`backdrop ${drawer ? 'open' : ''}`} onClick={() => setDrawer(false)} />
    <aside className={`drawer ${drawer ? 'open' : ''}`} aria-hidden={!drawer}>
      <div className="between drawer-head"><h2>Your cart</h2><button className="ghost" onClick={() => setDrawer(false)}>✕</button></div>
      <div className="drawer-body" ref={body} data-lenis-prevent>
        {!cart.items.length && <p className="muted center">Your cart is empty.<br />Add dishes from any vendor.</p>}
        {Object.entries(groups).map(([v, items]) => (
          <div key={v} className="dgroup"><b>{v}</b>
            {items.map((i) => (
              <div className="ditem" key={i.menuItemId}>
                <div className="stepper"><button onClick={() => setQty(i.menuItemId, i.quantity - 1)}>−</button><span>{i.quantity}</span><button onClick={() => setQty(i.menuItemId, i.quantity + 1)}>+</button></div>
                <span className="dname">{i.name}</span><span>{money(i.price * i.quantity)}</span>
                <button className="link" onClick={() => removeItem(i.menuItemId)}>✕</button></div>))}</div>))}
      </div>
      {cart.items.length > 0 && <div className="drawer-foot"><div className="between"><span>Subtotal</span><b>{money(subtotal)}</b></div>
        <button className="wide-btn" onClick={() => { setDrawer(false); nav('/cart'); }}>Go to checkout</button></div>}
    </aside></>);
}
