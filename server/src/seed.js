require('dotenv').config();
const mongoose = require('mongoose');
const connect = require('./config/db');
const [User, Staff, Vendor, Category, MenuItem, Cart, Order, Payment] = ['User', 'Staff', 'Vendor', 'Category', 'MenuItem', 'Cart', 'Order', 'Payment'].map((m) => require(`./models/${m}`));
(async () => {
  const uri = connect.resolveUri();
  // the seed DELETES every collection and creates accounts with known passwords: never do that to a cloud database by accident
  if (uri && !connect.isLocal(uri) && !process.argv.includes('--force')) {
    const t = connect.describe(uri);
    console.error(`Refusing to seed ${t.host}/${t.db || 'test'}: the seed deletes ALL data in that database.\nIf that is what you want (first-time setup), run:  npm run seed -- --force\nSet SEED_ADMIN_PASSWORD first so the admin account does not use the default password.`);
    process.exit(1);
  }
  await connect();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'admin123';
  await Promise.all([User, Staff, Vendor, Category, MenuItem, Cart, Order, Payment].map((m) => m.deleteMany({})));
  await Promise.all([User, Staff, Vendor, Category, MenuItem, Cart, Order, Payment].map((m) => m.syncIndexes()));
  await User.create([
    { name: 'Admin', email: 'admin@bullet.com', password: adminPassword, role: 'admin' },
    { name: 'Ali Customer', email: 'ali@bullet.com', password: 'pass123', phone: '03001234567', address: 'COMSATS Wah Campus, Wah Cantt' },
    { name: 'Sara Customer', email: 'sara@bullet.com', password: 'pass123', phone: '03007654321', address: 'COMSATS Wah Campus, Wah Cantt' },
    { name: 'Rider One', email: 'rider1@bullet.com', password: 'pass123', role: 'delivery', phone: '03111111111' },
    { name: 'Rider Two', email: 'rider2@bullet.com', password: 'pass123', role: 'delivery', phone: '03222222222' },
  ]);
  const data = [
    { v: { name: 'Campus Café', type: 'cafe', description: 'Coffee, snacks and sandwiches', address: 'Block A', lat: 33.7715, lng: 72.7511 }, owner: 'owner1@bullet.com', staff: 'staff1@bullet.com',
      menu: { Coffee: [['Latte', 350], ['Cappuccino', 380], ['Cold Coffee', 400]], Snacks: [['Club Sandwich', 450], ['Fries', 250]] } },
    { v: { name: 'Spice Garden', type: 'restaurant', description: 'Desi food and BBQ', address: 'Main Market', lat: 33.7749, lng: 72.7562 }, owner: 'owner2@bullet.com', staff: 'staff2@bullet.com',
      menu: { Mains: [['Chicken Biryani', 500], ['Karahi (Half)', 1400], ['Seekh Kebab', 600]], Drinks: [['Mint Margarita', 200], ['Lassi', 220]] } },
  ];
  for (const d of data) {
    const v = await Vendor.create({ ...d.v, status: 'approved' });
    const o = await Staff.create({ vendorId: v._id, name: `${d.v.name} Owner`, email: d.owner, password: 'pass123', role: 'owner' });
    v.ownerId = o._id; await v.save();
    await Staff.create({ vendorId: v._id, name: `${d.v.name} Cook`, email: d.staff, password: 'pass123', role: 'staff' });
    for (const [cat, items] of Object.entries(d.menu)) {
      const c = await Category.create({ vendorId: v._id, name: cat });
      for (const [name, price] of items) await MenuItem.create({ vendorId: v._id, categoryId: c._id, name, price, description: `${name} by ${v.name}` });
    }
  }
  await Vendor.create({ name: 'New Pending Grill', type: 'restaurant', status: 'pending' });
  console.log('Seeded. Logins (password in brackets):\n admin@bullet.com [admin123]\n ali@bullet.com / sara@bullet.com [pass123] (customers)\n owner1@bullet.com / staff1@bullet.com (Campus Café) [pass123]\n owner2@bullet.com / staff2@bullet.com (Spice Garden) [pass123]\n rider1@bullet.com / rider2@bullet.com [pass123]');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
