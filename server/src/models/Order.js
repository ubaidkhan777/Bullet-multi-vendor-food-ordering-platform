const { Schema, model } = require('mongoose');
const { ORDER_STATUSES, PAYMENT_METHODS } = require('../config/constants');

const orderItem = new Schema({
  menuItemId: { type: Schema.Types.ObjectId, ref: 'MenuItem' },
  name: String, price: Number, quantity: Number, lineTotal: Number,
}, { _id: false });

const vendorGroup = new Schema({
  vendorId: { type: Schema.Types.ObjectId, ref: 'Vendor', required: true },
  vendorName: String,
  items: [orderItem],
  subtotal: Number,
  prepMinutes: Number,   // longest dish in this kitchen's part
  readyAt: Date,   // kitchen's estimate, set at Preparing; actual time once Ready
  status: { type: String, enum: ['Scheduled', 'Received', 'Preparing', 'Ready', 'Served'], default: 'Received' },
  statusHistory: [new Schema({ status: String, at: { type: Date, default: Date.now } }, { _id: false })],
}, { _id: false });

const participant = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User' },
  name: String,
  items: [orderItem],
  subtotal: Number,
  deliveryShare: Number,
}, { _id: false });

const orderSchema = new Schema({
  customerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  type: { type: String, enum: ['instant', 'preorder', 'bullet_train'], default: 'instant' },
  status: { type: String, enum: ORDER_STATUSES, default: 'Received' },
  clearingTime: Date,                                  // pre-orders
  vendorGroups: [vendorGroup],                         // vendor-grouped items (embedded)
  fulfilment: { type: String, enum: ['delivery', 'pickup'], default: 'delivery' },   // pre-orders can be collected at the store
  deliveryAddress: { type: String, trim: true, required: true, maxlength: 200 },
  deliveryLocation: { lat: { type: Number, min: -90, max: 90 }, lng: { type: Number, min: -180, max: 180 } },   // pin dropped on the map
  notes: { type: String, maxlength: 300 },
  subtotal: { type: Number, default: 0 },
  deliveryFee: { type: Number, default: 0 },
  deliveryDiscount: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  paymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'cash' },
  // one delivery record per order (single rider, even for multi-vendor / bullet train)
  delivery: {
    riderId: { type: Schema.Types.ObjectId, ref: 'User' },
    assignedAt: Date, pickedUpAt: Date, deliveredAt: Date,
    riderLocation: { lat: Number, lng: Number, at: Date },   // live position, only while the job is active
  },
  collectedAt: Date,                                   // pickup orders: handed over at the counter
  // Bullet Train: the planned pickup sequence (shortest trip) and its length
  route: {
    totalKm: Number, spreadKm: Number, etaMin: Number,
    stops: [new Schema({ vendorId: { type: Schema.Types.ObjectId, ref: 'Vendor' }, name: String, lat: Number, lng: Number }, { _id: false })],
    legs: [new Schema({ from: String, to: String, km: Number }, { _id: false })],
  },
  // Bullet Train group ordering
  groupName: String,
  joinCode: { type: String, unique: true, sparse: true },
  participants: [participant],
}, { timestamps: true });

// compound index: per-vendor order status lookups + reports
orderSchema.index({ 'vendorGroups.vendorId': 1, 'vendorGroups.status': 1, createdAt: -1 });
orderSchema.index({ type: 1, clearingTime: 1 });
orderSchema.index({ 'delivery.riderId': 1, status: 1 });

const ORDER = ['Scheduled', 'Received', 'Preparing', 'Ready', 'Served'];
orderSchema.methods.refreshStatus = function () {
  if (['Cancelled', 'Open'].includes(this.status)) return;
  if (this.collectedAt) { this.status = 'Collected'; return; }
  if (this.delivery && this.delivery.deliveredAt) { this.status = 'Delivered'; return; }
  if (this.delivery && this.delivery.pickedUpAt) { this.status = 'Out for Delivery'; return; }
  if (!this.vendorGroups.length) return;
  this.status = ORDER[Math.min(...this.vendorGroups.map((g) => ORDER.indexOf(g.status)))];
};
module.exports = model('Order', orderSchema);
