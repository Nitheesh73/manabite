import { foodEmoji } from '../foodEmoji';

describe('foodEmoji', () => {
  it.each([
    ['Mutton Biryani', '🍛'],
    ['kurkure momos', '🥟'],
    ['street style noodles', '🍜'],
    ['Masala Dosa', '🫓'],
    ['Chicken 65', '🍗'],
    ['Gulab Jamun', '🍮'],
    ['Irani Chai', '🍵'],
    ['Pani Puri', '🥗'],
    ['Margherita Pizza', '🍕'],
  ])('%s -> %s', (name, emoji) => expect(foodEmoji(name)).toBe(emoji));

  it('returns null when nothing matches', () => {
    expect(foodEmoji('Hyderabad waala')).toBeNull();
    expect(foodEmoji('')).toBeNull();
  });
});
