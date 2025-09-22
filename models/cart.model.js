const mongoose = require("mongoose");

const CartSchema = new mongoose.Schema({
    // Allow guest carts (no user_id) — controllers/middleware may set user_id when user logs in
    user_id: { type: mongoose.Schema.Types.Mixed, ref: 'User', required: false, default: null },
    products:[{
        product_id: { type: mongoose.Schema.Types.Mixed, ref: 'Product', required: true },
        quantity: { type: Number, min: 1, default: 1 }
    }]
}, { timestamps: true });

const Cart = mongoose.model("Cart",CartSchema,"carts");

module.exports = Cart;