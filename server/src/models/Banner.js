const { Schema, model } = require('mongoose');
// Homepage banners managed by the admin
const bannerSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 80 },
  subtitle: { type: String, trim: true, maxlength: 160 },
  image: { type: String, required: true },
  link: { type: String, trim: true, default: '', match: [/^(\/[^\s]*)?$/, 'Link must be an in-app path such as /vendors/123'] },
  active: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
}, { timestamps: true });
module.exports = model('Banner', bannerSchema);
