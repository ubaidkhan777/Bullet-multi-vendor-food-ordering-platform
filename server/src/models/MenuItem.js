const { Schema, model } = require('mongoose');
const reviewSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  userName: String,
  rating: { type: Number, required: true, min: 1, max: 5 },
  comment: { type: String, maxlength: 400 },
  photos: { type: [String], default: [], validate: [(a) => a.length <= 3, 'At most 3 photos per review'] },
  createdAt: { type: Date, default: Date.now },
}, { _id: false });
const menuItemSchema = new Schema({
  vendorId: { type: Schema.Types.ObjectId, ref: 'Vendor', required: true },
  categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, trim: true, maxlength: 300 },
  price: { type: Number, required: true, min: [1, 'Price must be positive'] },
  available: { type: Boolean, default: true },
  prepMinutes: { type: Number, default: 15, min: 1, max: 180 },
  image: { type: String, default: '' },
  reviews: [reviewSchema],
  avgRating: { type: Number, default: 0 },
  ratingCount: { type: Number, default: 0 },
}, { timestamps: true });
menuItemSchema.methods.recalc = function recalc() {
  this.ratingCount = this.reviews.length;
  this.avgRating = this.reviews.length ? Math.round((this.reviews.reduce((s, r) => s + r.rating, 0) / this.reviews.length) * 10) / 10 : 0;
};
menuItemSchema.index({ vendorId: 1, categoryId: 1 });
module.exports = model('MenuItem', menuItemSchema);
