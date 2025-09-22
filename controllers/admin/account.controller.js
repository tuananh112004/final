const Account = require("../../models/account.model");
const Role = require("../../models/role.model");
const systemConfig = require("../../config/system");


//[GET] /account
module.exports.index = async (req,res)=>{
    const records = await Account.find({deleted: false});
    for(const record of records){
        const role = await Role.findOne({_id: record.role_id});
        record.role = role;
    }


    res.render("admin/pages/account/index",{
        pageTitle: "Danh sách tài khoản",
        records:records
    });
}

//[GET] /account/create
module.exports.create = async (req,res)=>{
    const roles = await Role.find({deleted: false});
    
    res.render("admin/pages/account/create",{
        pageTitle: "Tao moi tài khoản",
        roles: roles
    });
}

//[POST] /account/create
module.exports.createPost = async (req,res)=>{
    // Validate role exists
    const roleId = req.body.role_id;
    if (roleId) {
        const role = await Role.findOne({_id: roleId, deleted: false});
        if (!role) {
            // invalid role, abort
            return res.redirect('back');
        }
    }

    // Account model will hash password on save
    const newAccount = new Account(req.body);
    await newAccount.save();
    res.redirect("back");
}

//[GET] /account/edit/:id
module.exports.edit = async (req,res)=>{
    const id = req.params.id;
    const roles = await Role.find({deleted: false});
    const record = await Account.findOne({
        deleted: false,
        _id: id
    });

    res.render("admin/pages/account/edit",{
        pageTitle: "cap nhat tài khoản",
        roles: roles,
        data: record
    });
}

//[Patch] /account/edit/:id
module.exports.editPatch = async (req,res)=>{
    // To ensure pre-save middleware runs for password hashing, load the document and save it.
    const id = req.params.id;
    const record = await Account.findById(id);
    if (!record) {
        return res.redirect('back');
    }

    // If role is being updated, validate it exists
    if (req.body.role_id && String(req.body.role_id) !== String(record.role_id)) {
        const role = await Role.findOne({_id: req.body.role_id, deleted: false});
        if (!role) return res.redirect('back');
    }

    // apply fields
    for (const key in req.body) {
        if (Object.prototype.hasOwnProperty.call(req.body, key)) {
            record[key] = req.body[key];
        }
    }

    await record.save();
    res.redirect('back');
}