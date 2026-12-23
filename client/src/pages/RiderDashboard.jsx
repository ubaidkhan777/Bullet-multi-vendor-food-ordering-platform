import { useState } from 'react';
import api, { money, fmt } from '../api';
import { useLoad, Status, Empty, Tabs, Err } from '../components';
import { useShareLocation, TrackMap } from '../track';

export default function RiderDashboard() {
  const [tab, setTab] = useState('active');
  const { data, error, act } = useLoad(async () => (await api.get('/delivery/my', { params: tab === 'history' ? { history: 1 } : {} })).data, [tab], 15000);
  const [avail, setAvail] = useState(true);
  const onJob = tab === 'active' && (data || []).some((o) => o.status !== 'Delivered');
  const { state, pos } = useShareLocation(onJob);
  const SHARE = { sharing: ['ok', 'Sharing your live location with customers on this job'], denied: ['error', 'Location is blocked. Allow it in the browser so customers can track you.'], unsupported: ['error', 'This device cannot share location.'], error: ['error', 'Could not read your location. Check GPS and try again.'] }[state];
  return (
    <><h1>My deliveries</h1>
      <div className="between"><Tabs tabs={[['active', 'Active'], ['history', 'History']]} value={tab} onChange={setTab} />
        <label className="check"><input type="checkbox" checked={avail} onChange={(e) => { setAvail(e.target.checked); act(api.patch('/delivery/availability', { isAvailable: e.target.checked })); }} /> Available for new deliveries</label></div>
      {SHARE && <p className={`share-note ${SHARE[0]}`}>{SHARE[1]}</p>}
      <Err msg={error} />{data && !data.length && <Empty>No deliveries.</Empty>}
      {(data || []).map((o) => (
        <div className="card" key={o._id}>
          <div className="between"><h3>{o.type === 'bullet_train' ? 'Bullet Train group order' : 'Order'} · {money(o.total)} ({o.paymentMethod})</h3><Status s={o.status} /></div>
          <p><b>Pick up from:</b> {o.vendorGroups.map((g) => g.vendorName).join(' → ')}<br /><b>Deliver to:</b> {o.deliveryAddress} · {o.customerId?.name} {o.customerId?.phone}</p>
          <TrackMap order={o} riderPos={pos} forRider />
          <small className="muted">Assigned {fmt(o.delivery.assignedAt)} · Picked up {fmt(o.delivery.pickedUpAt)} · Delivered {fmt(o.delivery.deliveredAt)}</small>
          <div className="row">
            {['Received', 'Preparing', 'Ready'].includes(o.status) && <small className="muted">Still cooking. Head to the first store; pickup unlocks when every kitchen has served.</small>}
            {o.status === 'Served' && <button onClick={() => act(api.patch(`/delivery/${o._id}/pickup`), 'Marked picked up')}>Mark picked up</button>}
            {o.status === 'Out for Delivery' && <button onClick={() => act(api.patch(`/delivery/${o._id}/deliver`), 'Delivered — payment recorded')}>Mark delivered</button>}</div>
        </div>))}
    </>
  );
}
