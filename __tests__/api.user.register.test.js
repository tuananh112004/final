const request = require('supertest');

/*
  Tests cho API đăng ký (server)
  - POST /api/user/register: thành công (set cookie, trả token)
  - POST /api/user/register: email đã tồn tại => 400
*/

jest.mock('../models/user.model', () => {
  function User(doc) { Object.assign(this, doc); }
  User.findOne = jest.fn();
  User.prototype.save = jest.fn().mockImplementation(async function() { this._id = this._id || 'u_new'; this.tokenUser = this.tokenUser || 'tok-new'; return this; });
  return User;
});

jest.mock('bcryptjs', () => ({ hash: jest.fn() }));

// Mock Cart model so cart.middleware doesn't hit real DB
jest.mock('../models/cart.model', () => {
  function Cart(doc) { Object.assign(this, doc); this.save = jest.fn().mockResolvedValue(this); this.id = 'mockCartId'; }
  Cart.findOne = jest.fn().mockResolvedValue(null);
  Cart.updateOne = jest.fn().mockResolvedValue({});
  return Cart;
});

const User = require('../models/user.model');
const bcrypt = require('bcryptjs');
const app = require('../index');

describe('API user register', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('POST /api/user/register success sets cookie and returns user token', async () => {
    User.findOne.mockResolvedValueOnce(null);
    bcrypt.hash.mockResolvedValueOnce('hashed-pass');

    const res = await request(app).post('/api/user/register').send({ fullName: 'Người Dùng', email: 'new@user.com', password: 'StrongP@ss1' });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeDefined();
    expect(res.headers['set-cookie']).toBeDefined();
    expect(bcrypt.hash).toHaveBeenCalled();
    expect(User.prototype.save).toHaveBeenCalled();
  });

  test('POST /api/user/register returns 400 when email exists', async () => {
    User.findOne.mockResolvedValueOnce({ _id: 'exists' });
    const res = await request(app).post('/api/user/register').send({ fullName: 'X', email: 'exists@u.com', password: 'StrongP@ss1' });
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/Email đã tồn tại/);
  });
});
