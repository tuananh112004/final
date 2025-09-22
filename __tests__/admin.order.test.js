const request = require('supertest');

/*
  Tests: Quản lý đơn hàng (admin)
  - GET /admin/order: liệt kê các đơn có status pending (cod/vnpay)
  - GET /admin/order/:id: hiển thị chi tiết đơn (404 nếu không tìm thấy)
  - POST /admin/order/:id/confirm: xác nhận thanh toán (đổi status -> paid) và redirect
*/

// Mock admin auth middleware to bypass login and set res.locals
jest.mock('../middlewares/admin/auth.middleware', () => ({
  requireAuth: (req, res, next) => { res.locals = res.locals || {}; res.locals.user = { id: 'u1' }; res.locals.role = { permission: ['order_manage'] }; next(); }
}));

// Mock Order model
jest.mock('../models/order.model', () => {
  function Order(data) { Object.assign(this, data); this.save = jest.fn().mockResolvedValue(this); }
  Order.find = jest.fn();
  Order.findById = jest.fn();
  return Order;
});

const Order = require('../models/order.model');
const app = require('../index');
const systemConfig = require('../config/system');

describe('Admin Order management', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('GET /admin/order lists pending orders', async () => {
  const sample = [{ _id: 'o1', status: 'cod_pending', totalAmount: 50000 }];
  // Controller calls Order.find(...).sort(...)
  Order.find.mockImplementationOnce(() => ({ sort: () => Promise.resolve(sample) }));
  const res = await request(app).get(`/${systemConfig.prefixAdmin}/order`);
    expect(res.statusCode).toBe(200);
    expect(Order.find).toHaveBeenCalledWith({ status: { $in: ["cod_pending", "vnpay_pending"] } });
  });

  test('GET /admin/order/:id returns 404 when not found', async () => {
    Order.findById.mockResolvedValueOnce(null);
    const res = await request(app).get(`/${systemConfig.prefixAdmin}/order/notfound`);
    expect(res.statusCode).toBe(404);
  });

  test('POST /admin/order/:id/confirm marks order paid and redirects', async () => {
    const order = new Order({ _id: 'o2', status: 'cod_pending' });
    Order.findById.mockResolvedValueOnce(order);
    const res = await request(app).post(`/${systemConfig.prefixAdmin}/order/o2/confirm`);
    expect(res.statusCode).toBe(302);
    expect(order.status).toBe('paid');
    expect(order.save).toHaveBeenCalled();
  });
});
