// Map pin -> street address, via OpenStreetMap Nominatim (free, no key; used only when the user drops a pin)
export async function reverseGeocode(lat, lng, signal) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=en&lat=${lat}&lon=${lng}`;
  const r = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('Address lookup failed');
  const j = await r.json(); const a = j.address || {};
  const street = a.road ? `${a.house_number ? `${a.house_number} ` : ''}${a.road}` : a.amenity || a.building || a.shop || '';
  const parts = [street, a.neighbourhood || a.suburb || a.quarter, a.city || a.town || a.village || a.county].filter(Boolean);
  const text = parts.filter((p, i) => p !== parts[i - 1]).join(', ') || j.display_name || '';
  return text.slice(0, 200);
}
