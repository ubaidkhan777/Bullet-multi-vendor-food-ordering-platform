// Gives the demo vendors map locations WITHOUT touching any other data (for a database that is already seeded).
//   node src/setDemoCoords.js
require('dotenv').config();
const mongoose = require('mongoose');
const connect = require('./config/db');
const Vendor = require('./models/Vendor');
const PLACES = { 'Campus Café': { lat: 33.7715, lng: 72.7511 }, 'Spice Garden': { lat: 33.7749, lng: 72.7562 } };

(async () => {
  try {
    await connect();
    for (const [name, p] of Object.entries(PLACES)) {
      const r = await Vendor.updateOne({ name, lat: { $exists: false } }, { $set: p });
      console.log(`${name}: ${r.modifiedCount ? 'location set' : 'left as it was (not found, or already has a location)'}`);
    }
    await mongoose.disconnect(); process.exit(0);
  } catch (e) { console.error(`FAILED: ${e.message}`); if (e.hint) console.error(`How to fix: ${e.hint}`); process.exit(1); }
})();
