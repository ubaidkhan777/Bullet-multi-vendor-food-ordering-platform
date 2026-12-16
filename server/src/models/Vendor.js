const { Schema, model } = require('mongoose');
const vendorSchema = new Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  type: { type: String, enum: ['cafe', 'restaurant'], default: 'cafe' },
  description: { type: String, trim: true, maxlength: 500 },
  address: { type: String, trim: true, maxlength: 200 },
  phone: { type: String, trim: true },
  lat: { type: Number, min: -90, max: 90 },    // store location (Leaflet map)
  lng: { type: Number, min: -180, max: 180 },
  logo: { type: String, default: '' },   // /uploads/<uuid>.<ext>
  cover: { type: String, default: '' },
  ownerId: { type: Schema.Types.ObjectId, ref: 'Staff' },
  status: { type: String, enum: ['pending', 'approved', 'rejected', 'suspended'], default: 'pending', index: true },
  isOpen: { type: Boolean, default: true },
}, { timestamps: true });
module.exports = model('Vendor', vendorSchema);
