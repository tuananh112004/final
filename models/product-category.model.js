const mongoose = require("mongoose");
const slug = require("mongoose-slug-updater");
mongoose.plugin(slug);
const productCategory = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    // allow storing either an ObjectId reference or the legacy string ("") so existing data keeps working
    parent_id: { type: mongoose.Schema.Types.Mixed, ref: 'ProductCategory', default: '' },
    description: { type: String, default: '' },
    thumbnail: String,
    status: { type: String, enum: ['active','inactive'], default: 'active' },
    position: { type: Number, default: 0 },
    slug: { type: String, slug: 'title', unique: true },
    deleted: { type: Boolean, default: false },
    deletedAt: Date,
}, { timestamps: true });

const ProductCategory = mongoose.model("ProductCategory",productCategory,"product-category");

module.exports = ProductCategory;