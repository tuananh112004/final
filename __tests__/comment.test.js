/*
  Tests: Comment API
  - POST /api/comments/create: tạo bình luận mới (kiểm tra response và populated comment)
  - GET /api/comments/product/:product_id: trả về bình luận theo product với phân trang
*/
const request = require('supertest');

// Mock rateLimiter to always allow
jest.mock('../helper/rateLimiter', () => ({ allow: jest.fn(() => true) }));

// Mock Cart model used by middleware to avoid DB writes/timeouts
jest.mock('../models/cart.model', () => {
  function Cart(payload) {
    this.id = 'fake-cart-id';
    this.products = [];
    this.save = jest.fn().mockResolvedValue(this);
  }
  Cart.findOne = jest.fn().mockResolvedValue(null);
  Cart.updateOne = jest.fn().mockResolvedValue({});
  return Cart;
});

// Mock Product and Comment models
jest.mock('../models/product.model', () => ({
  find: jest.fn(),
  findOne: jest.fn(),
  findById: jest.fn()
}));

jest.mock('../models/comment.model', () => {
  function Comment(payload) {
    this._id = 'c1';
    Object.assign(this, payload);
    this.save = jest.fn().mockResolvedValue(this);
  }
  Comment.findById = jest.fn();
  Comment.find = jest.fn();
  Comment.findByIdAndUpdate = jest.fn();
  Comment.countDocuments = jest.fn();
  Comment.updateMany = jest.fn();
  Comment.find.mockResolvedValue([]);
  return Comment;
});

// Mock auth middleware to inject req.user
jest.mock('../middlewares/client/apiAuth.middleware', () => ({
  requireAuth: (req, res, next) => { req.user = { _id: 'u1', fullName: 'Test User' }; next(); }
}));

const Product = require('../models/product.model');
const Comment = require('../models/comment.model');
const app = require('../index');

// Ensure mocked rateLimiter allow returns true in case of module cache quirks
const rateLimiter = require('../helper/rateLimiter');

describe('Comments (main features)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    if (rateLimiter && rateLimiter.allow && rateLimiter.allow.mockImplementation) {
      rateLimiter.allow.mockImplementation(() => true);
    }
  });

  // Test: tạo bình luận bình thường
  // - Mock Product tìm sản phẩm tồn tại
  // - Mock Comment.findById(...).populate(...) để trả về comment đã populate
  // - Gọi POST /api/comments/create và kiểm tra status 201 và payload comment
  test('POST /api/comments/create creates a normal comment (no violation)', async () => {
    const productId = '64a1b2c3d4e5f67890123456';
  Product.find.mockResolvedValueOnce([ { _id: productId } ]);
  Product.findOne.mockResolvedValueOnce({ _id: productId, title: 'Milo', deleted: false, status: 'active' });

  // Mock Comment.findById(...).populate(...) to return the populated comment
  const populatedComment = { _id: 'c1', content: 'Sản phẩm tốt', user_id: { fullName: 'Test User' } };
  Comment.findById.mockImplementationOnce(() => ({ populate: () => Promise.resolve(populatedComment) }));

    const res = await request(app)
      .post('/api/comments/create')
      .send({ content: 'Sản phẩm tốt', product_id: productId, rating: 5 })
      .set('Accept', 'application/json');

    expect(res.statusCode).toBe(201);
    expect(res.body).toHaveProperty('success', true);
    expect(res.body).toHaveProperty('message');
    expect(res.body).toHaveProperty('comment');
  });

  // Test: lấy bình luận theo product với phân trang
  // - Mock Comment.find chuỗi trả về comments và replies
  // - Mock Comment.countDocuments để trả về tổng
  // - Gọi GET và kiểm tra response chứa comments mảng
  test('GET /api/comments/product/:product_id returns comments with pagination', async () => {
    const productId = '64a1b2c3d4e5f67890123456';
    const comment = { _id: 'c1', content: 'Nice', user_id: { fullName: 'Test User' } };
    // First Comment.find(...) chainable returning comments
    Comment.find.mockImplementationOnce(() => ({
      populate: () => ({
        sort: () => ({
          skip: () => ({
            limit: () => Promise.resolve([comment])
          })
        })
      })
    }));
    // Second Comment.find(...) for replies -> return chainable with populate().sort() -> resolves to []
    Comment.find.mockImplementationOnce(() => ({
      populate: () => ({
        sort: () => Promise.resolve([])
      })
    }));
    Comment.countDocuments.mockResolvedValueOnce(1);

    const res = await request(app).get(`/api/comments/product/${productId}`).query({ page: 1, limit: 10 });
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(Array.isArray(res.body.comments)).toBe(true);
  });
});

