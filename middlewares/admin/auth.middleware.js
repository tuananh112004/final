const Account = require("../../models/account.model");
const Role = require("../../models/role.model");
const systemConfig = require("../../config/system");
const jwtHelper = require('../../helper/jwt');
const logger = require('../../helper/logger');

// Admin auth: supports legacy DB token (cookie 'token') and JWTs.
module.exports.requireAuth = async (req, res, next) => {
    // Accept new 'jwt' cookie, legacy 'token' cookie, or Authorization header
    const token = req.cookies.jwt || req.cookies.token || (req.headers.authorization && req.headers.authorization.startsWith('Bearer ') ? req.headers.authorization.substring(7) : null);

    if (!token) {
        return res.redirect(`/${systemConfig.prefixAdmin}/auth/login`);
    }

    try {
        let user = null;

        // If token looks like JWT, verify signature and extract payload
        if (jwtHelper.isJwtLike(token)) {
            const payload = jwtHelper.verify(token);
            if (!payload || !payload.id) {
                logger.warn('Invalid JWT token for admin auth');
                return res.redirect(`/${systemConfig.prefixAdmin}/auth/login`);
            }
            user = await Account.findById(payload.id);
        } else {
            // legacy token stored in DB
            user = await Account.findOne({ token: token });
        }

        if (!user) {
            logger.info('Admin auth failed - user not found for token');
            return res.redirect(`/${systemConfig.prefixAdmin}/auth/login`);
        }

        const role = await Role.findOne({ _id: user.role_id }).select("title permission");
        if (!role) {
            logger.warn('Admin auth failed - role not found', { userId: user._id });
            return res.redirect(`/${systemConfig.prefixAdmin}/auth/login`);
        }

        // attach user and role with permissions for RBAC
        req.user = user;
        req.role = role;
        req.user.permission = role.permission || [];

        res.locals.user = user;
        res.locals.role = role;

        next();
    } catch (error) {
        logger.error('Auth middleware error:', error);
        return res.redirect(`/${systemConfig.prefixAdmin}/auth/login`);
    }
};