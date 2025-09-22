const Product = require("../../models/product.model");
const productsHelper = require("../../helper/product");
const ProductCategory = require("../../models/product-category.model");

//[GET] /api/products
module.exports.index = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const [products, total] = await Promise.all([
      Product.find({ status: "active", deleted: false }).sort({ position: "desc" }).skip(skip).limit(limit),
      Product.countDocuments({ status: "active", deleted: false })
    ]);

    const newProducts = productsHelper.priceNewProducts(products);

    res.json({ success: true, data: { products: newProducts }, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (error) {
    const logger = require('../../helper/logger');
    logger.error('Error in products.index', error);
    res.status(500).json({ success: false, message: "Lỗi server", error: error.message });
  }
};

//[GET] /api/products/:slugProduct
module.exports.detail = async (req, res) => {
  try {
    const slug = req.params.slugProduct;

    const product = await Product.findOne({
      slug: slug,
      deleted: false,
      status: "active"
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy sản phẩm"
      });
    }

    if(product.product_category_id){
      const Category = await ProductCategory.findOne({
        _id: product.product_category_id,
        deleted: false,
        status: "active"
      });
      product.category = Category;
    }
    
    product.priceNew = productsHelper.priceNewProduct(product);

    res.json({
      success: true,
      data: {
        product: product
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Lỗi server",
      error: error.message
    });
  }
};

// [GET] /api/products/category/:slugCategory
module.exports.category = async (req, res) => {
  try {
    const slugCategory = req.params.slugCategory;

    const category = await ProductCategory.findOne({
      slug: slugCategory,
      deleted: false,
      status: "active"
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy danh mục"
      });
    }

    // Collect subcategories iteratively (BFS) to avoid recursion
    const queue = [category.id];
    const listSubCategoryID = [];
    while (queue.length) {
      const current = queue.shift();
      const subs = await ProductCategory.find({ parent_id: current, deleted: false, status: 'active' }).select('_id');
      for (const s of subs) {
        queue.push(s._id);
        listSubCategoryID.push(String(s._id));
      }
    }

    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const query = { product_category_id: { $in: [String(category.id), ...listSubCategoryID] }, status: 'active', deleted: false };
    const [products, total] = await Promise.all([
      Product.find(query).sort({ position: 'desc' }).skip(skip).limit(limit),
      Product.countDocuments(query)
    ]);

    const newProducts = productsHelper.priceNewProducts(products);

    res.json({ success: true, data: { category, products: newProducts }, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } });
  } catch (error) {
    const logger = require('../../helper/logger');
    logger.error('Error in products.category', error);
    res.status(500).json({ success: false, message: "Lỗi server", error: error.message });
  }
};

//[GET] /api/products/categories
module.exports.categories = async (req, res) => {
  try {
    const categories = await ProductCategory.find({
      deleted: false,
      status: "active"
    }).sort({ position: "desc" });

    res.json({
      success: true,
      data: {
        categories: categories
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Lỗi server",
      error: error.message
    });
  }
};
