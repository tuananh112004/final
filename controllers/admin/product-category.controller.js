const mongoose = require('mongoose');
const ProductCategory = require("../../models/product-category.model");


const createTree = require("../../helper/createTree");

//[GET] /admin/products-category
module.exports.index = async(req,res)=>{
    const find = {
        deleted: false
    }
        // Return plain objects so helpers and templates receive POJOs (stable property enumeration)
        let records = await ProductCategory.find(find).lean();

        // If no records found, try common alternate collection names (diagnostic + fallback)
        if ((!records || records.length === 0) && mongoose.connection && mongoose.connection.db) {
            const altNames = ['productcategories', 'product-categories', 'product_category', 'product_categorys', 'productcategory', 'product-categories'];
            for (const name of altNames) {
                try {
                    const coll = mongoose.connection.db.collection(name);
                    const cnt = await coll.countDocuments({ deleted: false });
                    // debug: alt collection count: removed
                    if (cnt && cnt > 0) {
                        // fetch and use these documents as fallback
                        const docs = await coll.find({ deleted: false }).toArray();
                        records = docs;
                        // attach a flag for the view to indicate fallback
                        res.locals._categoryCollectionFallback = name;
                        break;
                    }
                } catch (e) {
                    // ignore missing collection errors
                }
            }
        }
    const newRecords = createTree(records);
    res.render("admin/pages/product-category/index.pug",{
        pageTitle: "Danh sách sản phẩm",
        records: newRecords
    });
}
//[GET] /admin/products-category/create
module.exports.create = async(req,res)=>{
    const find = {
        deleted: false
    }
    // use .lean() to produce plain objects for createTree
    const records = await ProductCategory.find(find).lean();
    const newRecords = createTree(records);
    res.render("admin/pages/product-category/create.pug",{
        pageTitle: "Danh sách sản phẩm",
        records: newRecords
    });
}
//[POST] /admin/products-category/create
module.exports.createPost = async(req,res)=>{
     try {
        if(req.body.position == ""){
                const cnt = await ProductCategory.countDocuments();
                req.body.position = cnt + 1;
        }
        else{
                req.body.position = parseInt(req.body.position);
        }

        // Sanitize parent_id: empty string from select -> null to avoid CastError
        if (typeof req.body.parent_id !== 'undefined') {
            if (req.body.parent_id === '') req.body.parent_id = null;
        }

        const newProduct = new ProductCategory(req.body);
        await newProduct.save();
        res.redirect(`back`);
     } catch (e) {
         console.error('Error creating product category:', e);
         // flash error when available, otherwise fallback to 500
         if (req.flash) req.flash('error', `Tạo danh mục thất bại: ${e.message}`);
         return res.redirect('back');
     }

}

//[GET] /admin/products-category/edit/:id
module.exports.edit = async(req,res)=>{
    const id = req.params.id;
    const product = await ProductCategory.findOne({_id:id,deleted:false}).lean();
    // fetch list as plain objects for createTree
    const records = await ProductCategory.find({deleted:false}).lean();
    const newRecords = createTree(records);
    res.render("admin/pages/product-category/edit",{
        data: product,
        records: newRecords
    })
}

//[PATCH] /admin/products-category/edit/:id
module.exports.editPatch = async(req,res)=>{
    const id = req.params.id;
    req.body.position = parseInt(req.body.position);
    if(req.file && req.file.filename){
        req.body.thumbnail = `/uploads/${req.file.filename}`;
    }
    try {
        // Sanitize parent_id for edit as well
        if (typeof req.body.parent_id !== 'undefined') {
          if (req.body.parent_id === '') req.body.parent_id = null;
        }

        await ProductCategory.updateOne({_id:id},req.body);
        res.redirect("back");
    } catch (e) {
        console.error('Error updating product category:', e);
        if (req.flash) req.flash('error', `Cập nhật thất bại: ${e.message}`);
        return res.redirect('back');
    }
}
