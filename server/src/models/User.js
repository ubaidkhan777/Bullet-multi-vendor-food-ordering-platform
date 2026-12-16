const { Schema, model } = require('mongoose');
const password = require('../utils/password');
const userSchema = new Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, match: [/^\S+@\S+\.\S+$/, 'Invalid email'] },
  phone: { type: String, trim: true, match: [/^[0-9+\-\s]{7,15}$/, 'Invalid phone number'] },
  password: { type: String, required: true, minlength: 6, select: false },
  role: { type: String, enum: ['customer', 'delivery', 'admin'], default: 'customer' },
  address: { type: String, trim: true, maxlength: 200 },
  location: { lat: { type: Number, min: -90, max: 90 }, lng: { type: Number, min: -180, max: 180 } },   // default delivery pin
  isActive: { type: Boolean, default: true },
  isAvailable: { type: Boolean, default: true }, // riders only
}, { timestamps: true });
userSchema.plugin(password);
module.exports = model('User', userSchema);
