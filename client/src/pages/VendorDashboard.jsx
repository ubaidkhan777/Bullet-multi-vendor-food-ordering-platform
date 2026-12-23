import { useEffect, useState } from 'react';
import api, { money, fmt } from '../api';
import { useApp } from '../context';
import { useLoad, Status, Empty, Tabs, Err } from '../components';
import { Photos } from '../photos';
import { LocationPicker } from '../MapLazy';
import { VendorLogo, Cover } from '../Logo';

const NEXT = { Scheduled: 'Received', Received: 'Preparing', Preparing: 'Ready', Ready: 'Served' };

function OrderCards({ orders, act, pre }) {
  const [prep, setPrep] = useState({});
  if (!orders) return <p>Loading…</p>;
  if (!orders.length) return <Empty>{pre ? 'No upcoming pre-orders.' : 'No orders.'}</Empty>;
  return orders.map((o) => { const g = o.vendorGroups[0]; const next = NEXT[g.status]; const locked = ['Out for Delivery', 'Delivered', 'Collected', 'Cancelled'].includes(o.status); const pickup = o.fulfilment === 'pickup';
    return (
      <div className="card" key={o._id}>
        <div className="between"><h3>{o.type === 'preorder' ? `Pre-order${pickup ? ' (pickup)' : ''} — clears ${fmt(o.clearingTime)}` : o.type === 'bullet_train' ? 'Bullet Train' : 'Instant order'} <small className="muted">#{o._id.slice(-5)}</small></h3><Status s={o.status === 'Cancelled' ? 'Cancelled' : o.status === 'Collected' ? 'Collected' : g.status} /></div>
        <small className="muted">{o.customerId?.name} · {fmt(o.createdAt)}</small>
        {o.startAt && !locked && <p className="muted">{new Date(o.startAt) - Date.now() < 60000 ? 'Start cooking now.' : `Start around ${fmt(o.startAt)} so all kitchens finish together.`}</p>}
        {g.items.map((i, k) => <div key={k} className="between line"><span>{i.quantity} × {i.name}</span><span>{money(i.lineTotal)}</span></div>)}
        <div className="between"><b>Your subtotal {money(g.subtotal)}</b>
          {next === 'Preparing' && !locked && <label>Ready in <input type="number" min="1" max="180" placeholder={g.prepMinutes || 15} value={prep[o._id] || ''} onChange={(e) => setPrep({ ...prep, [o._id]: e.target.value })} /> min</label>}
          {next && !locked && <button onClick={() => act(api.patch(`/orders/vendor/${o._id}/status`, { status: next, prepMinutes: prep[o._id] }), `Marked ${next}`)}>{g.status === 'Scheduled' ? 'Start early → Received' : `Mark ${next}`}</button>}
          {!next && pickup && o.status === 'Served' && <button onClick={() => act(api.patch(`/orders/vendor/${o._id}/collect`), 'Marked collected')}>Mark collected</button>}
          {!next && !(pickup && o.status === 'Served') && <small className="muted">{o.status === 'Collected' ? 'Collected by the customer' : o.status === 'Delivered' ? 'Delivered' : pickup ? 'Waiting for the customer' : 'Served — rider handles delivery'}</small>}</div>
      </div>); });
}

function Orders({ pre }) {
  const [status, setStatus] = useState('');
  const { data, error, act } = useLoad(async () => (await api.get(pre ? '/orders/vendor/preorders' : '/orders/vendor')).data, [pre], 10000);
  const list = !pre && status ? data?.filter((o) => o.vendorGroups[0].status === status) : data;
  return (<>{!pre && <div className="row"><select value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{['Scheduled', 'Received', 'Preparing', 'Ready', 'Served'].map((s) => <option key={s}>{s}</option>)}</select></div>}
    <Err msg={error} /><OrderCards orders={list} act={act} pre={pre} /></>);
}

