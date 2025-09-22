const { isValidPermission, normalizePermissions, allows } = require('../helper/rbac');

describe('RBAC helper', () => {
  test('isValidPermission accepts correct formats', () => {
    expect(isValidPermission('products_view')).toBe(true);
    expect(isValidPermission('products-category_edit')).toBe(true);
    expect(isValidPermission('products_*')).toBe(true);
  });

  test('isValidPermission rejects invalid formats', () => {
    expect(isValidPermission('')).toBe(false);
    expect(isValidPermission(null)).toBe(false);
    expect(isValidPermission('invalid:perm')).toBe(false);
    expect(isValidPermission('noaction')).toBe(false);
  });

  test('normalizePermissions returns a Set of valid permissions', () => {
    const arr = ['products_view', 'bad:perm', null, 'products_*', '  products_edit  '];
    const s = normalizePermissions(arr);
    expect(s instanceof Set).toBe(true);
    expect(s.has('products_view')).toBe(true);
    expect(s.has('products_*')).toBe(true);
    expect(s.has('products_edit')).toBe(true);
    expect(s.has('bad:perm')).toBe(false);
  });

  test('allows works for exact and wildcard permissions', () => {
    const perms = normalizePermissions(['products_view', 'orders_*']);
    expect(allows(perms, 'products_view')).toBe(true);
    expect(allows(perms, 'orders_create')).toBe(true);
    expect(allows(perms, 'orders_edit')).toBe(true);
    expect(allows(perms, 'customers_view')).toBe(false);
  });
});
