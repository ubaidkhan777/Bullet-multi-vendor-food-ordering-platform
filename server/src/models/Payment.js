const { Schema, model } = require('mongoose');
const { PAYMENT_METHODS } = require('../config/constants');
const paymentSchema = new Schema({
  orderId: { type: Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
  customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  method: { type: String, enum: PAYMENT_METHODS, required: true },
  amount: { type: Number, required: true, min: 0 },
  status: { type: String, enum: ['Pending', 'Paid', 'Failed', 'Refunded'], default: 'Paid' },
  paidAt: { type: Date, default: Date.now },
}, { timestamps: true });
module.exports = model('Payment', paymentSchema);
