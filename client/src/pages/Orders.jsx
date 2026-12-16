import { Link, useParams } from 'react-router-dom';
import api, { money, fmt } from '../api';
import { useApp } from '../context';
import { useLoad, Status, Empty, Err } from '../components';
import { ReviewForm } from '../reviews';
import { TrackMap, RouteSummary } from '../track';

const TYPE = { instant: 'Instant', preorder: 'Pre-order', bullet_train: 'Bullet Train' };
export function MyOrders() {
  const { data, error } = useLoad(async () => (await api.get('/orders/my')).data, [], 15000);
  const pays = useLoad(async () => (await api.get('/payments/my')).data, []);
  return (
    <><h1>My orders</h1><Err msg={error} />
      {data && !data.length && <Empty>No orders yet.</Empty>}
      {(data || []).map((o) => (
        <Link key={o._id} to={`/orders/${o._id}`} className="card between">
          <span><b>{TYPE[o.type]}{o.fulfilment === 'pickup' && ' · Pickup'}</b> · {o.vendorGroups.map((g) => g.vendorName).join(', ') || o.groupName}<br /><small className="muted">{fmt(o.createdAt)}{o.clearingTime && ` · clears ${fmt(o.clearingTime)}`}</small></span>
          <span><Status s={o.status} /> <b>{money(o.total)}</b></span></Link>))}
      {pays.data?.length > 0 && <><h2>Payments</h2>{pays.data.map((p) => <div className="card between" key={p._id}><span>{p.method} · {fmt(p.paidAt)}</span><span><Status s={p.status} /> {money(p.amount)}</span></div>)}</>}
    </>
  );
}

const STEPS = ['Received', 'Preparing', 'Ready', 'Served'];
const PICKUP_STEPS = [...STEPS, 'Collected'];
function Tracker({ status, steps = STEPS }) {
  const STEPS = steps; const i = STEPS.indexOf(status); const pct = (Math.max(0, i) / (STEPS.length - 1)) * 100;
  return (
    <div className="tline"><div className="tfill" style={{ width: `${pct}%` }} /><span className="tnow" style={{ left: `${pct}%` }} />
      {STEPS.map((s2, k) => <div key={s2} className={`tstop ${k <= i ? 'on' : ''}`} style={{ left: `${(k / (STEPS.length - 1)) * 100}%` }}><i /><small>{s2}</small></div>)}</div>
  );
}

export function OrderDetail() {
  const { id } = useParams(); const { user, notify } = useApp();
  const { data: o, error, act } = useLoad(async () => (await api.get(`/orders/${id}`)).data, [id], 6000);
  if (error) return <Err msg={error} />; if (!o) return <p>Loading…</p>;
  const pickup = o.fulfilment === 'pickup';
  const cancellable = user.role === 'customer' && ['Scheduled', 'Received', 'Open'].includes(o.status) && String(o.customerId._id || o.customerId) === user.id;
  return (
    <>
      <h1>{TYPE[o.type]}{pickup && ' pickup'} order <Status s={o.status} /></h1>
      <p className="muted">Placed {fmt(o.createdAt)} · {pickup ? <>pick up at <b>{o.vendorGroups[0]?.vendorName}</b></> : <>deliver to {o.deliveryAddress}</>}{o.clearingTime && <> · <b>clears {fmt(o.clearingTime)}</b></>}</p>
      <TrackMap order={o} />
      {o.route?.stops?.length > 0 && <div className="card"><h3>Pickup route</h3><RouteSummary route={o.route} /></div>}
      {o.vendorGroups.map((g) => (
        <div className="card" key={g.vendorId}><div className="between"><h3>{g.vendorName}</h3><Status s={g.status} /></div><Tracker steps={pickup ? PICKUP_STEPS : STEPS} status={pickup && o.status === 'Collected' ? 'Collected' : g.status} />
          {g.items.map((i, k) => (
            <div key={k} className="line"><div className="between"><span>{i.quantity} × {i.name}</span><span>{money(i.lineTotal)}</span></div>
              {['Delivered', 'Collected'].includes(o.status) && user.role === 'customer' && <ReviewForm onSubmit={(p) => act(api.post(`/menu/items/${i.menuItemId}/reviews`, p), 'Review saved')} />}</div>))}
        </div>))}
      {o.participants?.length > 0 && <div className="card"><h3>Group members</h3>{o.participants.map((p) => <div className="between" key={p.userId}><span>{p.name}</span><span>{money(p.subtotal)}{p.deliveryShare != null && ` + ${money(p.deliveryShare)} delivery`}</span></div>)}</div>}
      <div className="card">
        <div className="between"><span>Subtotal</span><span>{money(o.subtotal)}</span></div>
        <div className="between"><span>Delivery{o.deliveryDiscount > 0 && ` (Bullet Train discount −${money(o.deliveryDiscount)})`}</span><span>{money(o.deliveryFee)}</span></div>
        <div className="between"><b>Total ({o.paymentMethod})</b><b>{money(o.total)}</b></div></div>
      {pickup ? <div className="card"><h3>Pickup</h3><p>{o.collectedAt ? <>Collected {fmt(o.collectedAt)}.</> : <>Collect it from <b>{o.vendorGroups[0]?.vendorName}</b> when the status shows Served. There is no rider and no delivery fee for this order.</>}</p></div> : <div className="card"><h3>Delivery</h3>
        {o.delivery?.riderId ? <p>Rider: <b>{o.delivery.riderId.name}</b> {o.delivery.riderId.phone}<br />Assigned {fmt(o.delivery.assignedAt)} · Picked up {fmt(o.delivery.pickedUpAt)} · Delivered {fmt(o.delivery.deliveredAt)}</p> : <p className="muted">A rider is assigned once every vendor has served the order.</p>}</div>}
      {cancellable && <button className="danger" onClick={() => act(api.post(`/orders/${o._id}/cancel`), 'Order cancelled')}>Cancel order</button>}
      {notify && null}
    </>
  );
}
