const request = require('supertest');

/*
  Tests cho chức năng POS (quét mã vạch và tạo hóa đơn)
  - GET /admin/pos/lookup-by-barcode: kiểm tra trả về sản phẩm, lỗi khi thiếu hoặc không tìm thấy
  - POST /admin/pos/order: kiểm tra các trường hợp lỗi (giỏ trống, giá không khớp) và đường thành công
*/

// Mock admin auth middleware
jest.mock('../middlewares/admin/auth.middleware', () => ({
  requireAuth: (req, res, next) => { res.locals = res.locals || {}; res.locals.user = { id: 'admin1' }; return next(); }
}));

// Mock permission middleware broadly to avoid import-time errors from other routes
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

// Mock models
jest.mock('../models/product.model', () => ({
  findOne: jest.fn(),
  updateOne: jest.fn()
}));
jest.mock('../models/order.model', () => {
  function Order(doc) { Object.assign(this, doc); }
  // Return an object containing an id so controller can include order.id
  Order.prototype.save = jest.fn().mockImplementation(async function(){ this.id = this._id || 'order123'; return this; });
  return Order;
});

const Product = require('../models/product.model');
const Order = require('../models/order.model');
const app = require('../index');
const systemConfig = require('../config/system');

describe('POS barcode lookup and order creation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('GET /admin/pos/lookup-by-barcode returns 400 when barcode missing', async () => {
    const res = await request(app).get(`/${systemConfig.prefixAdmin}/pos/lookup-by-barcode`);
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toMatch(/Thiếu mã vạch/);
  });

  test('GET /admin/pos/lookup-by-barcode returns 404 when not found', async () => {
    Product.findOne.mockResolvedValueOnce(null);
    const res = await request(app).get(`/${systemConfig.prefixAdmin}/pos/lookup-by-barcode?barcode=unknown`);
    expect(res.statusCode).toBe(404);
    expect(res.body.message).toMatch(/Không tìm thấy sản phẩm/);
  });

  test('GET /admin/pos/lookup-by-barcode returns product when found', async () => {
    const prod = { id: 'p1', title: 'Sản phẩm A', price: 10000, discountPercentage: 0, stock: 5, thumbnail: '' };
    Product.findOne.mockResolvedValueOnce(prod);
    const res = await request(app).get(`/${systemConfig.prefixAdmin}/pos/lookup-by-barcode?barcode=12345`);
    expect(res.statusCode).toBe(200);
    expect(res.body.id).toBe(prod.id);
    expect(Product.findOne).toHaveBeenCalled();
  });

  test('POST /admin/pos/order returns 400 for empty products', async () => {
    const res = await request(app).post(`/${systemConfig.prefixAdmin}/pos/order`).send({ products: [] });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toMatch(/Giỏ hàng trống/);
  });

  test('POST /admin/pos/order fails when client price mismatches server price', async () => {
    // product lookup returns product with price 20000
    const prod = { _id: 'pid1', id: 'pid1', title: 'P', price: 20000, stock: 10 };
    Product.findOne.mockResolvedValue(prod);
    const items = [{ product_id: 'pid1', price: 10000, discountPercentage: 0, quantity: 1 }];
    // userInfo must be valid: fullName length >=2
    const res = await request(app).post(`/${systemConfig.prefixAdmin}/pos/order`).send({ products: items, userInfo: { fullName: 'Ng', phone: '0123456789' } });
    expect(res.statusCode).toBe(400);
    expect(res.body.message).toMatch(/Giá sản phẩm không khớp/);
  });

  test('POST /admin/pos/order creates order successfully and deducts stock', async () => {
  const prod = { _id: 'pid2', id: 'pid2', title: 'P2', price: 15000, stock: 5 };
    // First, when validating by product_id
    Product.findOne.mockResolvedValueOnce(prod);
    // Product.updateOne should resolve
    Product.updateOne.mockResolvedValueOnce({});

    const items = [{ product_id: 'pid2', price: 15000, discountPercentage: 0, quantity: 2 }];
  const res = await request(app).post(`/${systemConfig.prefixAdmin}/pos/order`).send({ products: items, userInfo: { fullName: 'Khách', phone: '0987654321' } });
    expect(res.statusCode).toBe(200);
    expect(res.body.message).toMatch(/Tạo hóa đơn thành công/);
    expect(res.body.order_id).toBeDefined();
    expect(Product.updateOne).toHaveBeenCalled();
    expect(Order.prototype.save).toHaveBeenCalled();
  });
});
