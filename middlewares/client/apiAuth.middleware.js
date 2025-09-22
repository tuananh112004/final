const User = require("../../models/user.model");
const jwtHelper = require('../../helper/jwt');
const logger = require('../../helper/logger');

module.exports.requireAuth = async (req, res, next) => {
  try {
    let token = null;

  // prefer tokenUser cookie, then jwt cookie
  if (req.cookies.tokenUser) token = req.cookies.tokenUser;
  else if (req.cookies.jwt) token = req.cookies.jwt;
    // Bearer header
    else if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) token = req.headers.authorization.substring(7);
  // fallback to generic token cookie
  else if (req.cookies.token) token = req.cookies.token;

    if (!token) return res.status(401).json({ success: false, message: 'Chưa đăng nhập' });

    let user = null;
    if (jwtHelper.isJwtLike(token)) {
      const payload = jwtHelper.verify(token);
      if (!payload || !payload.id) {
        logger.warn('Invalid or expired JWT token');
        return res.status(401).json({ success: false, message: 'Token hết hạn hoặc không hợp lệ' });
      }
      user = await User.findById(payload.id);
    } else {
      user = await User.findOne({ $or: [{ tokenUser: token }, { token: token }], deleted: false });
    }

    if (!user) return res.status(401).json({ success: false, message: 'Token không hợp lệ' });
    if (user.status === 'inactive') return res.status(403).json({ success: false, message: 'Tài khoản đang bị khóa' });

    req.user = user;
    res.locals.user = user;
    next();
  } catch (error) {
    logger.error('Auth middleware error:', error);
    res.status(500).json({ success: false, message: 'Lỗi xác thực', error: error.message });
  }
};