const mongoose = require('mongoose');
const slug = require('mongoose-slug-updater');
mongoose.plugin(slug);

const productSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    barcode: { type: String, unique: true, sparse: true, default: null, trim: true },
    product_category_id: { type: mongoose.Schema.Types.Mixed, ref: 'ProductCategory', default: '' },
    description: { type: String, default: '' },
    price: { type: Number, min: 0, default: 0 },
    discountPercentage: { type: Number, min: 0, max: 100, default: 0 },
    stock: { type: Number, min: 0, default: 0 },
    thumbnail: String,
    status: { type: String, enum: ['active', 'inactive', 'out-of-stock'], default: 'active' },
    position: { type: Number, default: 0 },
    featured: String,
    slug: { type: String, slug: 'title', unique: true },
    deleted: { type: Boolean, default: false },
    embedding: { type: [Number], default: [], index: true },
    createdBy: {
        account_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Account' },
        createdAt: { type: Date, default: Date.now }
    },
    updatedBy: [
        {
            account_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Account' },
            updatedAt: Date
        }
    ],
    deletedBy: {
        account_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Account' },
        deletedAt: Date
    }
}, { timestamps: true });


productSchema.methods.getCategoryIdString = function() {
    const v = this.product_category_id;
    if (!v) return '';
    if (typeof v === 'string') return v;
    if (v._id) return String(v._id);
    if (v.toString) return String(v);
    return '';
}

const Product = mongoose.model('Product', productSchema, 'products');

module.exports = Product;