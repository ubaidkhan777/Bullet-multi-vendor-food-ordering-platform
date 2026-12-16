import { useEffect, useState } from 'react';
import api from './api';

export const distanceKm = (a, b) => {   // haversine
  const r = Math.PI / 180; const dLat = (b.lat - a.lat) * r; const dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

// store coordinates by vendor id (one small cached request)
let cache = null; let at = 0;
export function useVendorCoords() {
  const [coords, setCoords] = useState(cache || {});
  useEffect(() => {
    if (cache && Date.now() - at < 60000) return;
    api.get('/vendors').then(({ data }) => { cache = Object.fromEntries(data.filter((v) => v.lat != null && v.lng != null).map((v) => [v._id, { lat: v.lat, lng: v.lng, name: v.name }])); at = Date.now(); setCoords(cache); }).catch(() => {});
  }, []);
  return coords;
}
