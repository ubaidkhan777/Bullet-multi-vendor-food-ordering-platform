const multer = require('multer');
const crypto = require('crypto');
const fs = require('fs');
const { ApiError } = require('../utils/helpers');
const { DIR, removeUpload } = require('../utils/uploads');

const EXT = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' };
const upload = multer({
  storage: multer.diskStorage({ destination: DIR, filename: (req, f, cb) => cb(null, crypto.randomUUID() + EXT[f.mimetype]) }),
  limits: { fileSize: 6 * 1024 * 1024, files: 1 },
  fileFilter: (req, f, cb) => (EXT[f.mimetype] ? cb(null, true) : cb(new ApiError(400, 'Only JPG, PNG, WebP or GIF pictures are allowed'))),
});

// the declared type can be faked, so check the real file signature too
const isRealImage = (file) => {
  const b = Buffer.alloc(12); const fd = fs.openSync(file, 'r'); fs.readSync(fd, b, 0, 12, 0); fs.closeSync(fd);
  return (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) || b.toString('latin1', 1, 4) === 'PNG' || b.toString('latin1', 0, 4) === 'GIF8'
    || (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP');
};
const verify = (req, res, next) => {
  if (!req.file) return next(new ApiError(400, 'No picture received'));
  if (!isRealImage(req.file.path)) { removeUpload(`/uploads/${req.file.filename}`); return next(new ApiError(400, 'That file is not a valid picture')); }
  next();
};

// at most 40 uploads per user per 10 minutes
const hits = new Map();
const limiter = (req, res, next) => {
  const k = String(req.user._id); const now = Date.now(); const list = (hits.get(k) || []).filter((t) => now - t < 600000);
  if (list.length >= 40) return next(new ApiError(429, 'Too many uploads. Please wait a few minutes.'));
  list.push(now); hits.set(k, list); next();
};
exports.single = [limiter, upload.single('image'), verify];
