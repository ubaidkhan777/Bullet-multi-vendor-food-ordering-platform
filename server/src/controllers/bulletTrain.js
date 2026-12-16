const crypto = require('crypto');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const MenuItem = require('../models/MenuItem');
const Vendor = require('../models/Vendor');
const { buildVendorGroups } = require('../services/orderBuilder');
const { planRoute, feeForRoute, tooFar, hasPoint, maxSpreadKm } = require('../services/routing');
const { DELIVERY_FEE, BULLET_DISCOUNT, PAYMENT_METHODS } = require('../config/constants');
const { parseLatLng } = require('../utils/geo');
const { ApiError, asyncHandler } = require('../utils/helpers');

const code = () => crypto.randomBytes(3).toString('hex').toUpperCase();
const find = async (c) => { const o = await Order.findOne({ joinCode: String(c).toUpperCase(), type: 'bullet_train' }); if (!o) throw new ApiError(404, 'Group not found'); return o; };
// ---- distance rules -------------------------------------------------------------------------------------------
const r1 = (n) => Math.round(n * 10) / 10;
const storesOf = async (items) => {   // the stores (with map coordinates) behind a list of cart/order items
  const menu = await MenuItem.find({ _id: { $in: [...new Set(items.map((i) => String(i.menuItemId)))] } });
  const vs = await Vendor.find({ _id: { $in: [...new Set(menu.map((m) => String(m.vendorId)))] } });
  return vs.map((v) => ({ vendorId: v._id, name: v.name, lat: v.lat, lng: v.lng }));
};
const guardSpread = (stores) => {   // refuse stores that are too far apart for one rider to collect together
  const far = tooFar(stores);
  if (far) throw new ApiError(400, `${far.a.name} and ${far.b.name} are ${r1(far.km)} km apart. A Bullet Train needs every pickup within ${maxSpreadKm()} km of the others, so one rider can collect everything while it is still hot. Choose closer restaurants or order separately.`);
};
const checkFits = async (user, existing = []) => {   // run BEFORE the cart is taken, so a refused cart stays intact
  const cart = await Cart.findOne({ userId: user._id });
  if (cart && cart.items.length) guardSpread(await storesOf([...existing, ...cart.items]));
};
const isLeader = (o, u) => String(o.customerId) === String(u._id);
const takeCart = async (user) => {
  const cart = await Cart.findOne({ userId: user._id });
  if (!cart || !cart.items.length) throw new ApiError(400, 'Add items to your cart first');
  const items = cart.items.map((i) => ({ menuItemId: i.menuItemId, name: i.name, price: i.price, quantity: i.quantity, lineTotal: i.price * i.quantity }));
  const snapshot = cart.items.toObject(); cart.items = []; await cart.save();
  return { items, subtotal: items.reduce((s, i) => s + i.lineTotal, 0), snapshot };
};
const giveBack = async (userId, items) => {
  const cart = (await Cart.findOne({ userId })) || new Cart({ userId, items: [] });
  const Menu = require('../models/MenuItem'); const Vendor = require('../models/Vendor');
  for (const it of items) {
    const m = await Menu.findById(it.menuItemId); if (!m) continue;
    const v = await Vendor.findById(m.vendorId);
    const l = cart.items.find((c) => String(c.menuItemId) === String(m._id));
    if (l) l.quantity += it.quantity; else cart.items.push({ menuItemId: m._id, vendorId: m.vendorId, vendorName: v && v.name, name: m.name, price: m.price, quantity: it.quantity });
  }
  await cart.save();
};

// leader opens a group; their current cart becomes their share
exports.create = asyncHandler(async (req, res) => {
  const { deliveryAddress, groupName } = req.body;
  if (!deliveryAddress) throw new ApiError(400, 'Delivery address required');
  await checkFits(req.user);
  const { items, subtotal } = await takeCart(req.user);
  const o = await Order.create({ customerId: req.user._id, type: 'bullet_train', status: 'Open', deliveryAddress, deliveryLocation: parseLatLng(req.body.deliveryLocation), groupName: groupName || `${req.user.name}'s Bullet Train`, joinCode: code(), participants: [{ userId: req.user._id, name: req.user.name, items, subtotal }] });
  res.status(201).json(o);
});
exports.join = asyncHandler(async (req, res) => {
  const o = await find(req.params.code);
  if (o.status !== 'Open') throw new ApiError(400, 'This group is closed');
  if (o.participants.some((p) => String(p.userId) === String(req.user._id))) throw new ApiError(400, 'Already in this group');
  await checkFits(req.user, o.participants.flatMap((p) => p.items));
  const { items, subtotal } = await takeCart(req.user);
  o.participants.push({ userId: req.user._id, name: req.user.name, items, subtotal }); await o.save(); res.json(o);
});
exports.leave = asyncHandler(async (req, res) => {
  const o = await find(req.params.code);
  if (o.status !== 'Open') throw new ApiError(400, 'This group is closed');
  if (isLeader(o, req.user)) throw new ApiError(400, 'Leader must cancel the group instead');
  const p = o.participants.find((x) => String(x.userId) === String(req.user._id));
  if (!p) throw new ApiError(404, 'You are not in this group');
  await giveBack(req.user._id, p.items);
  o.participants = o.participants.filter((x) => x !== p); await o.save(); res.json({ message: 'Left group' });
});
exports.get = asyncHandler(async (req, res) => res.json(await find(req.params.code)));
exports.mine = asyncHandler(async (req, res) => res.json(await Order.find({ type: 'bullet_train', status: 'Open', 'participants.userId': req.user._id })));

