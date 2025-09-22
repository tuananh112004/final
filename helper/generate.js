const crypto = require('crypto');

/**
 * Generate a cryptographically-strong random alphanumeric string.
 * @param {number} [length=16] - number of characters to generate (1-256)
 * @returns {string}
 */
function generateRandomString(length = 16) {
  const min = 1;
  const max = 256;
  const n = parseInt(length, 10) || 0;
  if (n < min || n > max) throw new RangeError(`length must be an integer between ${min} and ${max}`);

  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const bytes = crypto.randomBytes(n);
  let out = '';
  for (let i = 0; i < n; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

/**
 * Generate a string of random digits. Leading zeros are preserved.
 * @param {number} [length=6] - number of digits (1-256)
 * @returns {string}
 */
function generateRandomNumber(length = 6) {
  const min = 1;
  const max = 256;
  const n = parseInt(length, 10) || 0;
  if (n < min || n > max) throw new RangeError(`length must be an integer between ${min} and ${max}`);

  const bytes = crypto.randomBytes(n);
  let out = '';
  for (let i = 0; i < n; i++) {
    out += String(bytes[i] % 10);
  }
  return out;
}

module.exports = {
  generateRandomString,
  generateRandomNumber,
};