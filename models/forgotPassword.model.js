const mongoose = require("mongoose");
const generate = require("../helper/generate");

const forgotPasswordSchema = new mongoose.Schema({
    email: { type: String, required: true, lowercase: true },
    otp: { type: String, required: true },
    expireAt: { type: Date, expires: 180 }
}, { timestamps: true });

const ForgotPassword = mongoose.model("ForgotPassword", forgotPasswordSchema, "forgot-passwords");

module.exports = ForgotPassword;