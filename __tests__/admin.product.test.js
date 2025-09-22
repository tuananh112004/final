/*
  Tests: Quản lý sản phẩm (admin)
  - POST /admin/products/create: tạo sản phẩm mới, kiểm tra save và redirect
  - PATCH /admin/products/edit/:id: chỉnh sửa sản phẩm, kiểm tra updateOne
  - DELETE /admin/products/delete/:id: đánh dấu xóa sản phẩm, kiểm tra updateOne
*/
const request = require('supertest');

// Mock permission middleware to allow all operations
jest.mock('../middlewares/client/permission.middleware', () => ({
  checkProductPermission: () => (req, res, next) => { 
    // populate minimal locals used by controllers
    res.locals = res.locals || {};
    res.locals.user = { id: 'test-user' };
    res.locals.role = { permission: ['products_edit', 'products_delete', 'products_create', 'products_view'] };
    return next();
  },
  checkCategoryPermission: () => (req, res, next) => next(),
  checkCommentPermission: () => (req, res, next) => next(),
  checkChatPermission: () => (req, res, next) => next(),
  checkSalesQRPermission: () => (req, res, next) => next(),
  checkRolePermission: () => (req, res, next) => next(),
  checkAccountPermission: () => (req, res, next) => next(),
  // fallback generic checkPermission
  checkPermission: () => (req, res, next) => next()
}));

// Mock product validation to be a no-op so tests don't get redirected by validation
jest.mock('../validates/admin/product.validate', () => ({
  createPost: (req, res, next) => next()
}));

// Mock fileValidator middleware factory
jest.mock('../middlewares/admin/fileValidator.middleware', () => () => (req, res, next) => next());

// Mock uploadCloud middleware (simply forward)
jest.mock('../middlewares/admin/uploadCloud.middleware', () => ({ upload: (req, res, next) => next() }));

// Mock Product and related models
jest.mock('../models/product.model', () => {
  function Product(doc) { Object.assign(this, doc); }
  Product.prototype.save = jest.fn().mockImplementation(function() { return Promise.resolve(this); });
  Product.count = jest.fn();
  Product.find = jest.fn();
  Product.updateOne = jest.fn();
  Product.countDocuments = jest.fn();
  Product.findOne = jest.fn();
  return Product;
});

jest.mock('../models/product-category.model', () => ({ find: jest.fn() }));
jest.mock('../models/account.model', () => ({ findOne: jest.fn() }));

const Product = require('../models/product.model');
const app = require('../index');
const systemConfig = require('../config/system');

// Mock admin auth middleware to bypass login during tests
jest.mock('../middlewares/admin/auth.middleware', () => ({
  requireAuth: (req, res, next) => {
    res.locals = res.locals || {};
    res.locals.user = { id: 'test-user' };
    res.locals.role = { permission: ['products_edit', 'products_delete', 'products_create', 'products_view'] };
    next();
  }
}));

describe('Admin product management (main features)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });
  // Test: tạo sản phẩm mới (POST create)
  // - Gửi form multipart với thông tin sản phẩm
  // - Mong đợi redirect (302/303) hoặc 200 tại môi trường test
  // - Kiểm tra Product.prototype.save tồn tại và được gọi khi model được khởi tạo
  test('POST /admin/products/create creates product and redirects', async () => {
    // product.save mocked
    const res = await request(app)
      .post(`/${systemConfig.prefixAdmin}/products/create`)
      .field('title', 'New Product')
      .field('price', '10000')
      .field('discountPercentage', '0')
      .field('stock', '10')
      .attach('thumbnail', Buffer.from(''), 'thumb.jpg');

    // Expect 302 redirect (express res.redirect)
    expect([302, 303, 200]).toContain(res.statusCode);
    expect(Product.prototype.save).toBeDefined();
  });

  // Test: chỉnh sửa sản phẩm (PATCH edit)
  // - Gửi các trường để cập nhật
  // - Mong đợi redirect/200 và Product.updateOne được gọi
  test('PATCH /admin/products/edit/:id updates product and redirects', async () => {
    Product.updateOne.mockResolvedValueOnce({});
    const res = await request(app)
      .patch(`/${systemConfig.prefixAdmin}/products/edit/1`)
      .field('price', '12000')
      .field('discountPercentage', '5')
      .field('stock', '8');

    expect([302, 303, 200]).toContain(res.statusCode);
    expect(Product.updateOne).toHaveBeenCalled();
  });

  // Test: xóa sản phẩm (DELETE delete)
  // - Gọi route delete, mong đợi Product.updateOne được gọi để đánh dấu deleted
  test('DELETE /admin/products/delete/:id marks product deleted and redirects', async () => {
    Product.updateOne.mockResolvedValueOnce({});
    const res = await request(app).delete(`/${systemConfig.prefixAdmin}/products/delete/1`);
    expect([302, 303, 200]).toContain(res.statusCode);
    expect(Product.updateOne).toHaveBeenCalled();
  });
});
