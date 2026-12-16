const fs = require('fs');
const path = require('path');
const { ApiError } = require('./helpers');

// Where uploaded pictures live (set UPLOAD_DIR to a persistent disk/volume in production)
const DIR = process.env.UPLOAD_DIR ? path.resolve(process.env.UPLOAD_DIR) : path.join(__dirname, '..', '..', 'uploads');
fs.mkdirSync(DIR, { recursive: true });

// Only files WE stored are ever accepted as image references (blocks external/tracking URLs)
const URL_RE = /^\/uploads\/[0-9a-f-]{36}\.(jpg|png|webp|gif)$/;
const imageUrl = (v) => {
  if (v === '' || v === null) return '';
  if (typeof v !== 'string' || !URL_RE.test(v)) throw new ApiError(400, 'Invalid image reference. Upload the picture first.');
  return v;
};
const imageList = (v, max = 3) => {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new ApiError(400, 'photos must be a list');
  if (v.length > max) throw new ApiError(400, `You can attach up to ${max} photos`);
  return [...new Set(v.map(imageUrl).filter(Boolean))];
};
const removeUpload = (url) => {
  if (!url || !URL_RE.test(url)) return;
  fs.unlink(path.join(DIR, path.basename(url)), () => {}); // best effort
};
// set doc[k] from body[k] for each key, deleting the file that was replaced
const applyImages = (doc, body, keys) => keys.forEach((k) => {
  if (!(k in body)) return;
  const next = imageUrl(body[k]);
  if (doc[k] && doc[k] !== next) removeUpload(doc[k]);
  doc[k] = next;
});
module.exports = { DIR, imageUrl, imageList, removeUpload, applyImages };
