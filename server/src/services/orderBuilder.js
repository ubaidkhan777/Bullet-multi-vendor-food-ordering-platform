const MenuItem = require('../models/MenuItem');
const Vendor = require('../models/Vendor');
const { ApiError } = require('../utils/helpers');

// rawItems: [{menuItemId, quantity, name?}] -> vendor-grouped embedded items using CURRENT db prices
exports.buildVendorGroups = async (rawItems, initialStatus) => {
  if (!rawItems.length) throw new ApiError(400, 'No items to order');
  const menu = await MenuItem.find({ _id: { $in: rawItems.map((i) => i.menuItemId) } });
  const byId = new Map(menu.map((m) => [String(m._id), m]));
  const vendors = await Vendor.find({ _id: { $in: [...new Set(menu.map((m) => String(m.vendorId)))] } });
  const vById = new Map(vendors.map((v) => [String(v._id), v]));
  const groups = new Map();
  for (const it of rawItems) {
    const m = byId.get(String(it.menuItemId));
    if (!m || !m.available) throw new ApiError(400, `"${it.name || 'An item'}" is no longer available`);
    const v = vById.get(String(m.vendorId));
    if (!v || v.status !== 'approved' || !v.isOpen) throw new ApiError(400, `${v ? v.name : 'A vendor'} is not accepting orders right now`);
    const key = String(m.vendorId);
    if (!groups.has(key)) groups.set(key, { vendorId: m.vendorId, vendorName: v.name, items: [], subtotal: 0, status: initialStatus, statusHistory: [{ status: initialStatus }] });
    const g = groups.get(key); const line = m.price * it.quantity;
    g.items.push({ menuItemId: m._id, name: m.name, price: m.price, quantity: it.quantity, lineTotal: line });
    g.subtotal += line;
    g.prepMinutes = Math.max(g.prepMinutes || 0, m.prepMinutes || 15);   // dishes in one kitchen cook side by side
  }
  return [...groups.values()];
};
