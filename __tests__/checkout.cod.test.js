// /*
//   Tests: Checkout - COD
//   - POST /api/checkout with paymentMethod=cod: tạo đơn COD, trả về status 'cod_pending' và orderId
// */
// const request = require('supertest');

// // Mock Cart model (middleware and controller)
// jest.mock('../models/cart.model', () => {
//   function Cart(payload) {
//     this._id = payload && payload._id ? payload._id : 'cart123';
//     this.products = payload && payload.products ? payload.products : [];
//     this.save = jest.fn().mockResolvedValue(this);
//   }
//   Cart.findOne = jest.fn();
//   Cart.updateOne = jest.fn().mockResolvedValue({});
//   return Cart;
// });

// // Mock Product model
// jest.mock('../models/product.model', () => ({
//   findById: jest.fn(),
//   updateOne: jest.fn()
// }));

// // Mock Order model
// jest.mock('../models/order.model', () => {
//   function Order(data) {
//     this._id = 'orderid123';
//     Object.assign(this, data);
//     this.save = jest.fn().mockResolvedValue(this);
//   }
//   Order.findById = jest.fn();
//   return Order;
// });

// const Cart = require('../models/cart.model');
// const Product = require('../models/product.model');
// const Order = require('../models/order.model');
// const app = require('../index');

// describe('Checkout - COD payment (main feature)', () => {
//   beforeEach(() => {
//     jest.resetAllMocks();
//   });

//   // Test: thanh toán COD
//   // - Mock Cart.findOne để trả về giỏ hàng có 2 item
//   // - Mock Product.findById để trả về thông tin sản phẩm cho từng item
//   // - Gọi POST /api/checkout với paymentMethod=cod và kiểm tra response chứa orderId và status 'cod_pending'
//   test('POST /api/checkout with paymentMethod=cod creates COD order and returns cod_pending', async () => {
//     // Prepare cart with two items
//     const cart = { _id: 'cart123', products: [ { product_id: 'p1', quantity: 2 }, { product_id: 'p2', quantity: 1 } ] };
//   Cart.findOne.mockResolvedValue(cart);

//     // Mock Product.findById for each product
//     Product.findById.mockImplementation(async (id) => {
//       if (String(id) === 'p1') return { _id: 'p1', title: 'Milo', price: 20000, discountPercentage: 0, thumbnail: 't1' };
//       if (String(id) === 'p2') return { _id: 'p2', title: 'Bread', price: 15000, discountPercentage: 10, thumbnail: 't2' };
//       return null;
//     });

//   const res = await request(app)
//       .post('/api/checkout')
//       .set('Cookie', ['cartId=cart123'])
//       .send({ paymentMethod: 'cod', name: 'Customer', phone: '0123456789' })
//       .set('Accept', 'application/json');
//   if (res.statusCode !== 200) console.log('DEBUG /api/checkout body:', res.statusCode, res.body);
//   expect(res.statusCode).toBe(200);
//     expect(res.body).toHaveProperty('success', true);
//     expect(res.body).toHaveProperty('message');
//     expect(res.body.data).toHaveProperty('orderId');
//     expect(res.body.data).toHaveProperty('status', 'cod_pending');

//   // Order construction & save are mocked; response asserts orderId and status above
//   });
// });
/*
  Tests: Checkout - COD
  - POST /api/checkout with paymentMethod=cod: tạo đơn COD, trả về status 'cod_pending' và orderId
*/
const request = require('supertest');

// Mock Cart model (middleware and controller)
jest.mock('../models/cart.model', () => {
  function Cart(payload) {
    this._id = payload && payload._id ? payload._id : 'cart123';
    this.products = payload && payload.products ? payload.products : [];
    this.save = jest.fn().mockResolvedValue(this);
  }
  Cart.findOne = jest.fn();
  Cart.updateOne = jest.fn().mockResolvedValue({});
  return Cart;
});

// Mock Product model
jest.mock('../models/product.model', () => ({
  findById: jest.fn(),
  updateOne: jest.fn()
}));

// Mock Order model
jest.mock('../models/order.model', () => {
  function Order(data) {
    this._id = 'orderid123';
    Object.assign(this, data);
    this.save = jest.fn().mockResolvedValue(this);
  }
  Order.findById = jest.fn();
  return Order;
});

// ✅ Mock client auth middleware để luôn cho qua (tránh 401)
jest.mock('../middlewares/client/apiAuth.middleware', () => ({
  requireAuth: (req, res, next) => {
    req.user = { _id: 'user123', email: 'test@example.com' };
    next();
  }
}));

const Cart = require('../models/cart.model');
const Product = require('../models/product.model');
const Order = require('../models/order.model');
const app = require('../index');

describe('Checkout - COD payment (main feature)', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  test('POST /api/checkout with paymentMethod=cod creates COD order and returns cod_pending', async () => {
    // Prepare cart with two items
    const cart = {
      _id: 'cart123',
      products: [
        { product_id: 'p1', quantity: 2 },
        { product_id: 'p2', quantity: 1 }
      ]
    };
    Cart.findOne.mockResolvedValue(cart);

    // Mock Product.findById for each product
    Product.findById.mockImplementation(async (id) => {
      if (String(id) === 'p1')
        return {
          _id: 'p1',
          title: 'Milo',
          price: 20000,
          discountPercentage: 0,
          thumbnail: 't1'
        };
      if (String(id) === 'p2')
        return {
          _id: 'p2',
          title: 'Bread',
          price: 15000,
          discountPercentage: 10,
          thumbnail: 't2'
        };
      return null;
    });

    const res = await request(app)
      .post('/api/checkout')
      .set('Cookie', ['cartId=cart123'])
      .send({ paymentMethod: 'cod', name: 'Customer', phone: '0123456789' })
      .set('Accept', 'application/json');

    if (res.statusCode !== 200)
      console.log('DEBUG /api/checkout body:', res.statusCode, res.body);

    expect(res.statusCode).toBe(200);
    expect(res.body).toHaveProperty('success', true);
    expect(res.body).toHaveProperty('message');
    expect(res.body.data).toHaveProperty('orderId');
    expect(res.body.data).toHaveProperty('status', 'cod_pending');
  });
});
