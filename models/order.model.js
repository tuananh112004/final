const mongoose = require("mongoose");

const OrderSchema = new mongoose.Schema({
    cart_id: { type: mongoose.Schema.Types.Mixed, ref: 'Cart' },
    userInfo: {
        fullName: { type: String, required: true },
        phone: { type: String, required: true },
        address: { type: String, required: true }
    },
    status: { type: String, enum: ['pending','cod_pending','shipped','vnpay_pending','paid','cancelled'], default: 'pending' },
    products: [{
    product_id: { type: mongoose.Schema.Types.Mixed, ref: 'Product' },
        price: { type: Number, min: 0 },
        discountPercentage: { type: Number, min: 0, max: 100 },
        quantity: { type: Number, min: 1 },
        title: String,
        thumbnail: String
    }],
    totalAmount: { type: Number, min: 0, default: 0 }
}, { timestamps: true });

const Order = mongoose.model("Order", OrderSchema, "orders");

module.exports = Order;