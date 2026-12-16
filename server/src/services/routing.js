const { BULLET_MAX_SPREAD_KM, BULLET_INCLUDED_KM, BULLET_EXTRA_PER_KM, RIDER_SPEED_KMH, PICKUP_STOP_MIN, DELIVERY_FEE } = require('../config/constants');

const RAD = Math.PI / 180;
const r1 = (n) => Math.round(n * 10) / 10;
// great-circle distance between two {lat,lng} points, in km (haversine formula)
const haversineKm = (a, b) => {
  const dLat = (b.lat - a.lat) * RAD; const dLng = (b.lng - a.lng) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};
const hasPoint = (p) => p && p.lat != null && p.lng != null;

// the two stores that are furthest apart
const spread = (stores) => {
  let best = { km: 0, a: null, b: null };
  for (let i = 0; i < stores.length; i += 1) for (let j = i + 1; j < stores.length; j += 1) {
    const km = haversineKm(stores[i], stores[j]); if (km > best.km) best = { km, a: stores[i], b: stores[j] };
  }
  return best;
};

// Pickup order that makes the whole trip (store, store, ..., drop-off) shortest. It is an open travelling-salesman path:
// exact search for up to 8 stores (8! = 40,320 orders), nearest-neighbour + 2-opt improvement beyond that.
function bestOrder(stores, drop) {
  const n = stores.length; if (n <= 2 && !drop) return stores.slice();
  const cost = (seq) => seq.reduce((d, s, i) => d + (i ? haversineKm(seq[i - 1], s) : 0), 0) + (drop ? haversineKm(seq[seq.length - 1], drop) : 0);
  if (n <= 1) return stores.slice();
  if (n <= 8) {
    let best = null; let bestD = Infinity;
    const permute = (a, k) => {
      if (k === a.length) { const d = cost(a); if (d < bestD - 1e-9) { bestD = d; best = a.slice(); } return; }
      for (let i = k; i < a.length; i += 1) { [a[k], a[i]] = [a[i], a[k]]; permute(a, k + 1); [a[k], a[i]] = [a[i], a[k]]; }
    };
    permute(stores.slice(), 0); return best;
  }
  let best = null; let bestD = Infinity;
  for (const start of stores) {   // nearest neighbour from every possible first store
    const left = stores.filter((s) => s !== start); const seq = [start];
    while (left.length) { const last = seq[seq.length - 1]; left.sort((a, b) => haversineKm(last, a) - haversineKm(last, b)); seq.push(left.shift()); }
    let improved = true;   // 2-opt: reverse a segment whenever that shortens the trip
    while (improved) {
      improved = false;
      for (let i = 0; i < seq.length - 1; i += 1) for (let j = i + 1; j < seq.length; j += 1) {
        const t = seq.slice(0, i).concat(seq.slice(i, j + 1).reverse(), seq.slice(j + 1));
        if (cost(t) < cost(seq) - 1e-9) { seq.splice(0, seq.length, ...t); improved = true; }
      }
    }
    const d = cost(seq); if (d < bestD) { bestD = d; best = seq; }
  }
  return best;
}

// stores: [{vendorId,name,lat,lng}] (only those with coordinates), drop: {lat,lng} | null
function planRoute(stores, drop) {
  const pts = stores.filter(hasPoint); if (!pts.length) return null;
  const d = hasPoint(drop) ? drop : null;
  const order = bestOrder(pts, d);
  const legs = order.map((s, i) => {
    const next = order[i + 1]; const to = next || (d ? { name: 'Drop-off', ...d } : null);
    return to ? { from: s.name, to: to.name, km: r1(haversineKm(s, to)) } : null;
  }).filter(Boolean);
  const totalKm = r1(order.reduce((km, s, i) => km + (order[i + 1] ? haversineKm(s, order[i + 1]) : d ? haversineKm(s, d) : 0), 0));
  const sp = spread(pts);
  return {
    stops: order.map((s) => ({ vendorId: s.vendorId, name: s.name, lat: s.lat, lng: s.lng })), legs, totalKm,
    spreadKm: r1(sp.km), etaMin: Math.round((totalKm / RIDER_SPEED_KMH) * 60 + order.length * PICKUP_STOP_MIN),
  };
}

// delivery fee grows with route length beyond the included distance
const feeForRoute = (totalKm) => Math.round(DELIVERY_FEE + Math.max(0, totalKm - BULLET_INCLUDED_KM) * BULLET_EXTRA_PER_KM);
const tooFar = (stores) => { const s = spread(stores.filter(hasPoint)); return s.km > BULLET_MAX_SPREAD_KM ? s : null; };

module.exports = { haversineKm, spread, bestOrder, planRoute, feeForRoute, tooFar, hasPoint, maxSpreadKm: () => BULLET_MAX_SPREAD_KM };
