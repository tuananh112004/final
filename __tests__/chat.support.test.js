/*
  Tests: Chat support endpoints
  - POST /api/chatbot/start: tạo session chat mới và trả initial message
  - POST /api/chatbot/message: gửi message vào session, lưu và trả response từ AI
  - GET /api/chatbot/history/:sessionId: trả về lịch sử message của session
  - PUT /api/chatbot/end/:sessionId: kết thúc session (đánh dấu completed)
*/
const request = require('supertest');

// Mock Cart middleware dependencies to avoid DB writes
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

// Mock Chatbot model used by controller
jest.mock('../models/chatbot.model', () => {
  function Chatbot(payload) {
    this.sessionId = payload && payload.sessionId ? payload.sessionId : 'sess-1';
    this.userId = payload && payload.userId ? payload.userId : null;
    this.messages = payload && payload.messages ? payload.messages : [];
    this.context = payload && payload.context ? payload.context : {};
    this.status = payload && payload.status ? payload.status : 'active';
    this.save = jest.fn().mockResolvedValue(this);
  }
  Chatbot.findOne = jest.fn();
  Chatbot.find = jest.fn();
  return Chatbot;
});

// Mock AI helper to avoid external calls
jest.mock('../helper/aiChatbot', () => ({
  analyzeIntent: jest.fn(),
  generateResponse: jest.fn(),
  searchProducts: jest.fn(),
  getRecommendations: jest.fn()
}));

const Chatbot = require('../models/chatbot.model');
const aiHelper = require('../helper/aiChatbot');
const app = require('../index');

describe('Chat support endpoints (main features)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  // Test: bắt đầu phiên chat
  // - Gọi POST /api/chatbot/start, mong đợi sessionId và initialMessage
  test('POST /api/chatbot/start creates a new session and returns initial message', async () => {
    const res = await request(app).post('/api/chatbot/start').send({ userId: 'u1' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(res.body).toHaveProperty('sessionId');
    expect(res.body).toHaveProperty('initialMessage');
  });

  // Test: gửi message vào session đã tồn tại
  // - Mock Chatbot.findOne để trả về session
  // - Mock aiHelper.analyzeIntent và generateResponse
  // - Kỳ vọng controller lưu message và trả response từ AI
  test('POST /api/chatbot/message with existing session saves message and returns AI response', async () => {
    // prepare a chat session returned by Chatbot.findOne
    const chatSession = new Chatbot({ sessionId: 'sess-123', messages: [{ role: 'system', content: 'hi' }] });
    Chatbot.findOne.mockResolvedValueOnce(chatSession);

    // mock AI analyzer/response
    aiHelper.analyzeIntent.mockResolvedValueOnce({ intent: 'general_question', entities: [] });
    aiHelper.generateResponse.mockResolvedValueOnce('This is a mocked AI reply');

    const res = await request(app).post('/api/chatbot/message').send({ sessionId: 'sess-123', message: 'Hello' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(res.body).toHaveProperty('response', 'This is a mocked AI reply');
    expect(res.body).toHaveProperty('intent');
    expect(Chatbot.findOne).toHaveBeenCalled();
    expect(chatSession.save).toHaveBeenCalled();
  });

  // Test: lấy lịch sử message của session
  // - Mock Chatbot.findOne trả về session có messages
  // - Kỳ vọng response chứa messages mảng
  test('GET /api/chatbot/history/:sessionId returns messages', async () => {
    const chatSession = new Chatbot({ sessionId: 'sess-999', messages: [{ role: 'user', content: 'q' }] });
    Chatbot.findOne.mockResolvedValueOnce(chatSession);

    const res = await request(app).get('/api/chatbot/history/sess-999');
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(Array.isArray(res.body.messages)).toBe(true);
    expect(res.body.messages.length).toBeGreaterThan(0);
  });

  // Test: kết thúc session chat
  // - Mock Chatbot.findOne -> session
  // - Gọi PUT để đánh dấu completed và kiểm tra session.save được gọi
  test('PUT /api/chatbot/end/:sessionId marks session completed', async () => {
    const chatSession = new Chatbot({ sessionId: 'sess-222', messages: [] });
    Chatbot.findOne.mockResolvedValueOnce(chatSession);

    const res = await request(app).put('/api/chatbot/end/sess-222');
    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    // ensure save was called and status updated
    expect(chatSession.save).toHaveBeenCalled();
    expect(chatSession.status).toBe('completed');
  });
});
