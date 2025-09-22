const Account = require("../../models/account.model");
const systemConfig = require("../../config/system");
//[GET] /admin/auth/login
module.exports.login = async (req,res)=>{
    res.render("admin/pages/auth/login",{
        pageTitle: "Login Page"
    });
}

//[POST] /admin/auth/login
module.exports.loginPost = async (req,res)=>{
    try {
        const email = req.body.email;
        const password = req.body.password;
        const user = await Account.findOne({ email: email, deleted: false });
        if (!user) {
            req.flash("error", "Tai khoan khong ton tai");
            res.redirect("back");
            return;
        }

        const match = await user.comparePassword(password);
        if (!match) {
            req.flash("error", "Sai password");
            res.redirect("back");
            return;
        }
    if(user.status == "inactive"){
        req.flash("error","Tai khoan bi khoa");
        res.redirect("back");
        return;
    }
    const { getDefaultCookieOptions } = require('../../helper/cookies');
    // keep legacy token cookie for older clients
    res.cookie("token", user.token, getDefaultCookieOptions());
    // issue JWT for modern clients
    const jwtHelper = require('../../helper/jwt');
    const jwtToken = jwtHelper.sign({ id: user._id }, '7d');
    res.cookie('jwt', jwtToken, getDefaultCookieOptions());
    res.redirect(`/${systemConfig.prefixAdmin}/dashboard`);
    } catch (err) {
        // keep existing error handling style (no change requested)
        req.flash('error', 'Có lỗi xảy ra');
        res.redirect('back');
    }
}

//[GET] /admin/auth/logout
module.exports.logout = async (req,res)=>{
    const { getDefaultCookieOptions } = require('../../helper/cookies');
    res.clearCookie("token", getDefaultCookieOptions());
    res.clearCookie("jwt", getDefaultCookieOptions());
    res.redirect(`/${systemConfig.prefixAdmin}/auth/login`);
}