const User = require('../models/User');
const Order = require('../models/Order');
const { DISPATCH_TRAVEL_MIN, RIDER_ACTIVE_STATUSES } = require('../config/constants');

// least-busy available rider
exports.pickRider = async () => {
  const riders = await User.find({ role: 'delivery', isActive: true, isAvailable: true });
  if (!riders.length) return null;
  const busy = await Order.aggregate([
    { $match: { status: { $in: RIDER_ACTIVE_STATUSES }, 'delivery.riderId': { $in: riders.map((r) => r._id) } } },
    { $group: { _id: '$delivery.riderId', n: { $sum: 1 } } }]);
  const load = new Map(busy.map((b) => [String(b._id), b.n]));
  return riders.sort((a, b) => (load.get(String(a._id)) || 0) - (load.get(String(b._id)) || 0))[0];
};
exports.assign = (order, rider) => {
  order.delivery = { ...(order.delivery ? order.delivery.toObject() : {}), riderId: rider._id, assignedAt: new Date() };
};
// true once a rider should be on the way: everything served, or the slowest kitchen is nearly ready
exports.isDue = (order, now = Date.now()) => {
  if (order.fulfilment === 'pickup') return false;
  const groups = order.vendorGroups;
  if (!groups.length) return false;
  if (groups.every((g) => g.status === 'Served')) return true;
  // wait until every kitchen has started, otherwise the slowest time is unknown
  if (!groups.every((g) => ['Preparing', 'Ready', 'Served'].includes(g.status) && g.readyAt)) return false;
  const slowest = Math.max(...groups.map((g) => new Date(g.readyAt).getTime()));
  return now >= slowest - DISPATCH_TRAVEL_MIN * 60000;
};
exports.autoAssign = async (order) => {
  if ((order.delivery && order.delivery.riderId) || !exports.isDue(order)) return;
  const rider = await exports.pickRider();
  if (!rider) return;   // the scheduler tries again in a minute
  // conditional write, so two callers can't both assign
  await Order.updateOne(
    { _id: order._id, 'delivery.riderId': null, status: { $in: RIDER_ACTIVE_STATUSES } },
    { $set: { 'delivery.riderId': rider._id, 'delivery.assignedAt': new Date() } });
};
exports.dispatchDue = async () => {
  const waiting = await Order.find({ status: { $in: ['Received', 'Preparing', 'Ready', 'Served'] }, fulfilment: { $ne: 'pickup' }, 'delivery.riderId': null }).sort('createdAt');
  for (const o of waiting) await exports.autoAssign(o);
};
