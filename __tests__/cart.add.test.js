/*
  Tests: Thêm vào giỏ hàng (Cart)
  - POST /api/cart/add/:productId: thêm sản phẩm vào giỏ, kiểm tra success và gọi Cart.findOne
*/
const request = require('supertest');

// Mock Cart model to prevent DB writes from middleware and controller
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

// Mock Product model used in controller
jest.mock('../models/product.model', () => ({
  findOne: jest.fn()
}));

const Cart = require('../models/cart.model');
const Product = require('../models/product.model');
const app = require('../index');

describe('Cart - add to cart (main feature)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  // Test: thêm sản phẩm vào giỏ hàng
  // - Mock Product.findOne trả về sản phẩm tồn tại
  // - Gọi POST /api/cart/add/:productId với quantity và kiểm tra success
  test('POST /api/cart/add/:productId adds product and returns success', async () => {
    const productId = '64a1b2c3d4e5f67890123456'; // valid 24-hex
    // Product exists
    Product.findOne.mockResolvedValueOnce({ _id: productId, title: 'Milo', price: 20000, deleted: false, status: 'active' });

    const res = await request(app)
      .post(`/api/cart/add/${productId}`)
      .send({ quantity: 2 })
      .set('Accept', 'application/json');

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(res.body).toHaveProperty('message');
  // Ensure Cart.findOne was called as controller tries to load the cart
  expect(Cart.findOne).toHaveBeenCalled();
  }, 10000);
});
