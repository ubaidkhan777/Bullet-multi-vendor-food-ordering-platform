const { Schema, model } = require('mongoose');
const categorySchema = new Schema({
  vendorId: { type: Schema.Types.ObjectId, ref: 'Vendor', required: true },
  name: { type: String, required: true, trim: true, maxlength: 50 },
}, { timestamps: true });
categorySchema.index({ vendorId: 1, name: 1 }, { unique: true });
module.exports = model('Category', categorySchema);