function Menu() {
  const cats = useLoad(async () => (await api.get('/menu/categories')).data, []);
  const items = useLoad(async () => (await api.get('/menu/items')).data, []);
  const [cname, setCname] = useState(''); const blank = { name: '', description: '', price: '', categoryId: '', image: '', prepMinutes: 15 }; const [it, setIt] = useState(blank); const [edit, setEdit] = useState(null);
  const refresh = () => { cats.reload(); items.reload(); };
  const run = async (p, ok) => { await items.act(p, ok); refresh(); };
  const save = async () => { await run(edit ? api.patch(`/menu/items/${edit}`, it) : api.post('/menu/items', it), 'Saved'); setIt(blank); setEdit(null); };
  return (<div className="split">
    <div><div className="card form"><h3>Categories</h3>
      <div className="row"><input placeholder="New category" value={cname} onChange={(e) => setCname(e.target.value)} /><button onClick={() => cats.act(api.post('/menu/categories', { name: cname }).then(() => setCname('')), 'Category added')}>Add</button></div>
      {(cats.data || []).map((c) => <div className="between line" key={c._id}><span>{c.name}</span><button className="link" onClick={() => cats.act(api.delete(`/menu/categories/${c._id}`), 'Deleted')}>delete</button></div>)}</div>
      <div className="card form"><h3>{edit ? 'Edit item' : 'Add item'}</h3>
        <input placeholder="Name" value={it.name} onChange={(e) => setIt({ ...it, name: e.target.value })} />
        <input placeholder="Description" value={it.description} onChange={(e) => setIt({ ...it, description: e.target.value })} />
        <input type="number" placeholder="Price" value={it.price} onChange={(e) => setIt({ ...it, price: e.target.value })} />
        <label>Prep time (minutes) <input type="number" min="1" max="180" value={it.prepMinutes} onChange={(e) => setIt({ ...it, prepMinutes: e.target.value })} /></label>
        <Photos value={it.image ? [it.image] : []} onChange={(a) => setIt({ ...it, image: a[0] || '' })} label="Dish photo" maxPx={1200} size={104} />
        <select value={it.categoryId} onChange={(e) => setIt({ ...it, categoryId: e.target.value })}><option value="">Category…</option>{(cats.data || []).map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}</select>
        <div className="row"><button onClick={save}>{edit ? 'Update' : 'Add item'}</button>{edit && <button className="link" onClick={() => { setEdit(null); setIt(blank); }}>cancel</button>}</div></div></div>
    <div><h3>Menu items</h3>{(items.data || []).map((m) => (
      <div className="card item-row" key={m._id}>{m.image && <img className="thumb" src={m.image} alt={m.name} loading="lazy" />}<div className="grow"><div className="between"><b>{m.name}</b><span>{money(m.price)}</span></div>
        <small className="muted">{(cats.data || []).find((c) => c._id === m.categoryId)?.name} · {m.ratingCount ? `★ ${m.avgRating} (${m.ratingCount})` : 'no ratings'}</small>
        <div className="row"><button className="sm" onClick={() => run(api.patch(`/menu/items/${m._id}`, { available: !m.available }))}>{m.available ? 'Mark unavailable' : 'Mark available'}</button>
          <button className="sm" onClick={() => { setEdit(m._id); setIt({ name: m.name, description: m.description || '', price: m.price, categoryId: m.categoryId, image: m.image || '', prepMinutes: m.prepMinutes || 15 }); }}>Edit</button>
          <button className="sm danger" onClick={() => run(api.delete(`/menu/items/${m._id}`), 'Deleted')}>Delete</button></div></div></div>))}</div></div>);
}

function Branding() {
  const me = useLoad(async () => (await api.get('/vendors/me')).data, []); const [logo, setLogo] = useState(''); const [cover, setCover] = useState(''); const [loc, setLoc] = useState(null);
  const pin = (v) => (v?.lat != null && v?.lng != null ? { lat: v.lat, lng: v.lng } : null);
  useEffect(() => { if (me.data) { setLogo(me.data.logo || ''); setCover(me.data.cover || ''); setLoc(pin(me.data)); } }, [me.data]);
  if (!me.data) return <p>Loading…</p>;
  const dirty = logo !== (me.data.logo || '') || cover !== (me.data.cover || '') || JSON.stringify(loc) !== JSON.stringify(pin(me.data));
  return (<div className="split"><div className="card form"><h3>Logo</h3><p className="muted">Shown on your store card and menu page. A square picture works best.</p>
    <Photos value={logo ? [logo] : []} onChange={(a) => setLogo(a[0] || '')} label="Upload logo" maxPx={512} size={110} />
    <h3>Cover picture</h3><p className="muted">The wide banner at the top of your store. Show your place or your best dishes.</p>
    <Photos value={cover ? [cover] : []} onChange={(a) => setCover(a[0] || '')} label="Upload cover" wide size={100} />
    <h3>Store location</h3><p className="muted">Customers see this on your store page, and riders use it to find you for pickup.</p>
    <LocationPicker value={loc} onChange={setLoc} height={220} />
    <button disabled={!dirty} onClick={() => me.act(api.patch('/vendors/me', { logo, cover, lat: loc ? loc.lat : null, lng: loc ? loc.lng : null }), 'Store profile saved')}>Save changes</button></div>
    <div><h3>Preview</h3><div className="card store-prev"><Cover vendor={{ ...me.data, cover }} height={120} /><div className="row"><VendorLogo vendor={{ ...me.data, logo }} size={56} /><b>{me.data.name}</b></div></div></div></div>);
}

function Staff() {
  const { data, act } = useLoad(async () => (await api.get('/vendors/me/staff')).data, []);
  const [f, setF] = useState({ name: '', email: '', password: '' });
  return (<div className="split"><div className="card form"><h3>Add staff member</h3>
    {['name', 'email', 'password'].map((k) => <input key={k} type={k === 'password' ? 'password' : 'text'} placeholder={k} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />)}
    <button onClick={() => act(api.post('/vendors/me/staff', f).then(() => setF({ name: '', email: '', password: '' })), 'Staff added')}>Add</button></div>
    <div>{(data || []).map((s) => <div className="card between" key={s._id}><span><b>{s.name}</b> · {s.email} · {s.role}{!s.isActive && ' (disabled)'}</span>
      {s.role !== 'owner' && <span><button className="sm" onClick={() => act(api.patch(`/vendors/me/staff/${s._id}`, { isActive: !s.isActive }))}>{s.isActive ? 'Disable' : 'Enable'}</button> <button className="sm danger" onClick={() => act(api.delete(`/vendors/me/staff/${s._id}`), 'Removed')}>Remove</button></span>}</div>)}</div></div>);
}

