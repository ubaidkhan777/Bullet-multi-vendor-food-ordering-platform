const Vendor = require('../models/Vendor');
const User = require('../models/User');
const Staff = require('../models/Staff');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const { emailTaken } = require('./auth');
const MenuItem = require('../models/MenuItem');
const { ApiError, asyncHandler } = require('../utils/helpers');
const { applyImages, removeUpload } = require('../utils/uploads');

exports.vendors = asyncHandler(async (req, res) => res.json(await Vendor.find(req.query.status ? { status: req.query.status } : {}).sort('-createdAt').populate('ownerId', 'name email')));
exports.vendorStatus = asyncHandler(async (req, res) => {
  if (!['approved', 'rejected', 'suspended', 'pending'].includes(req.body.status)) throw new ApiError(400, 'Invalid status');
  const v = await Vendor.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
  if (!v) throw new ApiError(404, 'Vendor not found'); res.json(v);
});
exports.users = asyncHandler(async (req, res) => res.json(await User.find(req.query.role ? { role: req.query.role } : {}).sort('-createdAt')));
exports.createUser = asyncHandler(async (req, res) => {
  const { name, email, phone, password, role } = req.body;
  if (!['delivery', 'admin', 'customer'].includes(role)) throw new ApiError(400, 'Invalid role');
  if (await emailTaken(email || '')) throw new ApiError(409, 'Email already registered');
  const u = await User.create({ name, email, phone, password, role });
  res.status(201).json({ _id: u._id, name: u.name, email: u.email, role: u.role });
});
exports.setUserActive = asyncHandler(async (req, res) => {
  if (String(req.params.id) === String(req.user._id)) throw new ApiError(400, 'You cannot disable yourself');
  const u = await User.findByIdAndUpdate(req.params.id, { isActive: !!req.body.isActive }, { new: true });
  if (!u) throw new ApiError(404, 'User not found'); res.json(u);
});
exports.stats = asyncHandler(async (req, res) => {
  const [users, vendors, pendingVendors, orders, rev, byStatus] = await Promise.all([
    User.countDocuments(), Vendor.countDocuments({ status: 'approved' }), Vendor.countDocuments({ status: 'pending' }), Order.countDocuments({ status: { $ne: 'Open' } }),
    Payment.aggregate([{ $match: { status: 'Paid' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }])]);
  res.json({ users, vendors, pendingVendors, orders, revenue: rev[0] ? rev[0].total : 0, staff: await Staff.countDocuments(), ordersByStatus: byStatus });
});

// admin can set the logo / cover picture of any vendor
exports.vendorImages = asyncHandler(async (req, res) => {
  const v = await Vendor.findById(req.params.id); if (!v) throw new ApiError(404, 'Vendor not found');
  applyImages(v, req.body, ['logo', 'cover']); await v.save(); res.json(v);
});
// review moderation (reviews can now carry customer photos)
exports.reviews = asyncHandler(async (req, res) => res.json(await MenuItem.aggregate([
  { $unwind: '$reviews' }, { $sort: { 'reviews.createdAt': -1 } }, { $limit: 100 },
  { $lookup: { from: 'vendors', localField: 'vendorId', foreignField: '_id', as: 'v' } },
  { $project: { _id: 0, itemId: '$_id', itemName: '$name', vendorName: { $arrayElemAt: ['$v.name', 0] }, review: '$reviews' } }])));
exports.deleteReview = asyncHandler(async (req, res) => {
  const item = await MenuItem.findById(req.params.itemId); if (!item) throw new ApiError(404, 'Item not found');
  const r = item.reviews.find((x) => String(x.userId) === req.params.userId); if (!r) throw new ApiError(404, 'Review not found');
  (r.photos || []).forEach(removeUpload);
  if (req.query.photosOnly) r.photos = []; else item.reviews = item.reviews.filter((x) => x !== r);
  item.recalc(); await item.save(); res.json({ message: 'Done' });
});
