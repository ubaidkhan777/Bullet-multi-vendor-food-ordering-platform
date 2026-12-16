import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useApp } from './context';

// Leaflet + OpenStreetMap (no API key). Set VITE_TILE_URL to use another tile provider.
export const DEFAULT_CENTER = { lat: 33.7715, lng: 72.7511 };   // Wah Cantt
const TILES = import.meta.env.VITE_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const GLYPH = {
  store: '<path d="M3 9l1.5-5h15L21 9v1a3 3 0 0 1-5.5 1.7 3 3 0 0 1-5 0A3 3 0 0 1 5 10.7 3 3 0 0 1 3 10V9zM5 14h14v6H5z"/>',
  home: '<path d="M12 3l9 8h-3v9h-5v-6h-2v6H6v-9H3l9-8z"/>',
  rider: '<path d="M13 2L5 14h5l-1 8 8-12h-5l1-8z"/>',
};
const icon = (kind) => L.divIcon({ className: `mk-wrap mk-${kind}`, html: `<div class="mk"><svg viewBox="0 0 24 24" aria-hidden="true">${GLYPH[kind]}</svg></div>`, iconSize: [40, 48], iconAnchor: [20, 46] });

// markers: [{ id, kind: 'store' | 'home' | 'rider', lat, lng, title, draggable }]
export function MapView({ markers = [], onPick, height = 260, fit = true, center, zoom = 14, flyTo, line }) {
  const el = useRef(); const map = useRef(); const layer = useRef(new Map()); const sig = useRef(''); const pick = useRef(onPick); pick.current = onPick;
  useEffect(() => {
    const c = center || DEFAULT_CENTER;
    const m = L.map(el.current, { scrollWheelZoom: false }).setView([c.lat, c.lng], zoom);   // wheel stays free to scroll the page
    L.tileLayer(TILES, { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors' }).addTo(m);
    m.on('click', (e) => pick.current?.(e.latlng.lat, e.latlng.lng));
    map.current = m; const ro = new ResizeObserver(() => m.invalidateSize()); ro.observe(el.current);
    return () => { ro.disconnect(); m.remove(); map.current = null; layer.current.clear(); sig.current = ''; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const m = map.current; if (!m) return;
    const seen = new Set();
    markers.forEach((k) => {
      seen.add(k.id); let mk = layer.current.get(k.id);
      if (!mk) {
        mk = L.marker([k.lat, k.lng], { icon: icon(k.kind), draggable: !!k.draggable, keyboard: false, zIndexOffset: k.kind === 'rider' ? 1000 : 0 }).addTo(m);
        mk.on('dragend', () => { const p = mk.getLatLng(); pick.current?.(p.lat, p.lng); }); layer.current.set(k.id, mk);
      } else mk.setLatLng([k.lat, k.lng]);
      if (k.title) mk.bindTooltip(k.title, { direction: 'top', offset: [0, -40] });
    });
    layer.current.forEach((mk, id) => { if (!seen.has(id)) { mk.remove(); layer.current.delete(id); } });
    const s = [...seen].sort().join('|');   // re-fit only when the set of markers changes, so panning isn't fought
    if (fit && markers.length && s !== sig.current) {
      sig.current = s; const b = L.latLngBounds(markers.map((k) => [k.lat, k.lng]));
      if (markers.length === 1) m.setView(b.getCenter(), 16); else m.fitBounds(b.pad(0.25), { maxZoom: 17 });
    }
  }, [markers, fit]);
  const lineLayer = useRef(); const lineKey = JSON.stringify(line || []);
  useEffect(() => {   // dashed line along the planned pickup route
    const mp = map.current; if (!mp) return; lineLayer.current?.remove();
    lineLayer.current = line && line.length > 1 ? L.polyline(line, { color: '#c9b06b', weight: 4, opacity: 0.95, dashArray: '9 9' }).addTo(mp) : null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lineKey]);
  useEffect(() => { if (flyTo && map.current) map.current.flyTo([flyTo.lat, flyTo.lng], 16); }, [flyTo]);
  return <div ref={el} className="map" style={{ height }} role="application" aria-label="Map" />;
}

// Tap the map, drag the pin, or use the device location
export function LocationPicker({ value, onChange, height = 240 }) {
  const { notify } = useApp(); const [fly, setFly] = useState(null); const [busy, setBusy] = useState(false);
  const locate = () => {
    if (!navigator.geolocation) return notify('Location is not available on this device. Tap the map instead.', 'err');
    setBusy(true);
    navigator.geolocation.getCurrentPosition((p) => {
      const v = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }; onChange(v); setFly({ ...v }); setBusy(false);
    }, (e) => { setBusy(false); notify(e.code === 1 ? 'Location permission is off. Tap the map to drop a pin instead.' : 'Could not get your location. Tap the map to drop a pin.', 'err'); }, { enableHighAccuracy: true, timeout: 10000 });
  };
  const round = (n) => +n.toFixed(6);
  return (
    <div className="picker">
      <MapView height={height} center={value} zoom={value ? 16 : 14} fit={false} flyTo={fly} onPick={(lat, lng) => onChange({ lat: round(lat), lng: round(lng) })}
        markers={value ? [{ id: 'pin', kind: 'home', lat: value.lat, lng: value.lng, draggable: true, title: 'Drag to adjust' }] : []} />
      <div className="row"><button type="button" className="sm" disabled={busy} onClick={locate}>{busy ? 'Locating…' : 'Use my location'}</button>
        {value && <button type="button" className="link" onClick={() => onChange(null)}>Clear pin</button>}
        <small className="muted pin-txt">{value ? `${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}` : 'Tap the map to drop a pin'}</small></div>
    </div>);
}
