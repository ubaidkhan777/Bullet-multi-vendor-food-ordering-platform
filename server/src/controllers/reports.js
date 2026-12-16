const mongoose = require('mongoose');
const Order = require('../models/Order');
const { ApiError, asyncHandler } = require('../utils/helpers');

// per-vendor aggregation reports (uses the compound index on vendorGroups.vendorId + status)
exports.vendorReport = asyncHandler(async (req, res) => {
  const vid = req.role === 'admin' ? req.query.vendorId : req.vendorId;
  if (!vid) throw new ApiError(400, 'vendorId required');
  const V = new mongoose.Types.ObjectId(vid);
  const base = [{ $match: { 'vendorGroups.vendorId': V, status: { $nin: ['Cancelled', 'Open'] } } }, { $unwind: '$vendorGroups' }, { $match: { 'vendorGroups.vendorId': V } }];
  const since = new Date(); since.setMonth(since.getMonth() - 11, 1); since.setHours(0, 0, 0, 0);

  const [monthly, topItems, byStatus, bt] = await Promise.all([
    Order.aggregate([...base, { $match: { createdAt: { $gte: since } } },
      { $group: { _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } }, sales: { $sum: '$vendorGroups.subtotal' }, orders: { $sum: 1 } } },
      { $sort: { '_id.y': 1, '_id.m': 1 } }]),
    Order.aggregate([...base, { $unwind: '$vendorGroups.items' },
      { $group: { _id: '$vendorGroups.items.name', quantity: { $sum: '$vendorGroups.items.quantity' }, revenue: { $sum: '$vendorGroups.items.lineTotal' } } },
      { $sort: { quantity: -1 } }, { $limit: 10 }]),
    Order.aggregate([{ $match: { 'vendorGroups.vendorId': V } }, { $unwind: '$vendorGroups' }, { $match: { 'vendorGroups.vendorId': V } },
      { $group: { _id: '$vendorGroups.status', count: { $sum: 1 } } }]),
    Order.aggregate([...base, { $match: { type: 'bullet_train' } },
      { $group: { _id: null, groupOrders: { $sum: 1 }, revenue: { $sum: '$vendorGroups.subtotal' }, avgParticipants: { $avg: { $size: '$participants' } } } }]),
  ]);
  const monthlySales = monthly.map((r) => ({ month: `${r._id.y}-${String(r._id.m).padStart(2, '0')}`, sales: r.sales, orders: r.orders }));
  const trend = monthlySales.map((r, i) => ({ ...r, change: i && monthlySales[i - 1].sales ? Math.round(((r.sales - monthlySales[i - 1].sales) / monthlySales[i - 1].sales) * 1000) / 10 : null }));
  res.json({
    monthlySales, trend,
    frequentItems: topItems.map((t) => ({ name: t._id, quantity: t.quantity, revenue: t.revenue })),
    ordersByStatus: byStatus.map((s) => ({ status: s._id, count: s.count })),
    bulletTrain: bt[0] ? { groupOrders: bt[0].groupOrders, revenue: bt[0].revenue, avgParticipants: Math.round(bt[0].avgParticipants * 10) / 10 } : { groupOrders: 0, revenue: 0, avgParticipants: 0 },
  });
});
