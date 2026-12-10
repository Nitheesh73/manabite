import { chosenName, isPlaceholderName } from '@/features/profile/name';

jest.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => ({}) }));
jest.mock('@/features/profile/hooks', () => ({ useMyProfile: () => ({}) }));

describe('display name placeholder', () => {
  it('treats the auto-filled email prefix and Foodie as not chosen', () => {
    expect(isPlaceholderName('ravi', 'ravi@example.com')).toBe(true);
    expect(isPlaceholderName('Foodie', 'x@example.com')).toBe(true);
    expect(isPlaceholderName('  ', 'x@example.com')).toBe(true);
  });
  it('accepts a typed name even when it spells the email prefix', () => {
    expect(isPlaceholderName('Ravi', 'ravi@example.com')).toBe(false);
    expect(isPlaceholderName('Ravi Teja', 'ravi@example.com')).toBe(false);
  });
  it('chosenName never saves the placeholder again', () => {
    expect(chosenName('ravi', 'ravi@example.com')).toBe('Ravi');
    expect(isPlaceholderName(chosenName('ravi', 'ravi@example.com'), 'ravi@example.com')).toBe(false);
    expect(chosenName(' Sravani ', 'ravi@example.com')).toBe('Sravani');
  });
});
