const User = require('../models/User');
const Staff = require('../models/Staff');
const Vendor = require('../models/Vendor');
const { signToken } = require('../middleware/auth');
const { ApiError, asyncHandler } = require('../utils/helpers');
const { parseLatLng } = require('../utils/geo');

const shape = (a, role) => ({ id: a._id, name: a.name, email: a.email, role, phone: a.phone, address: a.address, location: a.location && a.location.lat != null ? { lat: a.location.lat, lng: a.location.lng } : undefined, vendorId: a.vendorId });
exports.emailTaken = async (email) => !!(await User.exists({ email: String(email).toLowerCase() }) || await Staff.exists({ email: String(email).toLowerCase() }));

exports.register = asyncHandler(async (req, res) => {
  const { name, email, phone, password, address } = req.body;
  if (await exports.emailTaken(email || '')) throw new ApiError(409, 'Email already registered');
  const u = await User.create({ name, email, phone, password, address, location: parseLatLng(req.body.location), role: 'customer' });
  res.status(201).json({ token: signToken(u, 'customer'), user: shape(u, 'customer') });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new ApiError(400, 'Email and password required');
  const e = email.toLowerCase();
  let actor = await User.findOne({ email: e }).select('+password'); let role = actor && actor.role;
  if (!actor) { actor = await Staff.findOne({ email: e }).select('+password'); role = actor && `vendor_${actor.role}`; }
  if (!actor || !(await actor.matchPassword(password))) throw new ApiError(401, 'Invalid email or password');
  if (actor.isActive === false) throw new ApiError(403, 'Account disabled');
  const out = shape(actor, role);
  if (actor.vendorId) { const v = await Vendor.findById(actor.vendorId); out.vendorName = v && v.name; out.vendorStatus = v && v.status; }
  res.json({ token: signToken(actor, role), user: out });
});

exports.me = asyncHandler(async (req, res) => {
  const out = shape(req.user, req.role);
  if (req.vendorId) { const v = await Vendor.findById(req.vendorId); out.vendorName = v && v.name; out.vendorStatus = v && v.status; }
  res.json({ user: out });
});

exports.updateMe = asyncHandler(async (req, res) => {
  ['name', 'phone', 'address'].forEach((k) => { if (req.body[k] !== undefined && k in req.user.schema.paths) req.user[k] = req.body[k]; });
  if ('location' in req.body && req.user.schema.path('location.lat')) {   // default delivery pin; null removes it
    const p = parseLatLng(req.body.location); req.user.set('location.lat', p && p.lat); req.user.set('location.lng', p && p.lng);
  }
  if (req.body.password) req.user.password = req.body.password;
  await req.user.save(); res.json({ user: shape(req.user, req.role) });
});
