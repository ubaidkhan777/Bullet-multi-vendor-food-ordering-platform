const Vendor = require('../models/Vendor');
const Staff = require('../models/Staff');
const Category = require('../models/Category');
const MenuItem = require('../models/MenuItem');
const { emailTaken } = require('./auth');
const { ApiError, asyncHandler, pick } = require('../utils/helpers');
const { applyImages } = require('../utils/uploads');
const { parseLatLng } = require('../utils/geo');

// public: vendor self-registration (owner account + pending vendor)
exports.register = asyncHandler(async (req, res) => {
  const { vendor = {}, owner = {} } = req.body;
  if (await emailTaken(owner.email || '')) throw new ApiError(409, 'Email already registered');
  const v = await Vendor.create({ ...pick(vendor, ['name', 'type', 'description', 'address', 'phone']), status: 'pending' });
  try {
    const s = await Staff.create({ vendorId: v._id, name: owner.name, email: owner.email, password: owner.password, role: 'owner' });
    v.ownerId = s._id; await v.save();
  } catch (e) { await Vendor.findByIdAndDelete(v._id); throw e; }
  res.status(201).json({ message: 'Vendor registered. Waiting for admin approval.', vendor: v });
});

exports.list = asyncHandler(async (req, res) => {
  const q = { status: 'approved' };
  if (req.query.type) q.type = req.query.type;
  if (req.query.search) q.name = new RegExp(String(req.query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  res.json(await Vendor.find(q).select('-ownerId').sort('name'));
});

exports.menu = asyncHandler(async (req, res) => {
  const vendor = await Vendor.findOne({ _id: req.params.id, status: 'approved' });
  if (!vendor) throw new ApiError(404, 'Vendor not found');
  const [categories, items] = await Promise.all([Category.find({ vendorId: vendor._id }).sort('name'), MenuItem.find({ vendorId: vendor._id }).sort('name')]);
  res.json({ vendor, categories, items });
});

// vendor side
exports.getMine = asyncHandler(async (req, res) => res.json(await Vendor.findById(req.vendorId)));
exports.updateMine = asyncHandler(async (req, res) => {
  if (req.role !== 'vendor_owner') throw new ApiError(403, 'Owner only');
  const v = await Vendor.findById(req.vendorId);
  v.set(pick(req.body, ['name', 'type', 'description', 'address', 'phone', 'isOpen']));
  applyImages(v, req.body, ['logo', 'cover']);
  if ('lat' in req.body || 'lng' in req.body) {   // both null = remove the pin
    const p = parseLatLng(req.body.lat === null && req.body.lng === null ? undefined : { lat: req.body.lat, lng: req.body.lng });
    v.lat = p?.lat; v.lng = p?.lng;
  }
  await v.save(); res.json(v);
});
exports.listStaff = asyncHandler(async (req, res) => res.json(await Staff.find({ vendorId: req.vendorId }).sort('createdAt')));
exports.addStaff = asyncHandler(async (req, res) => {
  if (await emailTaken(req.body.email || '')) throw new ApiError(409, 'Email already registered');
  const s = await Staff.create({ vendorId: req.vendorId, name: req.body.name, email: req.body.email, password: req.body.password, role: 'staff' });
  res.status(201).json({ _id: s._id, name: s.name, email: s.email, role: s.role, isActive: s.isActive });
});
exports.updateStaff = asyncHandler(async (req, res) => {
  const s = await Staff.findOne({ _id: req.params.id, vendorId: req.vendorId });
  if (!s) throw new ApiError(404, 'Staff not found');
  if (s.role === 'owner') throw new ApiError(400, 'Cannot modify the owner');
  if (req.body.isActive !== undefined) s.isActive = !!req.body.isActive;
  if (req.body.name) s.name = req.body.name;
  await s.save(); res.json(s);
});
exports.removeStaff = asyncHandler(async (req, res) => {
  const s = await Staff.findOne({ _id: req.params.id, vendorId: req.vendorId });
  if (!s) throw new ApiError(404, 'Staff not found');
  if (s.role === 'owner') throw new ApiError(400, 'Cannot remove the owner');
  await s.deleteOne(); res.json({ message: 'Removed' });
});
