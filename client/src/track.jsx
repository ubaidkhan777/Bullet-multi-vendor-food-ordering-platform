import { useEffect, useState } from 'react';
import api from './api';
import { MapView } from './MapLazy';
import { distanceKm, useVendorCoords } from './geo';

const ACTIVE = ['Received', 'Preparing', 'Ready', 'Served', 'Out for Delivery'];
const ago = (t) => { const s = Math.max(0, Math.round((Date.now() - new Date(t)) / 1000)); return s < 60 ? `${s}s ago` : `${Math.round(s / 60)} min ago`; };

// Rider side: while on a job, stream the device position (every 6 s while moving, plus a 15 s heartbeat when still)
export function useShareLocation(enabled) {
  const [state, setState] = useState('idle'); const [pos, setPos] = useState(null);
  useEffect(() => {
    if (!enabled) { setState('idle'); return undefined; }
    if (!navigator.geolocation) { setState('unsupported'); return undefined; }
    let latest = null; let dirty = false; let sentAt = 0;
    const send = () => { if (!latest) return; sentAt = Date.now(); dirty = false; api.post('/delivery/location', latest).catch(() => {}); };
    const id = navigator.geolocation.watchPosition((p) => {
      latest = { lat: p.coords.latitude, lng: p.coords.longitude }; dirty = true; setPos(latest); setState('sharing');
      if (Date.now() - sentAt >= 6000) send();
    }, (e) => setState((s) => (e.code === 1 ? 'denied' : s === 'sharing' ? s : 'error')),   // a momentary GPS gap is not an error
    { enableHighAccuracy: true, maximumAge: 3000, timeout: 20000 });
    const tick = setInterval(() => { const idle = Date.now() - sentAt; if (latest && ((dirty && idle >= 6000) || idle >= 15000)) send(); }, 2000);
    return () => { navigator.geolocation.clearWatch(id); clearInterval(tick); };
  }, [enabled]);
  return { state, pos };
}

// Customer (and rider) map: stores, drop-off pin, and the rider moving live
export function TrackMap({ order, riderPos, forRider }) {
  const coords = useVendorCoords();
  const [, tick] = useState(0); useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 5000); return () => clearInterval(t); }, []);
  if (['Delivered', 'Collected', 'Cancelled', 'Open'].includes(order.status)) return null;
  const pickup = order.fulfilment === 'pickup';
  const stores = order.vendorGroups.map((g) => ({ g, c: coords[String(g.vendorId)] })).filter((x) => x.c);
  const home = !pickup && order.deliveryLocation?.lat != null ? order.deliveryLocation : null;
  const live = order.delivery?.riderLocation?.lat != null ? order.delivery.riderLocation : null;
  const active = !pickup && ACTIVE.includes(order.status) && !!order.delivery?.riderId;
  const stops = order.route?.stops || [];
  const stopNo = (id) => { const k = stops.findIndex((s) => String(s.vendorId) === String(id)); return k >= 0 ? `${k + 1}. ` : ''; };
  const line = stops.length ? [...stops.map((s) => [s.lat, s.lng]), ...(home ? [[home.lat, home.lng]] : [])] : null;
  const rider = active ? (riderPos || live) : null;
  const markers = [
    ...stores.map(({ g, c }) => ({ id: `s${g.vendorId}`, kind: 'store', lat: c.lat, lng: c.lng, title: `${stopNo(g.vendorId)}${g.vendorName}` })),
    ...(home ? [{ id: 'home', kind: 'home', lat: home.lat, lng: home.lng, title: forRider ? 'Drop-off' : 'Your delivery spot' }] : []),
    ...(rider ? [{ id: 'rider', kind: 'rider', lat: rider.lat, lng: rider.lng, title: forRider ? 'You' : 'Your rider' }] : []),
  ];
  if (!markers.length) return null;
  const next = order.status === 'Out for Delivery' ? home : stores[0]?.c;
  let msg = pickup ? 'Collect your order from this store when it shows Served.' : 'Your delivery spot and the stores preparing your order.';
  if (active && !rider) msg = 'A rider is assigned. Waiting for their live location…';
  else if (rider && next) msg = `${forRider ? 'You are' : 'Your rider is'} about ${distanceKm(rider, next).toFixed(1)} km from ${order.status === 'Out for Delivery' ? (forRider ? 'the drop-off' : 'you') : 'the store'}${live?.at && !riderPos ? ` · updated ${ago(live.at)}` : ''}`;
  const nav = next && `https://www.google.com/maps/dir/?api=1&destination=${next.lat},${next.lng}`;
  return (
    <div className="card track-card"><div className="between"><h3>{active ? 'Live delivery map' : pickup ? 'Where to collect' : 'Map'}</h3>{rider && <span className="live-dot">LIVE</span>}</div>
      <MapView markers={markers} height={300} line={line} />
      <div className="between"><p className="muted">{msg}</p>{forRider && nav && <a className="sm navlink" href={nav} target="_blank" rel="noreferrer">Navigate</a>}</div></div>);
}

// "Campus Cafe -> 0.6 km -> Spice Garden -> 0.5 km -> Drop-off": the planned pickup order of a Bullet Train
export function RouteSummary({ route }) {
  if (!route?.stops?.length) return null;
  return (
    <div className="route"><ol>{route.stops.map((s, i) => (
      <li key={s.vendorId || i}><b>{s.name}</b>{route.legs?.[i] && <small className="muted"> then {route.legs[i].km} km to {route.legs[i].to}</small>}</li>))}</ol>
    <p className="muted">About <b>{route.totalKm} km</b> in total, roughly <b>{route.etaMin} min</b> for the rider.</p></div>);
}
