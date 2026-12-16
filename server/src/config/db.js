const dns = require('dns');
const mongoose = require('mongoose');

const LOCAL = 'mongodb://127.0.0.1:27017/bullet';
// production never falls back to a local database by accident
const resolveUri = () => process.env.MONGO_URI || (process.env.NODE_ENV === 'production' ? '' : LOCAL);
const isLocal = (u) => /^mongodb:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(u);
// hide the password even when it contains raw "@" or "/": mask up to the LAST "@" before the query string
const maskUri = (u) => {
  const q = u.indexOf('?'); const head = q < 0 ? u : u.slice(0, q); const tail = q < 0 ? '' : u.slice(q);
  const m = head.match(/^(mongodb(?:\+srv)?:\/\/[^:/@]+):/); const at = head.lastIndexOf('@');
  return m && at > 0 ? `${m[1]}:****${head.slice(at)}${tail}` : u;
};
const describe = (u) => {
  const m = u.match(/^mongodb(\+srv)?:\/\/(.*)$/); if (!m) return { host: '?', db: '', srv: false };
  const rest = m[2].split('?')[0]; const after = rest.slice(rest.lastIndexOf('@') + 1); const host = after.split('/')[0];
  return { host, db: after.slice(host.length + 1), srv: !!m[1] };
};

// turns the driver's raw failures into the fix a student actually needs
function explain(err, uri = '') {
  const msg = String(err && err.message); const code = err && err.code; const name = err && err.name;
  if (/querySrv|ENOTFOUND|EAI_AGAIN/i.test(msg) || code === 'ENOTFOUND') return 'Your network could not resolve the Atlas address (the "SRV" DNS lookup that mongodb+srv:// needs). Fixes, easiest first: (1) set your Windows DNS to 8.8.8.8 and 1.1.1.1 (Settings > Network > your connection > DNS server assignment); (2) try another network, such as your phone hotspot, to confirm it is your router/ISP; (3) in Atlas use Connect > Drivers and copy the older "mongodb://" connection string (three hosts), which does not need SRV; (4) turn off any VPN or antivirus web shield. Also check the cluster hostname for typos.';
  if (/bad auth|authentication failed|AuthenticationFailed/i.test(msg) || code === 18 || code === 8000) return 'Atlas rejected the username or password. Check the user in Atlas > Database Access. If the password contains @ : / ? # or %, URL-encode it (@ becomes %40) or reset it to letters and digits only.';
  if (/Invalid scheme|Invalid connection string|unescaped|URI malformed|must be escaped|MongoParseError/i.test(msg) || name === 'MongoParseError') return 'MONGO_URI is malformed. It should look like: mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/bullet?retryWrites=true&w=majority (password URL-encoded, no < > brackets).';
  if (uri && isLocal(uri) && (name === 'MongoServerSelectionError' || /ECONNREFUSED/.test(msg))) return 'No MongoDB is running at that address. Start mongod, or switch to MongoDB Atlas by putting your Atlas connection string in MONGO_URI (see the README).';
  if (name === 'MongoServerSelectionError' || /whitelist|Server selection|ReplicaSetNoPrimary|ETIMEDOUT|ECONNREFUSED/i.test(msg)) return 'Could not reach the database. For Atlas: open Network Access and add your current IP address (0.0.0.0/0 allows any IP, for development only), make sure the cluster is not paused, and check your internet connection. For a local database: start mongod.';
  return '';
}

module.exports = async () => {
  const uri = resolveUri();
  if (!uri) throw Object.assign(new Error('MONGO_URI is not set'), { hint: 'Create server/.env with your Atlas connection string. See "Using MongoDB Atlas" in the README.' });
  const c = mongoose.connection;
  const opts = { serverSelectionTimeoutMS: 10000, socketTimeoutMS: 45000, maxPoolSize: 10, appName: 'bullet' };
  if (process.env.DNS_SERVERS) dns.setServers(process.env.DNS_SERVERS.split(',').map((x) => x.trim()).filter(Boolean));
  try {
    await mongoose.connect(uri, opts);
  } catch (e) {
    // many home routers / ISPs refuse the SRV lookup Atlas needs: retry once through public DNS (turn off with DNS_FALLBACK=off)
    if (/querySrv/.test(String(e.message)) && !process.env.DNS_SERVERS && process.env.DNS_FALLBACK !== 'off') {
      console.warn('Your network DNS refused the Atlas SRV lookup. Retrying through public DNS (8.8.8.8, 1.1.1.1)...');
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      try { await mongoose.connect(uri, opts); } catch (e2) { e2.hint = explain(e2, uri); throw e2; }
    } else { e.hint = explain(e, uri); throw e; }
  }
  c.on('disconnected', () => console.warn('MongoDB disconnected - the driver will keep retrying'));   // runtime drops only, not a failed first connect
  c.on('reconnected', () => console.log('MongoDB reconnected'));
  console.log(`MongoDB connected: database "${c.name}" on ${c.host}`);
  if (!isLocal(uri) && !describe(uri).db) console.warn('Warning: MONGO_URI has no database name, so MongoDB is using "test". Put /bullet before the "?".');
};
Object.assign(module.exports, { resolveUri, isLocal, maskUri, describe, explain });
