const Category = require('../models/Category');
const MenuItem = require('../models/MenuItem');
const Order = require('../models/Order');
const { ApiError, asyncHandler, pick } = require('../utils/helpers');
const { imageUrl, imageList, removeUpload } = require('../utils/uploads');

exports.listCategories = asyncHandler(async (req, res) => res.json(await Category.find({ vendorId: req.vendorId }).sort('name')));
exports.createCategory = asyncHandler(async (req, res) => res.status(201).json(await Category.create({ vendorId: req.vendorId, name: req.body.name })));
exports.updateCategory = asyncHandler(async (req, res) => {
  const c = await Category.findOneAndUpdate({ _id: req.params.id, vendorId: req.vendorId }, { name: req.body.name }, { new: true, runValidators: true });
  if (!c) throw new ApiError(404, 'Category not found'); res.json(c);
});
exports.deleteCategory = asyncHandler(async (req, res) => {
  if (await MenuItem.exists({ categoryId: req.params.id, vendorId: req.vendorId })) throw new ApiError(400, 'Category still has items');
  const c = await Category.findOneAndDelete({ _id: req.params.id, vendorId: req.vendorId });
  if (!c) throw new ApiError(404, 'Category not found'); res.json({ message: 'Deleted' });
});

const F = ['name', 'description', 'price', 'categoryId', 'available', 'image', 'prepMinutes'];
const clean = (body) => { const b = pick(body, F); if ('image' in b) b.image = imageUrl(b.image); return b; };
const ownCategory = async (req, categoryId) => { if (categoryId && !(await Category.exists({ _id: categoryId, vendorId: req.vendorId }))) throw new ApiError(400, 'Category does not belong to your vendor'); };
exports.listItems = asyncHandler(async (req, res) => res.json(await MenuItem.find({ vendorId: req.vendorId }).sort('name')));
exports.createItem = asyncHandler(async (req, res) => {
  await ownCategory(req, req.body.categoryId);
  res.status(201).json(await MenuItem.create({ ...clean(req.body), vendorId: req.vendorId }));
});
exports.updateItem = asyncHandler(async (req, res) => {
  await ownCategory(req, req.body.categoryId);
  const m = await MenuItem.findOne({ _id: req.params.id, vendorId: req.vendorId });
  if (!m) throw new ApiError(404, 'Item not found');
  const old = m.image; m.set(clean(req.body)); await m.save();
  if (old && old !== m.image) removeUpload(old);
  res.json(m);
});
exports.deleteItem = asyncHandler(async (req, res) => {
  const m = await MenuItem.findOneAndDelete({ _id: req.params.id, vendorId: req.vendorId });
  if (!m) throw new ApiError(404, 'Item not found');
  [m.image, ...m.reviews.flatMap((r) => r.photos || [])].forEach(removeUpload);
  res.json({ message: 'Deleted' });
});

// customer review: only for items from a delivered order; one review per user per item
exports.review = asyncHandler(async (req, res) => {
  const { rating, comment } = req.body; const photos = imageList(req.body.photos, 3);
  const item = await MenuItem.findById(req.params.id);
  if (!item) throw new ApiError(404, 'Item not found');
  const bought = await Order.exists({ status: { $in: ['Delivered', 'Collected'] }, $or: [{ customerId: req.user._id }, { 'participants.userId': req.user._id }], 'vendorGroups.items.menuItemId': item._id });
  if (!bought) throw new ApiError(403, 'You can review an item only after it has been delivered to you');
  const existing = item.reviews.find((r) => String(r.userId) === String(req.user._id));
  if (existing) {
    existing.rating = rating; existing.comment = comment;
    if (req.body.photos !== undefined) { (existing.photos || []).filter((p) => !photos.includes(p)).forEach(removeUpload); existing.photos = photos; }
  } else item.reviews.push({ userId: req.user._id, userName: req.user.name, rating, comment, photos });
  item.recalc(); await item.save(); res.json(item);
});
