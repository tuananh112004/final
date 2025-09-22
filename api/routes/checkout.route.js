const express = require('express');
const router = express.Router();
const controller = require("../controllers/checkout.controller");
const { requireAuth } = require("../../middlewares/client/apiAuth.middleware");

// Require authentication for checkout operations
router.get("/", requireAuth, controller.index);
router.post("/", requireAuth, controller.order);
// success and vnpay callback remain public
router.get("/success/:id", controller.success);
router.get("/vnpay-return", controller.vnpayReturn);

module.exports = router;
