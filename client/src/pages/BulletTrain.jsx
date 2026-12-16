import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { money, errMsg } from '../api';
import { useApp } from '../context';
import { useLoad, Err, Empty } from '../components';
import AddressPicker from '../AddressPicker';
import { RouteSummary } from '../track';

// live route plan for a forming group: pickup order, km, rider time and the fee, which grows with distance
function TrainRoute({ code, members }) {
  const { data: d } = useLoad(async () => (await api.get(`/bullet-train/${code}/preview`)).data, [code, members], 8000);
  if (!d) return null;
  if (!d.route) return <p className="muted">The pickup route appears once the restaurants have a map location (they set it under Store profile).</p>;
  return (
    <div className="route-box"><h4>Pickup route</h4><RouteSummary route={d.route} />
      {!d.distanceChecked && <small className="muted">Not every restaurant has a map location yet ({d.missingLocations.join(', ')}), so distance and fee are estimates.</small>}
      <div className="between"><span>Furthest two restaurants</span><b className={d.withinLimit ? '' : 'bad'}>{d.route.spreadKm} km (limit {d.maxSpreadKm} km)</b></div>
      <div className="between"><span>Delivery fee</span><span>{money(d.baseFee)} − {money(d.discount)} group discount = <b>{money(d.fee)}</b> ({money(d.perPerson)} each)</span></div></div>);
}

export default function BulletTrain() {
  const { user, cart, loadCart, notify } = useApp();
  const { data: groups, reload } = useLoad(async () => (await api.get('/bullet-train/mine')).data, [], 8000);
  const [address, setAddress] = useState(user.address || ''); const [name, setName] = useState(''); const [loc, setLoc] = useState(user.location || null); const [code, setCode] = useState(''); const [err, setErr] = useState('');
  const run = async (p, ok) => { try { const r = await p; if (ok) notify(ok); setErr(''); await loadCart(); await reload(); return r; } catch (e) { setErr(errMsg(e)); } };
  const cartTotal = cart.items.reduce((s, i) => s + i.price * i.quantity, 0);
  return (
    <>
      <h1>Bullet Train — group delivery</h1>
      <p className="muted">Friends order from different restaurants. Everything is combined into one order, one rider, one location, with a discounted delivery rate. The restaurants must be close to each other: the app checks the distance, plans the rider's best pickup order, and the delivery fee grows with the route length. Fill your cart first — it becomes your share.</p>
      <Err msg={err} />
      <p>Your cart: <b>{money(cartTotal)}</b> ({cart.items.length} items) {!cart.items.length && <Link to="/">Add items →</Link>}</p>
      <div className="split">
        <div className="card form"><h3>Start a Bullet Train</h3>
          <label>Group name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
          <AddressPicker title="Shared drop-off location" address={address} location={loc} height={200} onChange={(p) => { if ('address' in p) setAddress(p.address); if ('location' in p) setLoc(p.location); }} />
          <button onClick={() => run(api.post('/bullet-train', { deliveryAddress: address, deliveryLocation: loc || undefined, groupName: name }), 'Group created — share the code!')}>Create group</button></div>
        <div className="card form"><h3>Join with a code</h3>
          <label>Join code<input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="A1B2C3" /></label>
          <button onClick={() => run(api.post(`/bullet-train/${code}/join`), 'Joined the train')}>Join group</button></div>
      </div>
      <h2>My open groups</h2>
      {groups && !groups.length && <Empty>You're not in any open group.</Empty>}
      {(groups || []).map((g) => {
        const leader = String(g.customerId) === user.id; const pay = 'cash';
        return (
          <div className="card" key={g._id}>
            <div className="between"><h3>{g.groupName}</h3><span className="code">Code: <b>{g.joinCode}</b></span></div>
            <p className="muted">Deliver to {g.deliveryAddress} · {g.participants.length} member(s)</p>
            {g.participants.map((p) => <div className="between" key={p.userId}><span>{p.name}: {p.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</span><span>{money(p.subtotal)}</span></div>)}
            <TrainRoute code={g.joinCode} members={g.participants.length} />
            <div className="row">
              {leader ? <><button disabled={g.participants.length < 2} onClick={() => run(api.post(`/bullet-train/${g.joinCode}/confirm`, { paymentMethod: pay }), 'Bullet Train confirmed!')}>Confirm & send order</button>
                <button className="danger" onClick={() => run(api.delete(`/bullet-train/${g.joinCode}`), 'Group cancelled')}>Cancel group</button></>
                : <button className="danger" onClick={() => run(api.post(`/bullet-train/${g.joinCode}/leave`), 'Left group')}>Leave group</button>}
            </div>{leader && g.participants.length < 2 && <small className="muted">Waiting for at least one friend to join.</small>}
          </div>);
      })}
      <p><Link to="/orders">Confirmed group orders appear in My Orders →</Link></p>
    </>
  );
}
