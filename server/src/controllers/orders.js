const Order = require('../models/Order');
const Cart = require('../models/Cart');
const { buildVendorGroups } = require('../services/orderBuilder');
const { autoAssign } = require('../services/delivery');
const { recordPayment } = require('../services/payment');
const { DELIVERY_FEE, STAGES, PREORDER_MIN_LEAD_MIN, PAYMENT_METHODS } = require('../config/constants');
const { parseLatLng } = require('../utils/geo');
const { ApiError, asyncHandler } = require('../utils/helpers');

const mine = (uid) => ({ $or: [{ customerId: uid }, { 'participants.userId': uid }] });

// ORDER PLACEMENT: one checkout -> one order, vendor-grouped items, one delivery
exports.checkout = asyncHandler(async (req, res) => {
  const { type = 'instant', clearingTime, deliveryAddress, notes, paymentMethod = 'cash' } = req.body;
  if (!['instant', 'preorder'].includes(type)) throw new ApiError(400, 'Use /bullet-train for group orders');
  if (!PAYMENT_METHODS.includes(paymentMethod)) throw new ApiError(400, 'Invalid payment method');
  const fulfilment = req.body.fulfilment === 'pickup' ? 'pickup' : 'delivery';
  if (fulfilment === 'pickup' && type !== 'preorder') throw new ApiError(400, 'Pickup is available for pre-orders only');
  if (fulfilment === 'delivery' && !deliveryAddress) throw new ApiError(400, 'Delivery address required');
  const deliveryLocation = fulfilment === 'delivery' ? parseLatLng(req.body.deliveryLocation) : undefined;
  let when;
  if (type === 'preorder') {
    when = new Date(clearingTime);
    if (isNaN(when)) throw new ApiError(400, 'Valid clearing time required for pre-orders');
    if (when < new Date(Date.now() + PREORDER_MIN_LEAD_MIN * 60000)) throw new ApiError(400, `Pre-orders must be at least ${PREORDER_MIN_LEAD_MIN} minutes ahead`);
  }
  const cart = await Cart.findOne({ userId: req.user._id });
  if (!cart || !cart.items.length) throw new ApiError(400, 'Your cart is empty');
  const groups = await buildVendorGroups(cart.items.map((i) => ({ menuItemId: i.menuItemId, quantity: i.quantity, name: i.name })), type === 'preorder' ? 'Scheduled' : 'Received');
  if (fulfilment === 'pickup' && groups.length !== 1) throw new ApiError(400, 'Pickup works with one vendor at a time. Remove the other vendors\' items, or choose delivery.');
  const subtotal = groups.reduce((s, g) => s + g.subtotal, 0);
  const fee = fulfilment === 'pickup' ? 0 : DELIVERY_FEE;   // collected at the counter: no rider, no delivery fee
  const order = new Order({ customerId: req.user._id, type, fulfilment, clearingTime: when, vendorGroups: groups, deliveryAddress: fulfilment === 'pickup' ? `Pickup at ${groups[0].vendorName}` : deliveryAddress, deliveryLocation, notes, paymentMethod, subtotal, deliveryFee: fee, total: subtotal + fee });
  order.refreshStatus(); await order.save();
  cart.items = []; await cart.save();
  res.status(201).json(order);
});

exports.myOrders = asyncHandler(async (req, res) => res.json(await Order.find(mine(req.user._id)).sort('-createdAt').populate('delivery.riderId', 'name phone')));

exports.getOne = asyncHandler(async (req, res) => {
  const o = await Order.findById(req.params.id).populate('delivery.riderId', 'name phone').populate('customerId', 'name phone');
  if (!o) throw new ApiError(404, 'Order not found');
  const uid = String(req.user._id), cust = String(o.customerId._id || o.customerId);
  const ok = req.role === 'admin' || cust === uid || o.participants.some((p) => String(p.userId) === uid)
    || (req.role === 'delivery' && o.delivery.riderId && String(o.delivery.riderId._id) === uid)
    || (req.vendorId && o.vendorGroups.some((g) => String(g.vendorId) === req.vendorId));
  if (!ok) throw new ApiError(403, 'Not your order');
  const obj = o.toObject();
  if (req.vendorId) obj.vendorGroups = obj.vendorGroups.filter((g) => String(g.vendorId) === req.vendorId);
  res.json(obj);
});

exports.cancel = asyncHandler(async (req, res) => {
  const o = await Order.findOne({ _id: req.params.id, customerId: req.user._id });
  if (!o) throw new ApiError(404, 'Order not found');
  if (!['Scheduled', 'Received', 'Open'].includes(o.status)) throw new ApiError(400, `Cannot cancel an order that is ${o.status}`);
  o.status = 'Cancelled'; await o.save(); res.json(o);
});

// ORDER PROCESSING & TRACKING (vendor staff) — each vendor sees/updates only its own group
const view = (o, vid) => { const x = o.toObject(); x.vendorGroups = x.vendorGroups.filter((g) => String(g.vendorId) === vid); return x; };
exports.vendorOrders = asyncHandler(async (req, res) => {
  const q = { 'vendorGroups.vendorId': req.vendorId, status: { $ne: 'Open' } };
  if (req.query.type) q.type = req.query.type;
  const list = await Order.find(q).sort('-createdAt').limit(200).populate('customerId', 'name phone');
  let out = list.map((o) => view(o, req.vendorId));
  if (req.query.status) out = out.filter((o) => o.vendorGroups[0].status === req.query.status);
  res.json(out);
});
// dedicated upcoming pre-order view
exports.vendorPreorders = asyncHandler(async (req, res) => {
  const list = await Order.find({ type: 'preorder', status: { $in: ['Scheduled', 'Received', 'Preparing', 'Ready'] }, 'vendorGroups.vendorId': req.vendorId }).sort('clearingTime').populate('customerId', 'name phone');
  res.json(list.map((o) => view(o, req.vendorId)));
});
exports.vendorUpdateStatus = asyncHandler(async (req, res) => {
  const o = await Order.findOne({ _id: req.params.id, 'vendorGroups.vendorId': req.vendorId });
  if (!o) throw new ApiError(404, 'Order not found');
  if (['Cancelled', 'Open', 'Out for Delivery', 'Delivered', 'Collected'].includes(o.status)) throw new ApiError(400, `Order is ${o.status}`);
  const g = o.vendorGroups.find((x) => String(x.vendorId) === req.vendorId);
  const next = g.status === 'Scheduled' ? 'Received' : STAGES[STAGES.indexOf(g.status) + 1];
  if (!next || req.body.status !== next) throw new ApiError(400, next ? `Next status must be "${next}"` : 'Already served');
  g.status = next; g.statusHistory.push({ status: next });
  o.refreshStatus();
  if (o.fulfilment !== 'pickup' && o.vendorGroups.every((x) => x.status === 'Served')) await autoAssign(o); // rider assigned after served (pickup orders have no rider)
  await o.save(); res.json(view(o, req.vendorId));
});
// pickup pre-orders: the customer collects at the counter, staff close the order and the payment is recorded
exports.vendorCollect = asyncHandler(async (req, res) => {
  const o = await Order.findOne({ _id: req.params.id, 'vendorGroups.vendorId': req.vendorId });
  if (!o) throw new ApiError(404, 'Order not found');
  if (o.fulfilment !== 'pickup') throw new ApiError(400, 'Only pickup orders are collected at the counter');
  if (o.status !== 'Served') throw new ApiError(400, 'The order must be Served before it can be collected');
  o.collectedAt = new Date(); o.refreshStatus(); await o.save(); await recordPayment(o);
  res.json(view(o, req.vendorId));
});
