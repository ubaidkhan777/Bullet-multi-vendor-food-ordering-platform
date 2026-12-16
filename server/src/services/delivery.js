const User = require('../models/User');
const Order = require('../models/Order');

// least-busy available rider
exports.pickRider = async () => {
  const riders = await User.find({ role: 'delivery', isActive: true, isAvailable: true });
  if (!riders.length) return null;
  const busy = await Order.aggregate([
    { $match: { status: { $in: ['Served', 'Out for Delivery'] }, 'delivery.riderId': { $in: riders.map((r) => r._id) } } },
    { $group: { _id: '$delivery.riderId', n: { $sum: 1 } } }]);
  const load = new Map(busy.map((b) => [String(b._id), b.n]));
  return riders.sort((a, b) => (load.get(String(a._id)) || 0) - (load.get(String(b._id)) || 0))[0];
};
exports.assign = (order, rider) => {
  order.delivery = { ...(order.delivery ? order.delivery.toObject() : {}), riderId: rider._id, assignedAt: new Date() };
};
exports.autoAssign = async (order) => {
  if (order.delivery && order.delivery.riderId) return;
  const rider = await exports.pickRider();
  if (rider) exports.assign(order, rider);
};
