const Banner = require('../models/Banner');
const { ApiError, asyncHandler, pick } = require('../utils/helpers');
const { imageUrl, removeUpload } = require('../utils/uploads');

const F = ['title', 'subtitle', 'link', 'active', 'order'];
exports.listPublic = asyncHandler(async (req, res) => res.json(await Banner.find({ active: true }).sort('order -createdAt').limit(8)));
exports.listAll = asyncHandler(async (req, res) => res.json(await Banner.find().sort('order -createdAt')));
exports.create = asyncHandler(async (req, res) => {
  if (!req.body.image) throw new ApiError(400, 'Please upload a banner picture');
  res.status(201).json(await Banner.create({ ...pick(req.body, F), image: imageUrl(req.body.image) }));
});
exports.update = asyncHandler(async (req, res) => {
  const b = await Banner.findById(req.params.id); if (!b) throw new ApiError(404, 'Banner not found');
  b.set(pick(req.body, F));
  if (req.body.image !== undefined) { const next = imageUrl(req.body.image); if (!next) throw new ApiError(400, 'A banner needs a picture'); if (b.image !== next) removeUpload(b.image); b.image = next; }
  await b.save(); res.json(b);
});
exports.remove = asyncHandler(async (req, res) => {
  const b = await Banner.findByIdAndDelete(req.params.id); if (!b) throw new ApiError(404, 'Banner not found');
  removeUpload(b.image); res.json({ message: 'Deleted' });
});
