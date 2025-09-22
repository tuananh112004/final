/*
  Tests: Quản lý danh mục sản phẩm (admin)
  - GET /admin/products-category: render danh sách danh mục, kiểm tra gọi ProductCategory.find
  - POST /admin/products-category/create: tạo danh mục mới, kiểm tra gọi save và redirect
  - PATCH /admin/products-category/edit/:id: cập nhật danh mục, kiểm tra gọi updateOne
*/
const request = require('supertest');

// Mock permission middleware to allow admin operations (provide all helpers used across admin routes)
jest.mock('../middlewares/client/permission.middleware', () => ({
  checkProductPermission: () => (req, res, next) => { 
    res.locals = res.locals || {};
    res.locals.user = { id: 'test-user' };
    res.locals.role = { permission: ['products_edit','products_delete','products_create','products_view'] };
    return next();
  },
  checkCategoryPermission: () => (req, res, next) => { 
    res.locals = res.locals || {};
    res.locals.user = { id: 'test-user' };
    res.locals.role = { permission: ['products-category_create','products-category_edit','products-category_view'] };
    return next();
  },
  checkCommentPermission: () => (req, res, next) => next(),
  checkChatPermission: () => (req, res, next) => next(),
  checkSalesQRPermission: () => (req, res, next) => next(),
  checkRolePermission: () => (req, res, next) => next(),
  checkAccountPermission: () => (req, res, next) => next(),
  checkPermission: () => (req, res, next) => next()
}));

// Mock admin auth middleware
jest.mock('../middlewares/admin/auth.middleware', () => ({
  requireAuth: (req, res, next) => { 
    res.locals = res.locals || {};
    res.locals.user = { id: 'test-user' };
    res.locals.role = { permission: ['products-category_create','products-category_edit','products-category_view'] };
    next();
  }
}));

// Mock uploadCloud middleware
jest.mock('../middlewares/admin/uploadCloud.middleware', () => ({ upload: (req, res, next) => next() }));

// Mock fileValidator (factory)
jest.mock('../middlewares/admin/fileValidator.middleware', () => () => (req, res, next) => next());

// Mock ProductCategory model
jest.mock('../models/product-category.model', () => {
  function ProductCategory(doc) { Object.assign(this, doc); }
  ProductCategory.prototype.save = jest.fn().mockImplementation(function() { return Promise.resolve(this); });
  ProductCategory.find = jest.fn().mockResolvedValue([{ _id: '1', title: 'Cat 1' }]);
  ProductCategory.findOne = jest.fn().mockResolvedValue({ _id: '1', title: 'Cat 1' });
  ProductCategory.updateOne = jest.fn().mockResolvedValue({});
  ProductCategory.countDocuments = jest.fn().mockResolvedValue(1);
  return ProductCategory;
});

const ProductCategory = require('../models/product-category.model');
const app = require('../index');
const systemConfig = require('../config/system');

describe('Admin product-category management', () => {
  beforeEach(() => {
  jest.clearAllMocks();
  });
  // Test: lấy danh sách danh mục
  // - Gọi route GET danh mục, mong đợi status 200 và model ProductCategory.find được gọi
  test('GET /admin/products-category/ renders list', async () => {
    jest.setTimeout(10000);
    const res = await request(app).get(`/${systemConfig.prefixAdmin}/products-category`);
    expect(res.statusCode).toBe(200);
    expect(ProductCategory.find).toHaveBeenCalled();
  });

  // Test: tạo danh mục mới
  // - Gửi form multipart (title, position, thumbnail) và mong đợi redirect/200
  // - Kiểm tra ProductCategory.prototype.save đã được gọi
  test('POST /admin/products-category/create creates a category and redirects', async () => {
    const res = await request(app)
      .post(`/${systemConfig.prefixAdmin}/products-category/create`)
      .field('title', 'New Cat')
      .field('position', '')
      .attach('thumbnail', Buffer.from(''), 'thumb.jpg');

    expect([200,302,303]).toContain(res.statusCode);
    expect(ProductCategory.prototype.save).toHaveBeenCalled();
  });

  // Test: cập nhật danh mục
  // - Gọi PATCH với position mới, mong đợi redirect/200 và gọi updateOne
  test('PATCH /admin/products-category/edit/:id updates and redirects', async () => {
    ProductCategory.updateOne.mockResolvedValueOnce({});
    const res = await request(app)
      .patch(`/${systemConfig.prefixAdmin}/products-category/edit/1`)
      .field('position', '2');

    expect([200,302,303]).toContain(res.statusCode);
    expect(ProductCategory.updateOne).toHaveBeenCalled();
  });
});

afterAll(() => {
  // close server created in index.js during tests
  if (global.__SERVER__ && typeof global.__SERVER__.close === 'function') {
    global.__SERVER__.close();
  }
});
