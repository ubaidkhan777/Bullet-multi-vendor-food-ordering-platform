import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import api from './api';

const Ctx = createContext(null);

export function fly(fromEl) {
  const to = document.getElementById('cart-btn');
  if (!fromEl || !to) return;
  const a = fromEl.getBoundingClientRect(), b = to.getBoundingClientRect();
  const d = document.createElement('div'); d.className = 'fly fly-dot';
  d.style.left = `${a.left + a.width / 2 - 16}px`; d.style.top = `${a.top + a.height / 2 - 16}px`; document.body.appendChild(d);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  d.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * 0.5}px,${dy - 90}px) scale(1.35)`, opacity: 1, offset: 0.5 }, { transform: `translate(${dx}px,${dy}px) scale(.2)`, opacity: 0.3 }],
    { duration: 750, easing: 'cubic-bezier(.5,0,.3,1)' }).onfinish = () => { d.remove(); to.classList.add('bump'); setTimeout(() => to.classList.remove('bump'), 450); };
}
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }) {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));
  const [cart, setCart] = useState({ items: [] });
  const [toast, setToast] = useState(null);
  const [drawer, setDrawer] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || (window.matchMedia?.('(prefers-color-scheme: light)').matches ? 'light' : 'dark'));
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('theme', theme); }, [theme]);
  const updateUser = (patch) => setUser((u) => { const n = { ...u, ...patch }; localStorage.setItem('user', JSON.stringify(n)); return n; });
  const toggleTheme = () => { const r = document.documentElement; r.classList.add('theme-anim'); setTimeout(() => r.classList.remove('theme-anim'), 600); setTheme((t) => (t === 'dark' ? 'light' : 'dark')); };

  const notify = useCallback((msg, kind = 'ok') => { setToast({ msg, kind }); setTimeout(() => setToast(null), 3000); }, []);
  const loadCart = useCallback(async () => { try { setCart((await api.get('/cart')).data); } catch { /* ignore */ } }, []);
  useEffect(() => { if (user?.role === 'customer') loadCart(); else setCart({ items: [] }); }, [user, loadCart]);

  const setSession = ({ token, user: u }) => { localStorage.setItem('token', token); localStorage.setItem('user', JSON.stringify(u)); setUser(u); };
  const login = async (email, password) => { const { data } = await api.post('/auth/login', { email, password }); setSession(data); return data.user; };
  const register = async (body) => { const { data } = await api.post('/auth/register', body); setSession(data); return data.user; };
  const logout = () => { localStorage.removeItem('token'); localStorage.removeItem('user'); setUser(null); setDrawer(false); };

  const addToCart = async (menuItemId, quantity = 1, el, emoji) => { setCart((await api.post('/cart/items', { menuItemId, quantity })).data); fly(el, emoji); };
  const setQty = async (id, quantity) => setCart((await api.patch(`/cart/items/${id}`, { quantity })).data);
  const removeItem = async (id) => setCart((await api.delete(`/cart/items/${id}`)).data);
  const cartCount = cart.items.reduce((s, i) => s + i.quantity, 0);

  return <Ctx.Provider value={{ drawer, setDrawer, theme, toggleTheme, updateUser, user, login, register, logout, cart, loadCart, addToCart, setQty, removeItem, cartCount, notify, toast }}>{children}</Ctx.Provider>;
}
