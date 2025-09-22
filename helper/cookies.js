// Centralized cookie helpers to standardize options across the app
function getDefaultCookieOptions() {
  const isProduction = process.env.NODE_ENV === 'production';
  const opts = {
    path: '/',
    httpOnly: true,
    sameSite: isProduction ? 'lax' : 'lax'
  };
  if (isProduction) opts.secure = true;
  if (process.env.COOKIE_DOMAIN) opts.domain = process.env.COOKIE_DOMAIN;
  return opts;
}

function getCartCookieOptions() {
  // Cart cookie is client-visible, not httpOnly
  const isProduction = process.env.NODE_ENV === 'production';
  const expiresTime = 1000 * 60 * 60 * 24 * 365; // 1 year
  const opts = {
    path: '/',
    httpOnly: false,
    sameSite: isProduction ? 'lax' : 'lax',
    expires: new Date(Date.now() + expiresTime)
  };
  if (isProduction) opts.secure = true;
  if (process.env.COOKIE_DOMAIN) opts.domain = process.env.COOKIE_DOMAIN;
  return opts;
}

module.exports = {
  getDefaultCookieOptions,
  getCartCookieOptions
};
