// Basic sanitizers and validators
function sanitizeInput(value){
    if(typeof value !== 'string') return '';
    return value.trim().replace(/\s+/g,' ').replace(/<[^>]*>/g,'');
}

function isNumber(value){
    if (value === '' || value === null || typeof value === 'undefined') return false;
    return !isNaN(Number(value));
}

function isInteger(value){
    if(!isNumber(value)) return false;
    return Number.isInteger(Number(value));
}

module.exports.createPost = (req,res,next)=>{
    // sanitize inputs
    req.body.title = sanitizeInput(req.body.title || '');
    req.body.price = (req.body.price || '').toString().trim();
    req.body.discountPercentage = (req.body.discountPercentage || '').toString().trim();
    req.body.stock = (req.body.stock || '').toString().trim();
    req.body.barcode = sanitizeInput(req.body.barcode || '');
    req.body.product_category_id = sanitizeInput(req.body.product_category_id || '');
    req.body.status = sanitizeInput(req.body.status || 'active');
    req.body.position = (req.body.position || '').toString().trim();

    // title required
    if(!req.body.title){
        req.flash('error', 'title: Tiêu đề không được để trống');
        res.redirect('back');
        return;
    }

    // price optional but if present must be a non-negative number
    if(req.body.price !== ''){
        if(!isNumber(req.body.price) || Number(req.body.price) < 0){
            req.flash('error', 'price: Giá không hợp lệ (phải là số >= 0)');
            res.redirect('back');
            return;
        }
    }

    // discountPercentage optional but if present between 0 and 100
    if(req.body.discountPercentage !== ''){
        if(!isNumber(req.body.discountPercentage) || Number(req.body.discountPercentage) < 0 || Number(req.body.discountPercentage) > 100){
            req.flash('error', 'discountPercentage: Phần trăm giảm giá không hợp lệ (0-100)');
            res.redirect('back');
            return;
        }
    }

    // stock optional but if present must be integer >= 0
    if(req.body.stock !== ''){
        if(!isInteger(req.body.stock) || Number(req.body.stock) < 0){
            req.flash('error', 'stock: Số lượng tồn kho không hợp lệ (số nguyên >= 0)');
            res.redirect('back');
            return;
        }
    }

    // position optional numeric
    if(req.body.position !== ''){
        if(!isNumber(req.body.position)){
            req.flash('error', 'position: Vị trí không hợp lệ');
            res.redirect('back');
            return;
        }
    }

    // status must be one of allowed values
    const allowedStatus = ['active','inactive','out-of-stock'];
    if(req.body.status && !allowedStatus.includes(req.body.status)){
        req.flash('error', 'status: Trạng thái không hợp lệ');
        res.redirect('back');
        return;
    }

    // barcode: just sanitize; uniqueness is enforced at DB layer

    next();
}