import { useState, useRef, useLayoutEffect } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import api, { money, errMsg } from '../api';
import { useApp } from '../context';
import { useLoad, Empty, Err, Reveal, Carousel, Skeletons } from '../components';
import { Cover } from '../Logo';
import { emojiFor } from '../food';
import { FoodPic, picFor } from '../pics';
import { Hero, Marquee, HowItWorks, useSitePhotos } from './Landing';

const CATS = [['', 'burger', 'All'], ['cafe', 'coffee', 'Cafés'], ['restaurant', 'pizza', 'Restaurants']];
const PROMOS = [
  ['burger', 'One cart, many vendors', 'Mix dishes from several places in one checkout.', '/', '#f1e9dc', '#0b0b0b'],
  ['donut', 'Pre-order for later', 'Pick a time and the kitchen starts right on schedule.', '/cart', '#c9b06b', '#0b0b0b'],
  ['fries', 'Ride the Bullet Train', 'Group up with friends: one rider, one stop, cheaper delivery.', '/bullet-train', '#1a1a19', '#f4f1ea'],
];

export function DishTile({ item, size = 110 }) {
  return <div className={`dish-tile ${item.image ? 'has-img' : ''}`} style={{ width: size, height: size }}>{item.image ? <img src={item.image} alt={item.name} loading="lazy" /> : <FoodPic kind={picFor(item.name)} size={size * 0.74} />}</div>;
}

function Banners() {
  const { data } = useLoad(async () => (await api.get('/banners')).data, []);
  if (!data?.length) return null;
  return (<Reveal className="banners">{data.map((b) => (
    <Link key={b._id} to={b.link || '/'} className="banner"><img src={b.image} alt="" loading="lazy" /><div><h3>{b.title}</h3>{b.subtitle && <p>{b.subtitle}</p>}</div></Link>))}</Reveal>);
}

export default function Home() {
  const { user, addToCart, notify } = useApp();
  const [sp] = useSearchParams(); const q = sp.get('q') || '';
  const [type, setType] = useState('');
  const vendors = useLoad(async () => (await api.get('/vendors', { params: { search: q, type } })).data, [q, type]);
  const dishes = useLoad(async () => {
    const vs = (await api.get('/vendors')).data.slice(0, 8);
    const menus = await Promise.all(vs.map((v) => api.get(`/vendors/${v._id}/menu`).then((r) => r.data)));
    return menus.flatMap((m) => m.items.filter((i) => i.available).map((i) => ({ ...i, vendorName: m.vendor.name, vendorId: m.vendor._id, open: m.vendor.isOpen, vendorType: m.vendor.type })));
  }, []);
  const sitePh = useSitePhotos(dishes.data); const photos = sitePh.hero;
  if (user?.role === 'admin') return <Navigate to="/admin" replace />;
  if (user?.role?.startsWith('vendor_')) return <Navigate to="/vendor" replace />;
  if (user?.role === 'delivery') return <Navigate to="/rider" replace />;
  const shownDishes = (dishes.data || []).filter((d) => !q || `${d.name} ${d.description}`.toLowerCase().includes(q.toLowerCase()));
  const add = async (e, d) => { try { await addToCart(d._id, 1, e.currentTarget, emojiFor(d.name)); } catch (x) { notify(errMsg(x), 'err'); } };

  return (
    <>
      {!q && <><Hero photos={photos} /><Marquee /></>}

      {!q && <Banners />}
      <div className="cat-row">{CATS.map(([k, e, l]) => (
        <button key={k} className={`cat ${type === k ? 'active' : ''}`} onClick={() => setType(k)}><span className={sitePh.cat[k]?.src ? 'has-img' : ''}>{sitePh.cat[k]?.src ? <img src={sitePh.cat[k].src} alt="" loading="lazy" /> : <FoodPic kind={e} size={40} />}</span>{l}</button>))}</div>

      {!q && <Reveal className="promos" stagger={0.12}>{PROMOS.map(([e, t, d, to, bg, fg], i) => (
        <Link key={t} to={to} className="promo" style={{ background: bg, color: fg }}><div><h3>{t}</h3><p>{d}</p><span className="promo-cta" style={{ background: fg, color: bg }}>{i === 2 ? 'Start a train' : i === 1 ? 'Schedule one' : 'Start ordering'} →</span></div><span className={`promo-e ${sitePh.promo[i]?.src ? 'ph' : ''}`}>{sitePh.promo[i]?.src ? <img src={sitePh.promo[i].src} alt="" loading="lazy" /> : <FoodPic kind={e} size={84} />}</span></Link>))}</Reveal>}

      {q && <h2 className="section-title">Results for “{q}”</h2>}
      {shownDishes.length > 0 && <Reveal><h2 className="section-title">{q ? 'Dishes' : 'Popular dishes'}</h2>
        <Carousel>{shownDishes.map((d) => (
          <div className="dish-card" key={d._id}>
            <Link to={`/vendors/${d.vendorId}`}><DishTile item={d} size={190} /></Link>
            {user?.role === 'customer' && <button className="plus" disabled={!d.open} onClick={(e) => add(e, d)} aria-label={`Add ${d.name}`}>+</button>}
            <b>{d.name}</b><small className="muted">{d.vendorName}</small><span>{money(d.price)}</span></div>))}</Carousel></Reveal>}

      <h2 id="vendors" className="section-title">{type === 'cafe' ? 'Cafés' : type === 'restaurant' ? 'Restaurants' : 'All stores'}</h2>
      <Err msg={vendors.error} />
      {!vendors.data && <Skeletons n={3} />}
      {vendors.data && !vendors.data.length && <Empty>No vendors found.</Empty>}
      <div className="grid stores">{(vendors.data || []).map((v, i) => (
        <Reveal key={v._id} delay={i * 0.07}><Link to={`/vendors/${v._id}`} className="store">
          <div className="store-img"><Cover vendor={v} height={150} /><div className="store-badges"><span>Pre-order</span><span>Group −40%</span></div></div>
          <div className="between"><h3>{v.name}</h3><span className="tag">{v.type}</span></div>
          <p className="muted">{v.description}</p>
          <div className="between"><small className="muted">{v.address} · Delivery Rs. 150</small>{!v.isOpen && <b className="error">Closed</b>}</div></Link></Reveal>))}</div>
      {!q && <HowItWorks photos={photos} />}
    </>
  );
}
