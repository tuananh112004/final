const request = require('supertest');

/*
  Tests cho flow Quên mật khẩu
  - POST /api/user/password/forgot
  - POST /api/user/password/otp
  - POST /api/user/password/reset
*/

jest.mock('../models/user.model', () => {
  function User(doc) { Object.assign(this, doc); this.save = jest.fn().mockResolvedValue(this); }
  User.findOne = jest.fn();
  User.updateOne = jest.fn();
  return User;
});

jest.mock('../models/forgotPassword.model', () => {
  function Forgot(doc) { Object.assign(this, doc); this.save = jest.fn().mockResolvedValue(this); }
  Forgot.findOne = jest.fn();
  Forgot.deleteOne = jest.fn();
  return Forgot;
});

// Mock Cart to avoid DB calls in cart.middleware
jest.mock('../models/cart.model', () => {
  function Cart(doc) { Object.assign(this, doc); this.save = jest.fn().mockResolvedValue(this); this.id = 'mockCartId'; }
  Cart.findOne = jest.fn().mockResolvedValue(null);
  Cart.updateOne = jest.fn().mockResolvedValue({});
  return Cart;
});

jest.mock('../helper/sendmail', () => ({ sendMail: jest.fn().mockResolvedValue(true) }));
jest.mock('bcryptjs', () => ({ hash: jest.fn() }));

const User = require('../models/user.model');
const Forgot = require('../models/forgotPassword.model');
const sendMail = require('../helper/sendmail');
const bcrypt = require('bcryptjs');
const app = require('../index');

describe('API forgot password flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('POST /api/user/password/forgot sends OTP when email exists', async () => {
    const user = { email: 'u@x.com' };
    User.findOne.mockResolvedValueOnce(user);

    const res = await request(app).post('/api/user/password/forgot').send({ email: 'u@x.com' });

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
  // ensure mail was attempted to be sent
  expect(sendMail.sendMail).toHaveBeenCalled();
  });

  test('POST /api/user/password/forgot returns 400 when email not found', async () => {
    User.findOne.mockResolvedValueOnce(null);
    const res = await request(app).post('/api/user/password/forgot').send({ email: 'no@one.com' });
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/user/password/otp succeeds when OTP valid', async () => {
    const forgotObj = { _id: 'f1', email: 'u@x.com', otp: '123456' };
    Forgot.findOne.mockResolvedValueOnce(forgotObj);
    User.findOne.mockResolvedValueOnce({ _id: 'u1', tokenUser: 'tok-xyz' });

    const res = await request(app).post('/api/user/password/otp').send({ email: 'u@x.com', otp: '123456' });
    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Forgot.deleteOne).toHaveBeenCalledWith({ _id: forgotObj._id });
    expect(res.headers['set-cookie']).toBeDefined();
  });

  test('POST /api/user/password/otp fails when OTP invalid', async () => {
    Forgot.findOne.mockResolvedValueOnce(null);
    const res = await request(app).post('/api/user/password/otp').send({ email: 'u@x.com', otp: '000000' });
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('POST /api/user/password/reset returns 400 if token missing', async () => {
    const res = await request(app).post('/api/user/password/reset').send({ password: 'NewP@ss1' });
    expect(res.statusCode).toBe(400);
  });

  test('POST /api/user/password/reset succeeds when tokenUser valid', async () => {
    const userObj = { _id: 'u1', tokenUser: 'tok-1', save: jest.fn().mockResolvedValue(true) };
    User.findOne.mockResolvedValueOnce(userObj);
    bcrypt.hash.mockResolvedValueOnce('hashed-new');

    const res = await request(app).post('/api/user/password/reset')
      .set('x-token-user', 'tok-1')
      .send({ password: 'NewP@ss1', confirmPassword: 'NewP@ss1' });
    expect(res.statusCode).toBe(200);
    expect(bcrypt.hash).toHaveBeenCalled();
    expect(userObj.save).toHaveBeenCalled();
  });
});
