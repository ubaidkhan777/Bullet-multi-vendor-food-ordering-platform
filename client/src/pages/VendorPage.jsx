import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api, { money, errMsg } from '../api';
import { useApp } from '../context';
import { useLoad, Err, Reveal } from '../components';
import { Cover, VendorLogo } from '../Logo';
import { DishTile } from './Home';
import { emojiFor } from '../food';
import { Stars, ReviewList } from '../reviews';
import { MapView } from '../MapLazy';

export default function VendorPage() {
  const { id } = useParams(); const { user, cart, addToCart, notify, setDrawer } = useApp();
  const { data, error } = useLoad(async () => (await api.get(`/vendors/${id}/menu`)).data, [id]);
  const [openRv, setOpenRv] = useState(null); const [q, setQ] = useState(''); const [active, setActive] = useState(''); const refs = useRef({});

  useEffect(() => {
    if (!data) return undefined;
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setActive(e.target.dataset.cat)), { rootMargin: '-140px 0px -65% 0px' });
    Object.values(refs.current).forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, [data, q]);

  if (error) return <Err msg={error} />;
  if (!data) return <div className="skel" style={{ height: 320 }} />;
  const { vendor, categories, items } = data;
  const qty = (mid) => cart.items.find((i) => i.menuItemId === mid)?.quantity || 0;
  const match = (m) => !q || `${m.name} ${m.description}`.toLowerCase().includes(q.toLowerCase());
  const add = async (e, m) => { try { await addToCart(m._id, 1, e.currentTarget, emojiFor(m.name)); } catch (x) { notify(errMsg(x), 'err'); } };
  const cats = categories.filter((c) => items.some((m) => String(m.categoryId) === String(c._id) && match(m)));
  const cartTotal = cart.items.filter((i) => String(i.vendorId) === String(vendor._id)).reduce((s, i) => s + i.quantity, 0);

  return (
    <>
      <div className="store-hero"><Cover vendor={vendor} height={230} />
        <div className="store-info"><VendorLogo vendor={vendor} size={84} />
          <div><h1>{vendor.name} <span className="tag">{vendor.type}</span></h1>
            <p className="muted">{vendor.description} · {vendor.address}</p>
            <div className="meta"><span>Delivery Rs. 150</span><span>Pre-order</span><span>Group delivery −40%</span>{!vendor.isOpen && <span className="error">Closed now</span>}</div></div></div></div>

      {vendor.lat != null && vendor.lng != null && <div className="card find-us"><div className="between"><h3>Find us</h3><a className="link" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${vendor.lat}&mlon=${vendor.lng}#map=17/${vendor.lat}/${vendor.lng}`}>Open larger map</a></div><MapView height={210} markers={[{ id: 'store', kind: 'store', lat: vendor.lat, lng: vendor.lng, title: vendor.name }]} /></div>}

      <div className="menu-layout">
        <aside className="menu-nav"><div className="nav-search"><input placeholder={`Search ${vendor.name}`} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {cats.map((c) => <a key={c._id} className={active === c._id ? 'active' : ''} onClick={() => refs.current[c._id]?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>{c.name}</a>)}</aside>
        <div>
          {!cats.length && <p className="muted">No dishes match “{q}”.</p>}
          {cats.map((c) => (
            <section key={c._id} data-cat={c._id} ref={(el) => { refs.current[c._id] = el; }} className="menu-sec"><h2>{c.name}</h2>
              <div className="items">{items.filter((m) => String(m.categoryId) === String(c._id) && match(m)).map((m, i) => (
                <Reveal key={m._id} delay={i * 0.05} className={`item ${m.available ? '' : 'off'}`}>
                  <div className="item-text"><h3>{m.name}</h3><b>{money(m.price)}</b><p className="muted">{m.description}</p>
                    <small className="rate">{m.ratingCount ? <><Stars value={m.avgRating} /> <b>{m.avgRating}</b> ({m.ratingCount})</> : <span className="muted">No ratings yet</span>}</small>
                    {m.reviews?.length > 0 && <button type="button" className="link" onClick={() => setOpenRv(openRv === m._id ? null : m._id)}>{openRv === m._id ? 'Hide reviews' : `Reviews${m.reviews.some((r) => r.photos?.length) ? ' & photos' : ''}`}</button>}
                    {openRv === m._id && <ReviewList reviews={m.reviews} />}</div>
                  <div className="item-img"><DishTile item={m} size={120} />
                    {user?.role === 'customer' && <button className={`plus ${qty(m._id) ? 'has' : ''}`} disabled={!m.available || !vendor.isOpen} onClick={(e) => add(e, m)}>{qty(m._id) ? qty(m._id) : '+'}</button>}
                    {!m.available && <span className="soldout">Sold out</span>}</div></Reveal>))}</div></section>))}
          {!user && <p className="muted">Log in as a customer to order. <Link to="/login">Log in</Link></p>}
        </div>
      </div>
      {user?.role === 'customer' && cartTotal > 0 && <button className="float-cart" onClick={() => setDrawer(true)}>View cart · {cartTotal} item{cartTotal > 1 ? 's' : ''}</button>}
    </>
  );
}
