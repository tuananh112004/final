// Very small in-memory rate limiter. For production use Redis or other shared store.
const stores = new Map();

function allow(key, limit = 5, windowMs = 60 * 1000) {
  const now = Date.now();
  const info = stores.get(key) || { count: 0, start: now };
  if (now - info.start > windowMs) {
    info.count = 1;
    info.start = now;
    stores.set(key, info);
    return true;
  }
  if (info.count < limit) {
    info.count += 1;
    stores.set(key, info);
    return true;
  }
  return false;
}

module.exports = { allow };
