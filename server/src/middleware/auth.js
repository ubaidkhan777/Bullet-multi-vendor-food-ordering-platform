const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Staff = require('../models/Staff');
const Vendor = require('../models/Vendor');
const { ApiError, asyncHandler } = require('../utils/helpers');

exports.signToken = (actor, role) => jwt.sign(
  { id: actor._id, role, vendorId: actor.vendorId || undefined },
  process.env.JWT_SECRET || 'dev-secret',
  { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

exports.protect = asyncHandler(async (req, res, next) => {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) throw new ApiError(401, 'Not authenticated');
  let p;
  try { p = jwt.verify(h.slice(7), process.env.JWT_SECRET || 'dev-secret'); }
  catch { throw new ApiError(401, 'Invalid or expired token'); }
  const actor = p.role.startsWith('vendor_') ? await Staff.findById(p.id) : await User.findById(p.id);
  if (!actor || actor.isActive === false) throw new ApiError(401, 'Account not found or disabled');
  req.user = actor; req.role = p.role; req.vendorId = actor.vendorId ? String(actor.vendorId) : null;
  next();
});

exports.authorize = (...roles) => (req, res, next) =>
  roles.includes(req.role) ? next() : next(new ApiError(403, 'You do not have permission for this action'));

exports.vendorOnly = exports.authorize('vendor_owner', 'vendor_staff');

// vendor must be approved before operating (menu, orders)
exports.approvedVendor = asyncHandler(async (req, res, next) => {
  const v = await Vendor.findById(req.vendorId);
  if (!v) throw new ApiError(404, 'Vendor not found');
  if (v.status !== 'approved') throw new ApiError(403, `Vendor is ${v.status}; waiting for admin approval`);
  req.vendor = v; next();
});
