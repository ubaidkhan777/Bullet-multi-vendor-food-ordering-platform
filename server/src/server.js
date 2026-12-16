require('dotenv').config();
const app = require('./app');
const connect = require('./config/db');
const scheduler = require('./services/scheduler');
// a guessable signing secret would let anyone forge admin tokens, so production refuses to start without a real one
if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24 || /change-this|dev-secret/.test(process.env.JWT_SECRET))) {
  console.error('Set JWT_SECRET to a long random string (24+ characters) before running in production.'); process.exit(1);
}
connect().then(() => {
  const port = process.env.PORT || 5000;
  app.listen(port, () => console.log(`Bullet API on http://localhost:${port}`));
  scheduler.start();
}).catch((e) => { console.error('DB connection failed:', e.message); if (e.hint) console.error(`\nHow to fix: ${e.hint}`); process.exit(1); });
