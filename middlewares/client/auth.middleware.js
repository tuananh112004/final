const User = require("../../models/user.model");
const jwtHelper = require('../../helper/jwt');
const logger = require('../../helper/logger');

module.exports.requireAuth = async (req,res,next)=>{
    try {
    // prefer tokenUser cookie, then jwt cookie, then legacy token
    const token = req.cookies.tokenUser || req.cookies.jwt || req.cookies.token;
        if (!token) return res.redirect('/user/login');

        let user = null;
        if (jwtHelper.isJwtLike(token)) {
            const payload = jwtHelper.verify(token);
            if (!payload || !payload.id) return res.redirect('/user/login');
            user = await User.findById(payload.id);
        } else {
            user = await User.findOne({ tokenUser: token });
        }

        if (!user) return res.redirect('/user/login');

        res.locals.user = user;
        req.user = user;
        next();
    } catch (err) {
        logger.error('View auth middleware error', err);
        return res.redirect('/user/login');
    }
}