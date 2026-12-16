const Payment = require('../models/Payment');
const Order = require('../models/Order');
const { ApiError, asyncHandler } = require('../utils/helpers');
exports.mine = asyncHandler(async (req, res) => res.json(await Payment.find({ customerId: req.user._id }).sort('-paidAt').populate('orderId', 'type total status')));
exports.all = asyncHandler(async (req, res) => res.json(await Payment.find().sort('-paidAt').limit(300).populate('customerId', 'name email')));
// vendor view: payments for orders it took part in (shows the vendor's own share)
exports.vendor = asyncHandler(async (req, res) => {
  const orders = await Order.find({ 'vendorGroups.vendorId': req.vendorId, status: { $in: ['Delivered', 'Collected'] } }).select('vendorGroups total');
  const share = new Map(orders.map((o) => [String(o._id), o.vendorGroups.find((g) => String(g.vendorId) === req.vendorId).subtotal]));
  const pays = await Payment.find({ orderId: { $in: [...share.keys()] } }).sort('-paidAt');
  res.json(pays.map((p) => ({ ...p.toObject(), vendorShare: share.get(String(p.orderId)) })));
});
exports.setStatus = asyncHandler(async (req, res) => {
  if (!['Pending', 'Paid', 'Failed', 'Refunded'].includes(req.body.status)) throw new ApiError(400, 'Invalid status');
  const p = await Payment.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
  if (!p) throw new ApiError(404, 'Payment not found'); res.json(p);
});
