const Order = require('../models/Order');
const User = require('../models/User');
const { pickRider, assign } = require('../services/delivery');
const { RIDER_ACTIVE_STATUSES } = require('../config/constants');
const { recordPayment } = require('../services/payment');
const { ApiError, asyncHandler } = require('../utils/helpers');
const { parseLatLng } = require('../utils/geo');

exports.riders = asyncHandler(async (req, res) => {
  const riders = await User.find({ role: 'delivery', isActive: true }).select('name phone isAvailable');
  const busy = await Order.aggregate([{ $match: { status: { $in: RIDER_ACTIVE_STATUSES }, 'delivery.riderId': { $ne: null } } }, { $group: { _id: '$delivery.riderId', n: { $sum: 1 } } }]);
  const m = new Map(busy.map((b) => [String(b._id), b.n]));
  res.json(riders.map((r) => ({ ...r.toObject(), activeDeliveries: m.get(String(r._id)) || 0 })));
});
// served orders needing a rider (admin: all; vendor: those involving it)
exports.pending = asyncHandler(async (req, res) => {
  const q = { status: 'Served', fulfilment: { $ne: 'pickup' }, 'delivery.riderId': { $exists: false } };
  if (req.vendorId) q['vendorGroups.vendorId'] = req.vendorId;
  res.json(await Order.find(q).sort('createdAt'));
});
exports.assignRider = asyncHandler(async (req, res) => {
  const o = await Order.findById(req.params.orderId);
  if (!o) throw new ApiError(404, 'Order not found');
  if (req.vendorId && !o.vendorGroups.some((g) => String(g.vendorId) === req.vendorId)) throw new ApiError(403, 'Not your order');
  if (o.fulfilment === 'pickup') throw new ApiError(400, 'Pickup orders are collected at the counter and need no rider');
  if (o.status !== 'Served') throw new ApiError(400, 'Rider can be assigned only after all vendors have served the order');
  if (o.delivery.pickedUpAt) throw new ApiError(400, 'Already picked up');
  const rider = req.body.riderId ? await User.findOne({ _id: req.body.riderId, role: 'delivery', isActive: true }) : await pickRider();
  if (!rider) throw new ApiError(400, 'No rider available');
  assign(o, rider); await o.save(); res.json(o);
});
exports.myDeliveries = asyncHandler(async (req, res) => {
  const q = { 'delivery.riderId': req.user._id };
  q.status = req.query.history ? 'Delivered' : { $in: RIDER_ACTIVE_STATUSES };
  res.json(await Order.find(q).sort('-updatedAt').populate('customerId', 'name phone'));
});
const mineOrder = async (req) => {
  const o = await Order.findOne({ _id: req.params.orderId, 'delivery.riderId': req.user._id });
  if (!o) throw new ApiError(404, 'Delivery not found'); return o;
};
exports.pickup = asyncHandler(async (req, res) => {
  const o = await mineOrder(req);
  if (o.status !== 'Served') throw new ApiError(400, `Order is ${o.status}`);
  o.delivery.pickedUpAt = new Date(); o.refreshStatus(); await o.save(); res.json(o);
});
exports.deliver = asyncHandler(async (req, res) => {
  const o = await mineOrder(req);
  if (o.status !== 'Out for Delivery') throw new ApiError(400, 'Pick up the order first');
  o.delivery.deliveredAt = new Date(); o.delivery.riderLocation = undefined; o.refreshStatus(); await o.save();
  await recordPayment(o); res.json(o);
});
exports.availability = asyncHandler(async (req, res) => { req.user.isAvailable = !!req.body.isAvailable; await req.user.save(); res.json({ isAvailable: req.user.isAvailable }); });
// the rider app posts its position every few seconds while on a job; customers see it on the map
exports.location = asyncHandler(async (req, res) => {
  const p = parseLatLng({ lat: req.body.lat, lng: req.body.lng });
  if (!p) throw new ApiError(400, 'lat and lng are required');
  const r = await Order.updateMany({ 'delivery.riderId': req.user._id, status: { $in: RIDER_ACTIVE_STATUSES } }, { $set: { 'delivery.riderLocation': { ...p, at: new Date() } } });
  res.json({ updated: r.modifiedCount });
});
