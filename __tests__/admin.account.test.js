const request = require('supertest');

/*
  Tests: Quản lý tài khoản (admin)
  - GET /admin/accounts: liệt kê account, gắn role cho mỗi bản ghi
  - POST /admin/accounts/create: tạo account mới (kiểm tra role hợp lệ và save)
  - GET /admin/accounts/edit/:id: render form edit
  - PATCH /admin/accounts/edit/:id: cập nhật account (validate role khi thay đổi)
*/

// Mock admin auth middleware
jest.mock('../middlewares/admin/auth.middleware', () => ({
  requireAuth: (req, res, next) => { res.locals = res.locals || {}; res.locals.user = { id: 'u1' }; res.locals.role = { permission: ['accounts_view','accounts_create','accounts_edit'] }; next(); }
}));

// Mock permission middleware to allow account operations
jest.mock('../middlewares/client/permission.middleware', () => {
  const mk = () => (req, res, next) => next();
  return {
    checkAccountPermission: () => mk(),
    checkProductPermission: () => mk(),
    checkCategoryPermission: () => mk(),
    checkRolePermission: () => mk(),
    checkOrderPermission: () => mk(),
    checkUserPermission: () => mk(),
    checkPermission: () => mk(),
  checkCommentPermission: () => mk(),
  checkCartPermission: () => mk(),
  checkChatPermission: () => mk(),
  checkCheckoutPermission: () => mk(),
  checkRoomsChatPermission: () => mk(),
  checkSearchPermission: () => mk(),
  checkUsersPermission: () => mk(),
  };
});

// Mock uploadCloud and fileValidator used in routes
jest.mock('../middlewares/admin/uploadCloud.middleware', () => ({ upload: (req, res, next) => next() }));
jest.mock('../middlewares/admin/fileValidator.middleware', () => () => (req, res, next) => next());

// Mock validators used in routes to always pass
jest.mock('../validates/admin/account.validate', () => ({
  create: (req, res, next) => next(),
  update: (req, res, next) => next()
}));

// Mock models
jest.mock('../models/account.model', () => {
  function Account(doc) { Object.assign(this, doc); }
  Account.find = jest.fn();
  Account.findOne = jest.fn();
  Account.findById = jest.fn();
  // ensure instance.save comes from prototype so tests can spy on it
  Account.prototype.save = jest.fn().mockResolvedValue({});
  return Account;
});

jest.mock('../models/role.model', () => ({ find: jest.fn(), findOne: jest.fn() }));

const Account = require('../models/account.model');
const Role = require('../models/role.model');
const app = require('../index');
const systemConfig = require('../config/system');

describe('Admin Account management', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Một số test kiểm tra Account.prototype.save — đảm bảo đây là mock
    if (!Account.prototype.save || !Account.prototype.save._isMockFunction) {
      Account.prototype.save = jest.fn().mockResolvedValue({});
    }
  });

  test('GET /admin/accounts lists accounts and attaches roles', async () => {
    const sample = [{ _id: 'a1', role_id: 'r1' }];
    Account.find.mockResolvedValueOnce(sample);
    Role.findOne.mockResolvedValueOnce({ _id: 'r1', title: 'Admin' });
    const res = await request(app).get(`/${systemConfig.prefixAdmin}/accounts`);
    expect(res.statusCode).toBe(200);
    expect(Account.find).toHaveBeenCalledWith({ deleted: false });
    expect(Role.findOne).toHaveBeenCalled();
  });

  test('POST /admin/accounts/create redirects back on invalid role', async () => {
    // role not found
    Role.findOne.mockResolvedValueOnce(null);
    const res = await request(app).post(`/${systemConfig.prefixAdmin}/accounts/create`).send({ role_id: 'invalid' });
    expect([302, 303, 200]).toContain(res.statusCode);
  });

  test('POST /admin/accounts/create saves when role valid', async () => {
    Role.findOne.mockResolvedValueOnce({ _id: 'r1' });
    const res = await request(app).post(`/${systemConfig.prefixAdmin}/accounts/create`).send({ role_id: 'r1', fullName: 'T' });
    expect([302, 303, 200]).toContain(res.statusCode);
    expect(Account.prototype.save).toHaveBeenCalled();
  });

  test('GET /admin/accounts/edit/:id renders edit form', async () => {
    Role.find.mockResolvedValueOnce([]);
    Account.findOne.mockResolvedValueOnce({ _id: 'a1', fullName: 'T' });
    const res = await request(app).get(`/${systemConfig.prefixAdmin}/accounts/edit/a1`);
    expect(res.statusCode).toBe(200);
    expect(Account.findOne).toHaveBeenCalled();
  });

  test('PATCH /admin/accounts/edit/:id updates and redirects', async () => {
    const acc = new Account({ _id: 'a2', role_id: 'r1' });
    Account.findById.mockResolvedValueOnce(acc);
    Role.findOne.mockResolvedValueOnce({ _id: 'r1' });
    const res = await request(app).patch(`/${systemConfig.prefixAdmin}/accounts/edit/a2`).send({ fullName: 'Updated' });
    expect([302,303,200]).toContain(res.statusCode);
    expect(acc.save).toHaveBeenCalled();
  });
});
