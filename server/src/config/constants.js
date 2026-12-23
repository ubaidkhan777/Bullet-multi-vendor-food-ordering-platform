module.exports = {
  STAGES: ['Received', 'Preparing', 'Ready', 'Served'],
  ORDER_STATUSES: ['Open', 'Scheduled', 'Received', 'Preparing', 'Ready', 'Served', 'Out for Delivery', 'Delivered', 'Collected', 'Cancelled'],
  get DELIVERY_FEE() { return Number(process.env.DELIVERY_FEE || 150); },
  get BULLET_DISCOUNT() { return Number(process.env.BULLET_TRAIN_DISCOUNT || 0.4); },
  get PREORDER_MIN_LEAD_MIN() { return Number(process.env.PREORDER_MIN_LEAD_MIN || 30); },
  get PREORDER_RELEASE_LEAD_MIN() { return Number(process.env.PREORDER_RELEASE_LEAD_MIN || 20); },
  // Bullet Train distance rules
  get BULLET_MAX_SPREAD_KM() { return Number(process.env.BULLET_MAX_SPREAD_KM || 3); },     // max distance between any two pickup stores
  get BULLET_INCLUDED_KM() { return Number(process.env.BULLET_INCLUDED_KM || 3); },         // route length covered by the base fee
  get BULLET_EXTRA_PER_KM() { return Number(process.env.BULLET_EXTRA_PER_KM || 30); },      // Rs per km beyond that
  get RIDER_SPEED_KMH() { return Number(process.env.RIDER_SPEED_KMH || 25); },
  get PICKUP_STOP_MIN() { return Number(process.env.PICKUP_STOP_MIN || 4); },               // minutes the rider spends at each store
  get DEFAULT_PREP_MIN() { return Number(process.env.DEFAULT_PREP_MIN || 15); },
  get DISPATCH_TRAVEL_MIN() { return Number(process.env.DISPATCH_TRAVEL_MIN || 8); },       // rider is called this long before the slowest kitchen is ready
  RIDER_ACTIVE_STATUSES: ['Received', 'Preparing', 'Ready', 'Served', 'Out for Delivery'],
  PAYMENT_METHODS: ['cash', 'card', 'wallet'],
};
