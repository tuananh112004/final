const Role = require("../../models/role.model");
const systemConfig = require("../../config/system");
const { normalizePermissions, isValidPermission } = require("../../helper/rbac");

//[GET] /admin/roles
module.exports.index = async (req,res)=>{
    const records = await Role.find({deleted:false});
    res.render("admin/pages/roles/index",{
        pageTitle:"Tong quan",
        records: records
    });
}


//[GET] /admin/roles/create
module.exports.create = async (req,res)=>{
    res.render("admin/pages/roles/create",{
        pageTitle:"Tong quan"
    });
}

//[POST] /admin/roles/create
module.exports.createPost = async (req,res)=>{
    // debug removed
    // normalize permissions if provided
    if (req.body.permission) {
        try {
            const perms = Array.isArray(req.body.permission)
                ? req.body.permission
                : JSON.parse(req.body.permission);
            // normalizePermissions already filters invalids, but keep safe-check
            const norm = Array.from(normalizePermissions(perms));
            req.body.permission = norm.filter(p => isValidPermission(p));
        } catch (err) {
            req.body.permission = [];
        }
    }

    const newRole = new Role(req.body);
    await newRole.save();
    res.redirect(`/${systemConfig.prefixAdmin}/roles`);
}

//[GET] /admin/roles/edit/:id
module.exports.edit = async (req,res)=>{
    const id = req.params.id;
    const record = await Role.findOne({_id:id,deleted: false});
    // debug removed
    // res.send("123");
    res.render("admin/pages/roles/edit",{
        pageTitle:"Tong quan",
        data: record
    });
    
}

//[PATCH] /admin/roles/edit/:id
module.exports.editPatch = async (req,res)=>{
    const id = req.params.id;
    // normalize permissions if present
    if (req.body.permission) {
        try {
            const perms = Array.isArray(req.body.permission)
                ? req.body.permission
                : JSON.parse(req.body.permission);
            const norm = Array.from(normalizePermissions(perms));
            req.body.permission = norm.filter(p => isValidPermission(p));
        } catch (err) {
            req.body.permission = [];
        }
    }

    const record = await Role.updateOne({_id:id},req.body);
    res.redirect("back");
}

//[GET] /admin/roles/permission
module.exports.permission = async (req,res)=>{
    const records = await Role.find({deleted:false});
    res.render("admin/pages/roles/permission",{
        pageTitle:"Tong quan",
        records: records
    })
}
//[PATCH] /admin/roles/permission
module.exports.permissionPatch = async (req,res)=>{
    // debug removed
    let permissions = [];
    try {
        permissions = JSON.parse(req.body.permissions);
        if (!Array.isArray(permissions)) permissions = [];
    } catch (err) {
        permissions = [];
    }

    for (const item of permissions){
        const perms = Array.isArray(item.permission)
            ? item.permission
            : (typeof item.permission === 'string' ? JSON.parse(item.permission) : []);
        const norm = Array.from(normalizePermissions(perms)).filter(p => isValidPermission(p));
        await Role.updateOne(
            { _id: item.id },
            { permission: norm }
        );
    }
    res.redirect("back");
}