// emoji + gradient "photo" for a dish (no external images needed)
const MAP = [[/coffee|latte|cappuccino|espresso|mocha/i, '☕'], [/cold|iced|shake|smoothie/i, '🧋'], [/sandwich|club|wrap/i, '🥪'], [/fries/i, '🍟'],
  [/biryani|rice|pulao/i, '🍛'], [/karahi|curry|daal|dal|handi/i, '🍲'], [/kebab|tikka|bbq|seekh/i, '🍢'], [/margarita|mojito|drink|juice/i, '🍹'],
  [/lassi|milk/i, '🥛'], [/burger/i, '🍔'], [/pizza/i, '🍕'], [/cake|brownie|dessert|ice/i, '🍰'], [/salad/i, '🥗'], [/pasta|noodle/i, '🍝'], [/chicken/i, '🍗'], [/tea|chai/i, '🫖']];
export const emojiFor = (name = '') => (MAP.find(([r]) => r.test(name)) || [0, '🍽️'])[1];
