const Cart = require('../models/Cart');
const MenuItem = require('../models/MenuItem');
const Vendor = require('../models/Vendor');
const { ApiError, asyncHandler } = require('../utils/helpers');

const getCart = async (userId) => (await Cart.findOne({ userId })) || (await Cart.create({ userId, items: [] }));
exports.get = asyncHandler(async (req, res) => res.json(await getCart(req.user._id)));

exports.add = asyncHandler(async (req, res) => {
  const qty = Number(req.body.quantity || 1);
  const m = await MenuItem.findById(req.body.menuItemId);
  if (!m || !m.available) throw new ApiError(400, 'Item unavailable');
  const v = await Vendor.findById(m.vendorId);
  if (!v || v.status !== 'approved' || !v.isOpen) throw new ApiError(400, 'Vendor is not accepting orders');
  const cart = await getCart(req.user._id);
  const line = cart.items.find((i) => String(i.menuItemId) === String(m._id));
  if (line) line.quantity += qty;
  else cart.items.push({ menuItemId: m._id, vendorId: m.vendorId, vendorName: v.name, name: m.name, price: m.price, quantity: qty });
  await cart.save(); res.json(cart);
});
exports.setQty = asyncHandler(async (req, res) => {
  const cart = await getCart(req.user._id);
  const line = cart.items.find((i) => String(i.menuItemId) === req.params.menuItemId);
  if (!line) throw new ApiError(404, 'Not in cart');
  const q = Number(req.body.quantity);
  if (q <= 0) cart.items = cart.items.filter((i) => i !== line); else line.quantity = q;
  await cart.save(); res.json(cart);
});
exports.remove = asyncHandler(async (req, res) => {
  const cart = await getCart(req.user._id);
  cart.items = cart.items.filter((i) => String(i.menuItemId) !== req.params.menuItemId);
  await cart.save(); res.json(cart);
});
exports.clear = asyncHandler(async (req, res) => { const c = await getCart(req.user._id); c.items = []; await c.save(); res.json(c); });
