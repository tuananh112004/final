/*
  Tests: API Chatbot Controller
  - GET /api/chatbot/search-products: trả về danh sách sản phẩm theo truy vấn (kiểm tra shape JSON)
  - GET /api/chatbot/recommendations: trả về danh sách gợi ý dựa trên category hoặc tuỳ chọn
*/
const request = require('supertest');

// Mock the ai helper used by the chatbot controller
jest.mock('../helper/aiChatbot', () => ({
  searchProducts: jest.fn(),
  searchCategories: jest.fn(),
  getRecommendations: jest.fn(),
  analyzeIntent: jest.fn()
}));

// Mock Cart to avoid DB writes from middleware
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

const aiHelper = require('../helper/aiChatbot');
const app = require('../index');

describe('API - Chatbot Controller (main features)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });
  // Test: tìm kiếm sản phẩm qua API chatbot
  // - Mock aiHelper.searchProducts để trả về mảng sản phẩm
  // - Gọi route /api/chatbot/search-products và kiểm tra response shape
  test('GET /api/chatbot/search-products returns products shape', async () => {
    aiHelper.searchProducts.mockResolvedValueOnce([
      { _id: 'p1', title: 'Milo', price: 20000, stock: 5 }
    ]);

    const res = await request(app).get('/api/chatbot/search-products').query({ query: 'milo' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(Array.isArray(res.body.products)).toBe(true);
    expect(res.body.products[0]).toHaveProperty('title', 'Milo');
  });

  // Test: endpoint recommendations
  // - Mock aiHelper.getRecommendations và kiểm tra response
  test('GET /api/chatbot/recommendations returns recommendation list', async () => {
    aiHelper.getRecommendations.mockResolvedValueOnce([
      { _id: 'r1', title: 'Cereal', price: 15000, stock: 10 }
    ]);

    const res = await request(app).get('/api/chatbot/recommendations').query({ preferredCategory: 'breakfast' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(Array.isArray(res.body.recommendations)).toBe(true);
    expect(res.body.recommendations[0]).toHaveProperty('title', 'Cereal');
  });
});
