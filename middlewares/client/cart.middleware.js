const Cart = require("../../models/cart.model");
const { getCartCookieOptions } = require("../../helper/cookies");

module.exports.cartId = async (req, res, next) => {
  let cart;
  if (!req.cookies.cartId) {
  const payload = {};
  if (req.user && req.user._id) payload.user_id = req.user._id;
  cart = new Cart(payload);
  await cart.save();

  res.cookie("cartId", cart.id, getCartCookieOptions());
  } else {
    cart = await Cart.findOne({
      _id: req.cookies.cartId
    });

    // Nếu không tìm thấy cart, tạo mới
    if (!cart) {
      const payload = {};
      if (req.user && req.user._id) payload.user_id = req.user._id;
      cart = new Cart(payload);
      await cart.save();
      res.cookie("cartId", cart.id, getCartCookieOptions());
    }
  }

  // Đảm bảo cart luôn tồn tại và có products là mảng
  cart.totalQuantity = Array.isArray(cart.products)
    ? cart.products.reduce((sum, item) => sum + item.quantity, 0)
    : 0;
  res.locals.miniCart = cart;

  next();
}