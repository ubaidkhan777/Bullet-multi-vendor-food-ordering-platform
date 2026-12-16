import { useState } from 'react';
import api, { money, fmt } from '../api';
import { useLoad, Status, Tabs, Empty } from '../components';
import { Reports } from './VendorDashboard';
import { Photos, Lightbox } from '../photos';
import { Stars } from '../reviews';

function Overview() {
  const { data } = useLoad(async () => (await api.get('/admin/stats')).data, []);
  if (!data) return <p>Loading…</p>;
  const K = [['Users', data.users], ['Approved vendors', data.vendors], ['Pending vendors', data.pendingVendors], ['Orders', data.orders], ['Revenue (paid)', money(data.revenue)]];
  return (<><div className="grid">{K.map(([l, v]) => <div className="card center" key={l}><h2>{v}</h2><span className="muted">{l}</span></div>)}</div>
    <div className="card"><h3>Orders by status</h3>{data.ordersByStatus.map((s) => <div className="between" key={s._id}><Status s={s._id} /><b>{s.count}</b></div>)}</div></>);
}
function Vendors() {
  const { data, act } = useLoad(async () => (await api.get('/admin/vendors')).data, []); const [rep, setRep] = useState(null); const [pic, setPic] = useState(null);
  const set = (id, status) => act(api.patch(`/admin/vendors/${id}/status`, { status }), `Vendor ${status}`);
  return (<>{(data || []).map((v) => <div className="card" key={v._id}><div className="between"><span><b>{v.name}</b> ({v.type}) · owner {v.ownerId?.name} {v.ownerId?.email}</span><Status s={v.status} /></div>
    <div className="row">{v.status !== 'approved' && <button className="sm" onClick={() => set(v._id, 'approved')}>Approve</button>}{v.status === 'pending' && <button className="sm danger" onClick={() => set(v._id, 'rejected')}>Reject</button>}
      {v.status === 'approved' && <button className="sm danger" onClick={() => set(v._id, 'suspended')}>Suspend</button>}<button className="sm" onClick={() => setPic(pic === v._id ? null : v._id)}>Pictures</button><button className="sm" onClick={() => setRep(rep === v._id ? null : v._id)}>Reports</button></div>
    {pic === v._id && <div className="row top"><div><small className="muted">Logo</small><Photos value={v.logo ? [v.logo] : []} onChange={(x) => act(api.patch(`/admin/vendors/${v._id}/images`, { logo: x[0] || '' }), 'Logo updated')} label="Logo" maxPx={512} /></div><div><small className="muted">Cover</small><Photos value={v.cover ? [v.cover] : []} onChange={(x) => act(api.patch(`/admin/vendors/${v._id}/images`, { cover: x[0] || '' }), 'Cover updated')} label="Cover" wide /></div></div>}
    {rep === v._id && <Reports vendorId={v._id} />}</div>)}</>);
}
function Banners() {
  const { data, act } = useLoad(async () => (await api.get('/admin/banners')).data, []); const blank = { title: '', subtitle: '', link: '', image: '' }; const [f, setF] = useState(blank);
  const stores = useLoad(async () => (await api.get('/admin/vendors', { params: { status: 'approved' } })).data, []);
  return (<div className="split"><div className="card form"><h3>New homepage banner</h3>
    <Photos value={f.image ? [f.image] : []} onChange={(x) => setF({ ...f, image: x[0] || '' })} label="Banner picture" wide size={110} maxPx={1600} />
    <input placeholder="Title (e.g. Weekend feast)" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
    <input placeholder="Subtitle (optional)" value={f.subtitle} onChange={(e) => setF({ ...f, subtitle: e.target.value })} />
    <select aria-label="Banner link" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })}><option value="">Opens the home page</option>{(stores.data || []).map((s) => <option key={s._id} value={`/vendors/${s._id}`}>Opens store: {s.name}</option>)}</select>
    <button onClick={() => act(api.post('/admin/banners', f).then(() => setF(blank)), 'Banner published')}>Publish banner</button></div>
    <div>{data && !data.length && <Empty>No banners yet.</Empty>}{(data || []).map((b) => <div className="card item-row" key={b._id}><img className="thumb wide" src={b.image} alt="" />
      <div className="grow"><b>{b.title}</b><br /><small className="muted">{b.subtitle}{b.link && ` · ${b.link}`}</small>
        <div className="row"><button className="sm" onClick={() => act(api.patch(`/admin/banners/${b._id}`, { active: !b.active }))}>{b.active ? 'Hide' : 'Show'}</button><button className="sm danger" onClick={() => act(api.delete(`/admin/banners/${b._id}`), 'Deleted')}>Delete</button></div></div></div>)}</div></div>);
}
function Reviews() {
  const { data, act } = useLoad(async () => (await api.get('/admin/reviews')).data, []); const [box, setBox] = useState(null);
  const del = (r, q = '') => act(api.delete(`/admin/reviews/${r.itemId}/${r.review.userId}${q}`), 'Done');
  return (<>{data && !data.length && <Empty>No reviews yet.</Empty>}{(data || []).map((r) => <div className="card" key={`${r.itemId}${r.review.userId}`}>
    <div className="between"><span><b>{r.itemName}</b> <small className="muted">· {r.vendorName} · by {r.review.userName}</small></span><Stars value={r.review.rating} /></div>
    {r.review.comment && <p>{r.review.comment}</p>}{r.review.photos?.length > 0 && <div className="rv-photos">{r.review.photos.map((p) => <button type="button" key={p} onClick={() => setBox(p)}><img src={p} alt="Review photo" loading="lazy" /></button>)}</div>}
    <div className="row">{r.review.photos?.length > 0 && <button className="sm" onClick={() => del(r, '?photosOnly=1')}>Remove photos</button>}<button className="sm danger" onClick={() => del(r)}>Delete review</button></div></div>)}<Lightbox src={box} onClose={() => setBox(null)} /></>);
}
const SITE_SLOTS = [
  ['hero-1', 'Hero photo 1', 'Landing hero, left arch (tall photo)', false], ['hero-2', 'Hero photo 2', 'Landing hero, small round photo', false],
  ['hero-3', 'Hero photo 3', 'Landing hero, top right (wide)', true], ['hero-4', 'Hero photo 4', 'Landing hero, right arch (tall)', false],
  ['hero-5', 'Hero photo 5', 'Landing hero, small round photo', false], ['hero-6', 'Hero photo 6', 'Landing hero, bottom (wide)', true],
  ['cat-all', '"All" button', 'Round thumbnail on the All category button', false], ['cat-cafes', '"Cafés" button', 'Round thumbnail on the Cafés button', false],
  ['cat-restaurants', '"Restaurants" button', 'Round thumbnail on the Restaurants button', false],
  ['promo-order', '"Start ordering" card', 'Right side of the first promo card (wide or square)', true], ['promo-schedule', '"Schedule one" card', 'Right side of the second promo card', true],
  ['promo-train', '"Start a train" card', 'Right side of the third promo card', true],
];
function SitePhotos() {
  const { data, act } = useLoad(async () => (await api.get('/site-photos')).data, []);
  return (<><p className="muted">Pictures for the public pages. A spot you leave empty uses a real dish photo uploaded by a vendor, or an illustration if there is none.</p>
    <div className="sp-grid">{SITE_SLOTS.map(([slot, title, hint, wide]) => (
      <div className="card" key={slot}><b>{title}</b><br /><small className="muted">{hint}</small>
        <Photos value={data?.[slot] ? [data[slot]] : []} onChange={(x) => act(api.put(`/admin/site-photos/${slot}`, { image: x[0] || '' }), 'Photo updated')} label="Upload" wide={wide} size={96} maxPx={1400} /></div>))}</div></>);
}
function Users() {
  const { data, act } = useLoad(async () => (await api.get('/admin/users')).data, []); const [f, setF] = useState({ name: '', email: '', password: '', phone: '', role: 'delivery' });
  return (<div className="split"><div className="card form"><h3>Create rider / admin</h3>
    {['name', 'email', 'phone', 'password'].map((k) => <input key={k} type={k === 'password' ? 'password' : 'text'} placeholder={k} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />)}
    <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="delivery">Delivery boy (rider)</option><option value="admin">Admin</option></select>
    <button onClick={() => act(api.post('/admin/users', f), 'User created')}>Create</button></div>
    <div>{(data || []).map((u) => <div className="card between" key={u._id}><span><b>{u.name}</b> · {u.email} · {u.role}</span>
      <button className="sm" onClick={() => act(api.patch(`/admin/users/${u._id}`, { isActive: !u.isActive }))}>{u.isActive ? 'Disable' : 'Enable'}</button></div>)}</div></div>);
}
function Payments() {
  const { data, act } = useLoad(async () => (await api.get('/payments')).data, []);
  if (data && !data.length) return <Empty>No payments yet — they are recorded when orders are delivered.</Empty>;
  return (data || []).map((p) => <div className="card between" key={p._id}><span>{p.customerId?.name} · {p.method} · {fmt(p.paidAt)}</span><span><Status s={p.status} /> <b>{money(p.amount)}</b> {p.status === 'Paid' && <button className="sm" onClick={() => act(api.patch(`/payments/${p._id}`, { status: 'Refunded' }), 'Refunded')}>Refund</button>}</span></div>);
}
export default function AdminDashboard() {
  const [tab, setTab] = useState('overview');
  return (<><h1>Admin Panel</h1><Tabs tabs={[['overview', 'Overview'], ['vendors', 'Vendors'], ['users', 'Users & Riders'], ['banners', 'Banners'], ['photos', 'Site photos'], ['reviews', 'Reviews'], ['payments', 'Payments']]} value={tab} onChange={setTab} />
    {tab === 'overview' && <Overview />}{tab === 'vendors' && <Vendors />}{tab === 'users' && <Users />}{tab === 'banners' && <Banners />}{tab === 'photos' && <SitePhotos />}{tab === 'reviews' && <Reviews />}{tab === 'payments' && <Payments />}</>);
}
