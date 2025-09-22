/*
  Tests: API Search Controller
  - GET /api/search with keyword: trả về products và pagination (kiểm tra totalItems, totalPages)
*/
const request = require('supertest');

// Mock Product model before loading the app so controllers use the mock
jest.mock('../models/product.model', () => ({
  countDocuments: jest.fn(),
  find: jest.fn()
}));

// Mock Cart used by cart.middleware to avoid DB operations during tests
jest.mock('../models/cart.model', () => {
  function Cart(payload) {
    this.id = 'fake-cart-id';
    this.products = [];
    this.totalQuantity = 0;
    this.save = jest.fn().mockResolvedValue(this);
  }
  Cart.findOne = jest.fn().mockResolvedValue(null);
  return Cart;
});

const Product = require('../models/product.model');
const app = require('../index');

describe('API - Search Controller (main feature)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  // Test: tìm kiếm sản phẩm (API search)
  // - Mock Product.countDocuments để trả về tổng số
  // - Mock Product.find để trả về một đối tượng chainable giống Mongoose (.limit().skip())
  // - Kiểm tra response chứa products và pagination.totalItems
  test('GET /api/search with keyword returns products and pagination', async () => {
    const sampleRows = [
      { _id: 'p1', title: 'Coke', price: 10000 },
      { _id: 'p2', title: 'Pepsi', price: 9000 }
    ];
    Product.countDocuments.mockResolvedValueOnce(10);
    // Return a chainable object so .limit().skip() works as in controller
    Product.find.mockImplementationOnce(() => ({
      limit: (l) => ({
        skip: (s) => Promise.resolve(sampleRows)
      })
    }));

  const res = await request(app).get('/api/search').query({ keyword: 'cola', page: 1, limit: 2 });
  if (res.statusCode !== 200) console.log('DEBUG /api/search body:', res.statusCode, res.body);
  expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(res.body.data).toHaveProperty('products');
    expect(Array.isArray(res.body.data.products)).toBe(true);
    expect(res.body.data.products.length).toBe(2);
    expect(res.body.data.pagination).toHaveProperty('totalItems', 10);
    expect(res.body.data.pagination).toHaveProperty('totalPages');
  }, 10000);
});
