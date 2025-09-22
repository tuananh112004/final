const systemConfig = require("../../config/system");
const dashboardRoutes = require("./dashboard.route");
const productRoutes = require("./product.route");
const productCategoryRoutes = require("./product-category.route");
const roleRoutes = require("./role.route");
const accountRoutes = require("./account.route");
const authRoutes = require("./auth.route");
const myAccountRoutes = require("./myAccount.route");
const settingRoutes = require("./setting.route");
const chatRoutes = require("./chat.route");
const commentRoutes = require("./comment.route");
const posRoutes = require("./pos.route");
const chatbotRoutes = require("./chatbot.route");
const authMiddleware = require("../../middlewares/admin/auth.middleware");
const authController = require("../../controllers/admin/auth.controller");
const statisticRoutes = require("./statistic.route");
const orderRoutes = require('./order.route');
const routeErrorHandler = require('../../middlewares/routeErrorHandler');
module.exports = (app) => {
    const PATH_ADMIN = "/" + systemConfig.prefixAdmin;

    app.get(PATH_ADMIN, authController.login)

    app.use(PATH_ADMIN + "/dashboard", authMiddleware.requireAuth, routeErrorHandler(dashboardRoutes));

    app.use(PATH_ADMIN + "/products", authMiddleware.requireAuth, routeErrorHandler(productRoutes));

    app.use(PATH_ADMIN + "/products-category", authMiddleware.requireAuth, routeErrorHandler(productCategoryRoutes));

    app.use(PATH_ADMIN + "/roles", authMiddleware.requireAuth, routeErrorHandler(roleRoutes));

    app.use(PATH_ADMIN + "/accounts", authMiddleware.requireAuth, routeErrorHandler(accountRoutes));

    app.use(PATH_ADMIN + "/auth", routeErrorHandler(authRoutes));

    app.use(PATH_ADMIN + "/my-account", authMiddleware.requireAuth, routeErrorHandler(myAccountRoutes));

    app.use(PATH_ADMIN + "/settings", authMiddleware.requireAuth, routeErrorHandler(settingRoutes));

    app.use(PATH_ADMIN + "/chat", authMiddleware.requireAuth, routeErrorHandler(chatRoutes));

    app.use(PATH_ADMIN + "/chatbot", authMiddleware.requireAuth, routeErrorHandler(chatbotRoutes));

    app.use(PATH_ADMIN + "/comments", authMiddleware.requireAuth, routeErrorHandler(commentRoutes));

    app.use(PATH_ADMIN + "/pos", authMiddleware.requireAuth, routeErrorHandler(posRoutes));

    app.use(PATH_ADMIN + "/statistic", authMiddleware.requireAuth, routeErrorHandler(statisticRoutes));

    app.use(PATH_ADMIN + "/order", authMiddleware.requireAuth, routeErrorHandler(orderRoutes));
}