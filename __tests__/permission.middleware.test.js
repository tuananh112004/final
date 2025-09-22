// Lightweight mocks for req/res to avoid adding dev deps
function makeReq(overrides = {}) {
  return Object.assign({ headers: {}, cookies: {}, body: {}, params: {}, query: {} }, overrides);
}

function makeRes() {
  const res = {};
  res.statusCode = 200;
  res.body = null;
  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (obj) => { res.body = obj; return res; };
  res.redirect = (url) => { res._redirect = url; return res; };
  res.locals = {};
  return res;
}

// We'll mock rbac to control its behavior in middleware
jest.mock('../helper/rbac', () => ({
  isValidPermission: jest.fn((p) => true),
  normalizePermissions: jest.fn((arr) => new Set(arr || [])),
  allows: jest.fn((set, required) => set && set.has(required))
}));

const permission = require('../middlewares/client/permission.middleware');
const rbac = require('../helper/rbac');

describe('permission.middleware', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('returns 401 when no user', async () => {
  const req = makeReq();
  const res = makeRes();
    const next = jest.fn();
    const mw = permission.checkProductPermission('view');
    await mw(req, res, next);
  expect(res.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();
  });

  test('returns 400 when invalid permission format', async () => {
    rbac.isValidPermission.mockReturnValueOnce(false);
  const req = makeReq();
  const res = makeRes();
    const next = jest.fn();
    req.user = { permission: ['something'] };
    const mw = permission.checkProductPermission('view');
    await mw(req, res, next);
  expect(res.statusCode).toBe(400);
    expect(next).not.toHaveBeenCalled();
  });

  test('calls next when permission allowed', async () => {
    rbac.isValidPermission.mockReturnValue(true);
    rbac.allows.mockReturnValue(true);
  const req = makeReq();
  const res = makeRes();
    const next = jest.fn();
    req.user = { permission: ['products_view'] };
    const mw = permission.checkProductPermission('view');
    await mw(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  test('returns 403 when not allowed', async () => {
    rbac.isValidPermission.mockReturnValue(true);
    rbac.allows.mockReturnValue(false);
  const req = makeReq();
  const res = makeRes();
    const next = jest.fn();
    req.user = { permission: ['other_perm'] };
    const mw = permission.checkProductPermission('view');
    await mw(req, res, next);
  expect(res.statusCode).toBe(403);
    expect(next).not.toHaveBeenCalled();
  });
});
