// npm run db:check  -> verifies the MongoDB (Atlas) connection end to end without touching your data
require('dotenv').config();
const mongoose = require('mongoose');
const connect = require('./config/db');

(async () => {
  const uri = connect.resolveUri(); const d = connect.describe(uri);
  console.log(`Target   : ${uri ? connect.maskUri(uri) : '(MONGO_URI not set)'}`);
  console.log(`Type     : ${connect.isLocal(uri) ? 'local MongoDB' : d.srv ? 'MongoDB Atlas / SRV cluster' : 'remote MongoDB'}`);
  try {
    await connect();
    const db = mongoose.connection.db; const t = Date.now();
    await db.admin().ping(); console.log(`Ping     : ok (${Date.now() - t} ms)`);
    try { console.log(`Server   : MongoDB ${(await db.admin().buildInfo()).version}`); } catch { /* not permitted for every user */ }
    // a real write + delete proves the user has readWrite on this database
    const probe = db.collection('_bullet_healthcheck');
    await probe.insertOne({ at: new Date() }); await probe.deleteMany({}); console.log('Read/write: ok');
    const cols = await db.listCollections().toArray();
    if (!cols.filter((c) => c.name !== '_bullet_healthcheck').length) console.log('Data     : database is empty. Run: npm run seed -- --force');
    else for (const c of cols.filter((x) => x.name !== '_bullet_healthcheck')) console.log(`  ${c.name.padEnd(14)} ${await db.collection(c.name).estimatedDocumentCount()} documents`);
    console.log('\nAll good. You can run: npm run dev');
    await mongoose.disconnect(); process.exit(0);
  } catch (e) {
    console.error(`\nFAILED: ${e.message}`); if (e.hint) console.error(`\nHow to fix: ${e.hint}`);
    else if (/not authorized|requires authentication|Unauthorized/i.test(e.message)) console.error('\nHow to fix: the user can connect but cannot write. In Atlas > Database Access, give it the "readWrite" role on this database (or "Read and write to any database").');
    process.exit(1);
  }
})();
