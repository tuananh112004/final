// Permission format: module_action or module_* (wildcard). Allowed chars: a-z0-9 and dash/underscore
const PERMISSION_REGEX = /^[a-z0-9-]+(_(\*|[a-z0-9-]+))$/i;

function isValidPermission(p) {
  if (!p || typeof p !== 'string') return false;
  return PERMISSION_REGEX.test(p);
}

function normalizePermissions(arr) {
  if (!Array.isArray(arr)) return new Set();
  const out = new Set();
  for (let a of arr) {
    if (!a) continue;
    const s = String(a).trim();
    if (!s) continue;
    if (isValidPermission(s)) out.add(s);
  }
  return out;
}

function allows(permissionsSet, required) {
  if (!permissionsSet || !required || typeof required !== 'string') return false;
  if (!isValidPermission(required)) return false; // reject invalid required permission formats
  if (permissionsSet.has(required)) return true;
  // allow prefix wildcards like 'products_*' -> match 'products_view'
  for (let p of permissionsSet) {
    if (p.endsWith('*')) {
      const prefix = p.slice(0, -1);
      if (required.startsWith(prefix)) return true;
    }
  }
  return false;
}

module.exports = { normalizePermissions, allows, isValidPermission };
