import { friendlyError } from '../errors';

test('auth errors give actionable messages', () => {
  expect(friendlyError({ name: 'AuthApiError', status: 429, code: 'over_email_send_rate_limit', message: 'email rate limit exceeded' })).toMatch(/Wait a few minutes/);
  expect(friendlyError({ name: 'AuthApiError', status: 500, code: 'unexpected_failure', message: 'Error sending magic link email' })).toMatch(/could not be sent.*ref: unexpected_failure/);
  expect(friendlyError({ name: 'AuthApiError', status: 400, code: 'otp_expired', message: 'x' })).toMatch(/expired or is wrong/);
  expect(friendlyError({ name: 'AuthApiError', status: 422, code: 'weird_code', message: 'x' })).toMatch(/ref: weird_code/);
});
test('existing mappings still work', () => {
  expect(friendlyError({ message: 'Network request failed' })).toMatch(/offline/);
  expect(friendlyError({ code: '23514' })).toMatch(/invalid/);
  expect(friendlyError({ code: '42501', message: 'Not allowed' })).toBe('Not allowed');
  expect(friendlyError(null)).toMatch(/Something went wrong/);
  expect(friendlyError({ code: '99999', message: 'secret sql text' })).toBe('Something went wrong. Please try again.');
});
