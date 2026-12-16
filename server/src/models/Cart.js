const { Schema, model } = require('mongoose');
const cartItem = new Schema({
  menuItemId: { type: Schema.Types.ObjectId, ref: 'MenuItem', required: true },
  vendorId: { type: Schema.Types.ObjectId, ref: 'Vendor', required: true },
  vendorName: String,
  name: String,
  price: Number,
  quantity: { type: Number, required: true, min: 1, max: 50 },
}, { _id: false });
const cartSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  items: [cartItem],
}, { timestamps: true });
module.exports = model('Cart', cartSchema);
