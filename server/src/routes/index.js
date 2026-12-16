const r = require('express').Router();
const { protect, authorize, vendorOnly, approvedVendor } = require('../middleware/auth');
const auth = require('../controllers/auth');
const vendors = require('../controllers/vendors');
const menu = require('../controllers/menu');
const cart = require('../controllers/cart');
const orders = require('../controllers/orders');
const bt = require('../controllers/bulletTrain');
const delivery = require('../controllers/delivery');
const payments = require('../controllers/payments');
const admin = require('../controllers/admin');
const reports = require('../controllers/reports');
const banners = require('../controllers/banners');
const sitePhotos = require('../controllers/sitePhotos');
const uploads = require('../controllers/uploads');
const { single: imageUpload } = require('../middleware/upload');

const customer = authorize('customer');
const owner = authorize('vendor_owner');
const adminOnly = authorize('admin');

// 1. Auth
r.post('/auth/register', auth.register);
r.post('/auth/login', auth.login);
r.get('/auth/me', protect, auth.me);
r.patch('/auth/me', protect, auth.updateMe);

// Pictures: one endpoint; the returned /uploads/... URL is then saved on the item, vendor, review or banner
r.post('/uploads', protect, authorize('customer', 'vendor_owner', 'vendor_staff', 'admin'), ...imageUpload, uploads.create);
r.get('/banners', banners.listPublic);
r.get('/site-photos', sitePhotos.list);

// 2. Vendors (public browse + vendor self-management)
r.post('/vendors/register', vendors.register);
r.get('/vendors', vendors.list);
r.get('/vendors/me', protect, vendorOnly, vendors.getMine);
r.patch('/vendors/me', protect, owner, vendors.updateMine);
r.get('/vendors/me/staff', protect, owner, vendors.listStaff);
r.post('/vendors/me/staff', protect, owner, approvedVendor, vendors.addStaff);
r.patch('/vendors/me/staff/:id', protect, owner, vendors.updateStaff);
r.delete('/vendors/me/staff/:id', protect, owner, vendors.removeStaff);
r.get('/vendors/:id/menu', vendors.menu);

// 3. Menu & categories (vendor), reviews (customer)
const vm = [protect, vendorOnly, approvedVendor];
r.get('/menu/categories', ...vm, menu.listCategories);
r.post('/menu/categories', ...vm, menu.createCategory);
r.patch('/menu/categories/:id', ...vm, menu.updateCategory);
r.delete('/menu/categories/:id', ...vm, menu.deleteCategory);
r.get('/menu/items', ...vm, menu.listItems);
r.post('/menu/items', ...vm, menu.createItem);
r.patch('/menu/items/:id', ...vm, menu.updateItem);
r.delete('/menu/items/:id', ...vm, menu.deleteItem);
r.post('/menu/items/:id/reviews', protect, customer, menu.review);

// 8. Cart
r.get('/cart', protect, customer, cart.get);
r.post('/cart/items', protect, customer, cart.add);
r.patch('/cart/items/:menuItemId', protect, customer, cart.setQty);
r.delete('/cart/items/:menuItemId', protect, customer, cart.remove);
r.delete('/cart', protect, customer, cart.clear);

// 4/5/7. Orders: placement (instant + pre-order), tracking, processing
r.post('/orders/checkout', protect, customer, orders.checkout);
r.get('/orders/my', protect, customer, orders.myOrders);
r.get('/orders/vendor', ...vm, orders.vendorOrders);
r.get('/orders/vendor/preorders', ...vm, orders.vendorPreorders);
r.patch('/orders/vendor/:id/collect', ...vm, orders.vendorCollect);
r.patch('/orders/vendor/:id/status', ...vm, orders.vendorUpdateStatus);
r.post('/orders/:id/cancel', protect, customer, orders.cancel);
r.get('/orders/:id', protect, orders.getOne);

// 9. Bullet Train
r.post('/bullet-train', protect, customer, bt.create);
r.get('/bullet-train/mine', protect, customer, bt.mine);
r.get('/bullet-train/:code', protect, customer, bt.get);
r.get('/bullet-train/:code/preview', protect, customer, bt.preview);
r.post('/bullet-train/:code/join', protect, customer, bt.join);
r.post('/bullet-train/:code/leave', protect, customer, bt.leave);
r.post('/bullet-train/:code/confirm', protect, customer, bt.confirm);
r.delete('/bullet-train/:code', protect, customer, bt.cancel);

// 12. Delivery
r.get('/delivery/riders', protect, authorize('admin', 'vendor_owner', 'vendor_staff'), delivery.riders);
r.get('/delivery/pending', protect, authorize('admin', 'vendor_owner', 'vendor_staff'), delivery.pending);
r.post('/delivery/:orderId/assign', protect, authorize('admin', 'vendor_owner', 'vendor_staff'), delivery.assignRider);
r.get('/delivery/my', protect, authorize('delivery'), delivery.myDeliveries);
r.post('/delivery/location', protect, authorize('delivery'), delivery.location);
r.patch('/delivery/availability', protect, authorize('delivery'), delivery.availability);
r.patch('/delivery/:orderId/pickup', protect, authorize('delivery'), delivery.pickup);
r.patch('/delivery/:orderId/deliver', protect, authorize('delivery'), delivery.deliver);

// 6. Payments
r.get('/payments/my', protect, customer, payments.mine);
r.get('/payments/vendor', ...vm, payments.vendor);
r.get('/payments', protect, adminOnly, payments.all);
r.patch('/payments/:id', protect, adminOnly, payments.setStatus);

// 10. Admin
r.get('/admin/stats', protect, adminOnly, admin.stats);
r.get('/admin/vendors', protect, adminOnly, admin.vendors);
r.patch('/admin/vendors/:id/status', protect, adminOnly, admin.vendorStatus);
r.patch('/admin/vendors/:id/images', protect, adminOnly, admin.vendorImages);
r.put('/admin/site-photos/:slot', protect, adminOnly, sitePhotos.set);
r.get('/admin/banners', protect, adminOnly, banners.listAll);
r.post('/admin/banners', protect, adminOnly, banners.create);
r.patch('/admin/banners/:id', protect, adminOnly, banners.update);
r.delete('/admin/banners/:id', protect, adminOnly, banners.remove);
r.get('/admin/reviews', protect, adminOnly, admin.reviews);
r.delete('/admin/reviews/:itemId/:userId', protect, adminOnly, admin.deleteReview);
r.get('/admin/users', protect, adminOnly, admin.users);
r.post('/admin/users', protect, adminOnly, admin.createUser);
r.patch('/admin/users/:id', protect, adminOnly, admin.setUserActive);

// 11. Reporting & aggregation
r.get('/reports/vendor', protect, authorize('admin', 'vendor_owner', 'vendor_staff'), reports.vendorReport);

module.exports = r;
