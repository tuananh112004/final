const mongoose = require('mongoose');
const Product = require("../../models/product.model");
const Order = require("../../models/order.model");
const systemConfig = require("../../config/system");

module.exports.index = async (req, res) => {
    res.render("admin/pages/pos/index", {
        pageTitle: "Bán hàng (Quét mã)"
    });
};

module.exports.lookupByBarcode = async (req, res) => {
    try {
        // Nhận cả barcode và code từ query
        const barcodeInput = req.query.barcode || req.query.code;
        if (!barcodeInput || typeof barcodeInput !== "string" || !barcodeInput.trim()) {
            return res.status(400).json({ message: "Thiếu mã vạch" });
        }
        // Loại bỏ khoảng trắng và tìm barcode gần đúng (bắt đầu hoặc kết thúc bằng barcode nhập vào)
        const barcodeRegex = new RegExp(barcodeInput.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
        const product = await Product.findOne({
            barcode: { $regex: barcodeRegex },
            deleted: false,
            status: "active"
        });
        if (!product) {
            return res.status(404).json({ message: "Không tìm thấy sản phẩm" });
        }
        return res.json({
            id: product.id,
            title: product.title,
            price: product.price,
            discountPercentage: product.discountPercentage || 0,
            stock: product.stock,
            thumbnail: product.thumbnail || ""
        });
    } catch (e) {
        return res.status(500).json({ message: "Lỗi server" });
    }
};

module.exports.createOrder = async (req, res) => {
    try {
        const { cart_id, userInfo = {}, products, totalAmount: clientTotal } = req.body;

        if (!Array.isArray(products) || products.length === 0) {
            return res.status(400).json({ message: "Giỏ hàng trống" });
        }

        // validate userInfo (basic)
        if (!userInfo || !userInfo.fullName || String(userInfo.fullName).trim().length < 2) {
            return res.status(400).json({ message: 'Thông tin khách hàng không hợp lệ (fullName)' });
        }
        if (!userInfo.phone || !/^[0-9]{10,11}$/.test(String(userInfo.phone))) {
            return res.status(400).json({ message: 'Số điện thoại khách hàng không hợp lệ' });
        }

        // Basic stock and integrity checks
        const orderProducts = [];
        for (const item of products) {
            if (!item || !item.product_id) return res.status(400).json({ message: 'product_id thiếu' });
            const pid = item.product_id;
            // allow legacy string ids but still validate ObjectId when possible
            if (typeof pid === 'string' && pid.length === 24 && !mongoose.Types.ObjectId.isValid(pid)) {
                return res.status(400).json({ message: `product_id không hợp lệ: ${pid}` });
            }

            const prod = await Product.findOne({ _id: pid, deleted: false });
            if (!prod) {
                return res.status(400).json({ message: `Sản phẩm không tồn tại: ${pid}` });
            }

            // validate quantity
            const qty = Number(item.quantity);
            if (!Number.isInteger(qty) || qty < 1) {
                return res.status(400).json({ message: `Số lượng không hợp lệ cho sản phẩm ${prod.title}` });
            }

            // validate price against product price to avoid tampering
            const price = Number(item.price);
            if (isNaN(price) || price < 0) return res.status(400).json({ message: `Giá không hợp lệ cho sản phẩm ${prod.title}` });
            if (price !== Number(prod.price)) {
                // if merchant allows custom pricing, remove this check; otherwise enforce
                return res.status(400).json({ message: `Giá sản phẩm không khớp cho ${prod.title}` });
            }

            const discount = item.discountPercentage ? Number(item.discountPercentage) : 0;
            if (isNaN(discount) || discount < 0 || discount > 100) return res.status(400).json({ message: `Giảm giá không hợp lệ cho ${prod.title}` });

            if (prod.stock < qty) {
                return res.status(400).json({ message: `Không đủ hàng: ${prod.title}` });
            }

            orderProducts.push({ product_id: pid, price, discountPercentage: discount, quantity: qty });
        }

        // Tính tổng tiền server-side
        const serverTotal = orderProducts.reduce((sum, p) => {
            const disc = p.discountPercentage ? (p.price * p.discountPercentage) / 100 : 0;
            const finalPrice = p.price - disc;
            return sum + finalPrice * p.quantity;
        }, 0);

        // If client provided total amount, verify it matches computed server total
        if (typeof clientTotal !== 'undefined') {
            const clientNum = Number(clientTotal);
            if (isNaN(clientNum) || Math.abs(clientNum - serverTotal) > 0.01) {
                return res.status(400).json({ message: 'Tổng tiền không khớp' });
            }
        }

        const order = new Order({ cart_id: cart_id || '', userInfo: userInfo || {}, products: orderProducts, totalAmount: serverTotal });
        await order.save();

        // Deduct stock (atomic ideally in transaction; here naive approach)
        for (const item of orderProducts) {
            await Product.updateOne({ _id: item.product_id }, { $inc: { stock: -item.quantity } });
        }

        return res.json({ message: "Tạo hóa đơn thành công", order_id: order.id });
    } catch (e) {
        return res.status(500).json({ message: "Lỗi server" });
    }
};