const Bar = ({ label, value, max, suffix }) => <div className="bar"><span>{label}</span><i style={{ width: `${max ? (value / max) * 100 : 0}%` }} /><b>{suffix}</b></div>;
export function Reports({ vendorId }) {
  const { data, error } = useLoad(async () => (await api.get('/reports/vendor', { params: { vendorId } })).data, [vendorId]);
  if (error) return <Err msg={error} />; if (!data) return <p>Loading…</p>;
  const maxS = Math.max(0, ...data.trend.map((t) => t.sales)); const maxQ = Math.max(0, ...data.frequentItems.map((t) => t.quantity));
  return (<div className="split">
    <div className="card"><h3>Monthly sales & trend</h3>{!data.trend.length && <Empty />}{data.trend.map((t) => <Bar key={t.month} label={t.month} value={t.sales} max={maxS} suffix={`${money(t.sales)} · ${t.orders} orders${t.change != null ? ` (${t.change > 0 ? '+' : ''}${t.change}%)` : ''}`} />)}</div>
    <div className="card"><h3>Frequently ordered items</h3>{!data.frequentItems.length && <Empty />}{data.frequentItems.map((t) => <Bar key={t.name} label={t.name} value={t.quantity} max={maxQ} suffix={`${t.quantity} sold · ${money(t.revenue)}`} />)}</div>
    <div className="card"><h3>Orders by status</h3>{!data.ordersByStatus.length && <Empty />}{data.ordersByStatus.map((s) => <div className="between" key={s.status}><Status s={s.status} /><b>{s.count}</b></div>)}</div>
    <div className="card"><h3>Bullet Train statistics</h3><p>Group orders: <b>{data.bulletTrain.groupOrders}</b></p><p>Revenue from groups: <b>{money(data.bulletTrain.revenue)}</b></p><p>Avg. group size: <b>{data.bulletTrain.avgParticipants}</b></p></div></div>);
}

function Delivery() {
  const pend = useLoad(async () => (await api.get('/delivery/pending')).data, [], 10000);
  const riders = useLoad(async () => (await api.get('/delivery/riders')).data, []);
  return (<><h3>Served orders waiting for a rider</h3>{pend.data && !pend.data.length && <Empty>None — riders are auto-assigned shortly before the food is ready.</Empty>}
    {(pend.data || []).map((o) => <div className="card between" key={o._id}><span>#{o._id.slice(-5)} · {o.vendorGroups.map((g) => g.vendorName).join(', ')} · {o.deliveryAddress}</span>
      <span><button className="sm" onClick={() => pend.act(api.post(`/delivery/${o._id}/assign`, {}), 'Rider assigned')}>Auto-assign</button> {(riders.data || []).map((r) => <button key={r._id} className="sm" onClick={() => pend.act(api.post(`/delivery/${o._id}/assign`, { riderId: r._id }), 'Rider assigned')}>{r.name} ({r.activeDeliveries})</button>)}</span></div>)}</>);
}

export default function VendorDashboard() {
  const { user } = useApp(); const [tab, setTab] = useState('orders');
  const tabs = [['orders', 'Orders'], ['pre', 'Pre-orders'], ['delivery', 'Riders'], ['menu', 'Menu'], ['reports', 'Reports'], ...(user.role === 'vendor_owner' ? [['brand', 'Store profile'], ['staff', 'Staff']] : [])];
  const me = useLoad(async () => (await api.get('/vendors/me')).data, []);
  return (<><h1>{user.vendorName} <Status s={me.data?.status || '…'} /></h1>
    {me.data && me.data.status !== 'approved' && <p className="error">Your vendor is {me.data.status}. You can manage things once the admin approves it.</p>}
    {user.role === 'vendor_owner' && me.data?.status === 'approved' && <label className="check"><input type="checkbox" checked={me.data.isOpen} onChange={(e) => me.act(api.patch('/vendors/me', { isOpen: e.target.checked }))} /> Open for orders</label>}
    <Tabs tabs={tabs} value={tab} onChange={setTab} />
    {tab === 'brand' && user.role === 'vendor_owner' && <Branding />}
    {me.data?.status === 'approved' && tab !== 'brand' && <>{tab === 'orders' && <Orders />}{tab === 'pre' && <Orders pre />}{tab === 'delivery' && <Delivery />}{tab === 'menu' && <Menu />}{tab === 'reports' && <Reports />}{tab === 'staff' && <Staff />}</>}</>);
}
