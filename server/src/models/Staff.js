const { Schema, model } = require('mongoose');
const password = require('../utils/password');
const staffSchema = new Schema({
  vendorId: { type: Schema.Types.ObjectId, ref: 'Vendor', required: true, index: true },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: [/^\S+@\S+\.\S+$/, 'Invalid email'] },
  password: { type: String, required: true, minlength: 6, select: false },
  role: { type: String, enum: ['owner', 'staff'], default: 'staff' },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });
staffSchema.plugin(password);
module.exports = model('Staff', staffSchema);
