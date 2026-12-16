const SitePhoto = require('../models/SitePhoto');
const { ApiError, asyncHandler } = require('../utils/helpers');
const { imageUrl, removeUpload } = require('../utils/uploads');

// public: { 'hero-1': '/uploads/..', 'cat-all': '/uploads/..', ... } (only the slots that have a picture)
exports.list = asyncHandler(async (req, res) => {
  const rows = await SitePhoto.find().lean();
  res.json(Object.fromEntries(rows.map((r) => [r.slot, r.image])));
});

// admin: set a slot's picture, or clear it with image: ''
exports.set = asyncHandler(async (req, res) => {
  const { slot } = req.params;
  if (!SitePhoto.SLOTS.includes(slot)) throw new ApiError(404, 'Unknown photo slot');
  const image = imageUrl(req.body.image);
  const old = await SitePhoto.findOne({ slot });
  if (!image) { if (old) { await old.deleteOne(); removeUpload(old.image); } return res.json({ slot, image: '' }); }
  if (old) { if (old.image !== image) removeUpload(old.image); old.image = image; await old.save(); } else await SitePhoto.create({ slot, image });
  res.json({ slot, image });
});
