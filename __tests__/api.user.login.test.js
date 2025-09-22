const request = require('supertest');

/*
  Tests cho API đăng nhập (server)
  - POST /api/user/login: thành công (set cookie, trả token)
  - POST /api/user/login: sai mật khẩu
  - POST /api/user/login: email không tồn tại
*/

jest.mock('../models/user.model', () => ({
  findOne: jest.fn(),
  updateOne: jest.fn()
}));

jest.mock('../models/cart.model', () => {
  function Cart(doc) { Object.assign(this, doc); this.save = jest.fn().mockResolvedValue(this); this.id = 'mockCartId'; }
  Cart.findOne = jest.fn().mockResolvedValue(null);
  Cart.updateOne = jest.fn().mockResolvedValue({});
  return Cart;
});

jest.mock('bcryptjs', () => ({
  compare: jest.fn(),
  hash: jest.fn()
}));

const User = require('../models/user.model');
const Cart = require('../models/cart.model');
const bcrypt = require('bcryptjs');
const app = require('../index');

describe('API user login', () => {
  beforeAll(() => {
    // ensure global _io exists to avoid socket code running in controller
    global._io = { once: jest.fn() };
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('POST /api/user/login success sets cookie and returns token', async () => {
    const user = { _id: 'u1', id: 'u1', email: 'a@b.com', password: 'hashed', tokenUser: 'tok-1', status: 'active' };
    User.findOne.mockResolvedValueOnce(user);
    bcrypt.compare.mockResolvedValueOnce(true);
    const res = await request(app)
      .post('/api/user/login')
      .send({ email: 'a@b.com', password: 'password123' });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeDefined();
    expect(res.body.data.user.tokenUser).toBe(user.tokenUser);
    // cookie set
    expect(res.headers['set-cookie']).toBeDefined();
    expect(User.updateOne).toHaveBeenCalledWith({ _id: user.id }, { statusOnline: 'online' });
    expect(Cart.updateOne).toHaveBeenCalled();
  });

  test('POST /api/user/login wrong password returns 400', async () => {
    const user = { _id: 'u2', id: 'u2', email: 'b@c.com', password: 'hashed2' };
    User.findOne.mockResolvedValueOnce(user);
    bcrypt.compare.mockResolvedValueOnce(false);

    const res = await request(app).post('/api/user/login').send({ email: 'b@c.com', password: 'badpass' });
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/Sai mật khẩu/);
  });

  test('POST /api/user/login email not found returns 400', async () => {
    User.findOne.mockResolvedValueOnce(null);
    const res = await request(app).post('/api/user/login').send({ email: 'no@one.com', password: 'x' });
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/Email không tồn tại/);
  });
});
