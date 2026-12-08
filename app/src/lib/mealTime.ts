/** Home-screen headline that follows the clock: tiffin in the morning, biryani at lunch, chai in the evening... */
export type MealSlot = 'tiffin' | 'lunch' | 'chai' | 'dinner' | 'lateNight';

export function mealSlot(hour: number, minute = 0): MealSlot {
  const t = hour + minute / 60;
  if (t >= 5 && t < 11) return 'tiffin';
  if (t >= 11 && t < 15.5) return 'lunch';
  if (t >= 15.5 && t < 18.5) return 'chai';
  if (t >= 18.5 && t < 22.5) return 'dinner';
  return 'lateNight';
}

// Short on purpose: the headline is big and has to fit two lines on a small phone next to the bell and avatar.
const LINES: Record<MealSlot, string[]> = {
  tiffin: ['Tiffin time!', 'Idli or dosa?', 'Chai first, then plans', 'Upma again? No judging', 'Pesarattu morning?'],
  lunch: ['Biryani time?', 'Lunch bell rang!', 'Extra pappu today?', 'Thali or biryani?', 'Em tindam?'],
  chai: ['Chai time!', "Samosa o'clock", 'Mirchi bajji weather?', 'Chai + punugulu?', 'Irani chai break?'],
  dinner: ['Dinner time!', 'Aakali vesthunda?', 'Em tindam tonight?', "What's cooking?", 'Biryani for dinner?'],
  lateNight: ['Late-night cravings?', "Maggi o'clock", 'Midnight biryani?', 'Fridge raid time?', 'Still hungry?'],
};

export const MEAL_EMOJI: Record<MealSlot, string> = { tiffin: '🥞', lunch: '🍛', chai: '☕', dinner: '🍽️', lateNight: '🌙' };

/** Same line all through one slot of one day, a different one tomorrow; ends with the slot's emoji. */
export function mealTagline(date: Date): string {
  const slot = mealSlot(date.getHours(), date.getMinutes());
  const lines = LINES[slot];
  return `${lines[(date.getDate() + slot.length) % lines.length]!} ${MEAL_EMOJI[slot]}`;
}

/** "Lunch pick", "Tonight's pick"... for the roulette result. */
export function pickLabel(date: Date): string {
  return { tiffin: 'Breakfast pick', lunch: 'Lunch pick', chai: 'Snack-time pick', dinner: "Tonight's pick", lateNight: 'Midnight-craving pick' }[mealSlot(date.getHours(), date.getMinutes())];
}
