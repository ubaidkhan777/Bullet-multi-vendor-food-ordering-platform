const Payment = require('../models/Payment');
// payment record is stored once an order is delivered
exports.recordPayment = async (order) => Payment.findOneAndUpdate(
  { orderId: order._id },
  { $setOnInsert: { orderId: order._id, customerId: order.customerId, method: order.paymentMethod, amount: order.total, status: 'Paid', paidAt: new Date() } },
  { upsert: true, new: true });
