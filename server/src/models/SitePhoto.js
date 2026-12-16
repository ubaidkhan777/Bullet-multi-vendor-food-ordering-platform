const { Schema, model } = require('mongoose');

// Pictures the admin chooses for fixed spots on the public site (landing hero, category buttons, promo cards)
const SLOTS = ['hero-1', 'hero-2', 'hero-3', 'hero-4', 'hero-5', 'hero-6',
  'cat-all', 'cat-cafes', 'cat-restaurants', 'promo-order', 'promo-schedule', 'promo-train'];
const sitePhotoSchema = new Schema({
  slot: { type: String, enum: SLOTS, required: true, unique: true },
  image: { type: String, required: true },   // /uploads/<uuid>.<ext>
}, { timestamps: true });
module.exports = model('SitePhoto', sitePhotoSchema);
module.exports.SLOTS = SLOTS;
