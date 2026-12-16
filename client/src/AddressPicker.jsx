import { useEffect, useRef, useState } from 'react';
import { LocationPicker } from './MapLazy';
import { reverseGeocode } from './geocode';

// Map-first address: drop a pin (or use the device location) and the street address fills itself in.
// A typed address is never overwritten. onChange receives a patch: { address } and/or { location }.
export default function AddressPicker({ title = 'Default delivery location', hint, address, location, onChange, height = 230, required }) {
  const [busy, setBusy] = useState(false); const [note, setNote] = useState('');
  const manual = useRef(!!address); const lastAuto = useRef(''); const seq = useRef(0); const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);
  const pin = (loc) => {
    onChange({ location: loc }); clearTimeout(timer.current); seq.current += 1;
    if (!loc) { setBusy(false); setNote(''); return; }
    if (manual.current && address.trim() && address !== lastAuto.current) { setNote('Pin saved. Your typed address was kept.'); return; }
    const mine = seq.current; setBusy(true); setNote('');
    timer.current = setTimeout(async () => {   // wait for the pin to settle (Nominatim allows ~1 request/second)
      try {
        const text = await reverseGeocode(loc.lat, loc.lng);
        if (mine !== seq.current) return;
        if (text) { lastAuto.current = text; manual.current = false; onChange({ address: text }); setNote('Address filled from the map. Edit it if needed.'); }
      } catch { if (mine === seq.current) setNote("Couldn't look up the street name. Please type your address."); }
      finally { if (mine === seq.current) setBusy(false); }
    }, 500);
  };
  return (
    <div className="field addr-pick">
      <span className="lbl">{title}</span>{hint && <small className="muted">{hint}</small>}
      <LocationPicker value={location} onChange={pin} height={height} />
      <label className="addr-line">Address<input value={address} required={required} placeholder="Street, area, landmark" onChange={(e) => { manual.current = true; onChange({ address: e.target.value }); }} /></label>
      {(busy || note) && <small className="muted" role="status">{busy ? 'Looking up the address…' : note}</small>}
    </div>);
}
