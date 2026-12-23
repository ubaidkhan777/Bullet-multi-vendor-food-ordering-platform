const Order = require('../models/Order');
const { dispatchDue } = require('./delivery');
const { PREORDER_RELEASE_LEAD_MIN } = require('../config/constants');

// Pre-order clearing: when clearingTime is near, release scheduled groups to the kitchen (Received)
exports.releasePreorders = async () => {
  const horizon = new Date(Date.now() + PREORDER_RELEASE_LEAD_MIN * 60000);
  const due = await Order.find({ type: 'preorder', clearingTime: { $lte: horizon }, 'vendorGroups.status': 'Scheduled' });
  for (const o of due) {
    o.vendorGroups.forEach((g) => { if (g.status === 'Scheduled') { g.status = 'Received'; g.statusHistory.push({ status: 'Received' }); } });
    o.refreshStatus(); await o.save();
  }
  return due.length;
};
exports.start = () => setInterval(() => {
  exports.releasePreorders().catch((e) => console.error('scheduler', e.message));
  dispatchDue().catch((e) => console.error('dispatch', e.message));
}, 60000);
