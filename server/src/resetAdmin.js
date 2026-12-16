// Reset an admin password without touching any other data.
//   node src/resetAdmin.js NewPassword123 [admin-email]      (default email: admin@bullet.com)
require('dotenv').config();
const mongoose = require('mongoose');
const connect = require('./config/db');
const User = require('./models/User');

(async () => {
  const pw = process.argv[2]; const email = (process.argv[3] || 'admin@bullet.com').toLowerCase();
  if (!pw || pw.length < 6) { console.error('Usage: node src/resetAdmin.js "NewPassword" [admin-email]\nThe password must be at least 6 characters.'); process.exit(1); }
  try {
    await connect();
    const u = await User.findOne({ email, role: 'admin' });
    if (!u) {
      const admins = await User.find({ role: 'admin' }).select('email');
      console.error(`No admin account with the email ${email}. Admin accounts in this database: ${admins.map((a) => a.email).join(', ') || 'none'}`);
      process.exit(1);
    }
    u.password = pw; await u.save();   // the model hashes it on save
    console.log(`Password updated for ${email}. You can log in with the new password now.`);
    await mongoose.disconnect(); process.exit(0);
  } catch (e) { console.error(`FAILED: ${e.message}`); if (e.hint) console.error(`How to fix: ${e.hint}`); process.exit(1); }
})();
