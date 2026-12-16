const { ApiError } = require('./helpers');

const ok = (n) => typeof n === 'number' && Number.isFinite(n);
// {lat,lng} -> rounded {lat,lng}; undefined/null/'' -> undefined; anything malformed -> 400
exports.parseLatLng = (v) => {
  if (v === undefined || v === null || v === '') return undefined;
  if (typeof v !== 'object' || !ok(v.lat) || !ok(v.lng) || Math.abs(v.lat) > 90 || Math.abs(v.lng) > 180) throw new ApiError(400, 'Invalid map location');
  return { lat: Math.round(v.lat * 1e6) / 1e6, lng: Math.round(v.lng * 1e6) / 1e6 };
};