// leader confirms: items of ALL friends merge into ONE order, ONE rider, ONE address, discounted delivery
exports.confirm = asyncHandler(async (req, res) => {
  const o = await find(req.params.code);
  if (!isLeader(o, req.user)) throw new ApiError(403, 'Only the group leader can confirm');
  if (o.status !== 'Open') throw new ApiError(400, 'Group already confirmed or closed');
  if (o.participants.length < 2) throw new ApiError(400, 'A Bullet Train needs at least 2 people');
  if (req.body.paymentMethod) { if (!PAYMENT_METHODS.includes(req.body.paymentMethod)) throw new ApiError(400, 'Invalid payment method'); o.paymentMethod = req.body.paymentMethod; }
  const raw = o.participants.flatMap((p) => p.items.map((i) => ({ menuItemId: i.menuItemId, quantity: i.quantity, name: i.name })));
  o.vendorGroups = await buildVendorGroups(raw, 'Received');
  o.subtotal = o.vendorGroups.reduce((s, g) => s + g.subtotal, 0);
  const stores = (await Vendor.find({ _id: { $in: o.vendorGroups.map((g) => g.vendorId) } })).map((v) => ({ vendorId: v._id, name: v.name, lat: v.lat, lng: v.lng }));
  guardSpread(stores);
  const plan = stores.length && stores.every(hasPoint) ? planRoute(stores, o.deliveryLocation && o.deliveryLocation.lat != null ? o.deliveryLocation : null) : null;
  const baseFee = plan ? feeForRoute(plan.totalKm) : DELIVERY_FEE;   // longer route, higher fee; then the group discount
  o.route = plan || undefined;
  o.deliveryDiscount = Math.round(baseFee * BULLET_DISCOUNT);
  o.deliveryFee = baseFee - o.deliveryDiscount;
  o.total = o.subtotal + o.deliveryFee;
  const share = Math.round(o.deliveryFee / o.participants.length);
  o.participants.forEach((p) => { p.deliveryShare = share; });
  o.status = 'Received'; o.refreshStatus(); await o.save(); res.json(o);
});
exports.cancel = asyncHandler(async (req, res) => {
  const o = await find(req.params.code);
  if (!isLeader(o, req.user)) throw new ApiError(403, 'Only the leader can cancel');
  if (o.status !== 'Open') throw new ApiError(400, 'Group already confirmed');
  for (const p of o.participants) await giveBack(p.userId, p.items);
  o.status = 'Cancelled'; o.joinCode = undefined; await o.save(); res.json({ message: 'Group cancelled; items returned to carts' });
});

// live preview while the group is still forming: pickup order, route length, rider time and the delivery fee
exports.preview = asyncHandler(async (req, res) => {
  const o = await find(req.params.code);
  if (!o.participants.some((p) => String(p.userId) === String(req.user._id))) throw new ApiError(403, 'You are not in this group');
  const stores = await storesOf(o.participants.flatMap((p) => p.items));
  const missing = stores.filter((s) => !hasPoint(s)).map((s) => s.name);
  const plan = planRoute(stores, o.deliveryLocation && o.deliveryLocation.lat != null ? o.deliveryLocation : null);
  const complete = stores.length > 0 && !missing.length;
  const baseFee = plan && complete ? feeForRoute(plan.totalKm) : DELIVERY_FEE;
  const discount = Math.round(baseFee * BULLET_DISCOUNT); const fee = baseFee - discount;
  res.json({
    distanceChecked: complete, missingLocations: missing, maxSpreadKm: maxSpreadKm(), route: plan,
    withinLimit: plan ? plan.spreadKm <= maxSpreadKm() : null,
    baseFee, discount, fee, perPerson: o.participants.length ? Math.round(fee / o.participants.length) : fee,
  });
});
