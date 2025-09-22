const jwt = require('jsonwebtoken');

const SECRET = process.env.JWT_SECRET || 'change_this_secret';

function sign(payload, expiresIn = '7d') {
  return jwt.sign(payload, SECRET, { expiresIn });
}

function verify(token) {
  try {
    return jwt.verify(token, SECRET);
  } catch (err) {
    // return null on any verification error
    return null;
  }
}

function isJwtLike(token) {
  return typeof token === 'string' && token.split('.').length === 3;
}

module.exports = { sign, verify, isJwtLike };
