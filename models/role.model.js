const mongoose = require("mongoose");

const roleSchema = new mongoose.Schema({
    title: { type: String, required: true, unique: true },
    description: { type: String, default: '' },
    permission: { type: [String], default: [] },
    deleted: { type: Boolean, default: false },
    deletedAt: Date
}, { timestamps: true });

const Role = mongoose.model("Role", roleSchema, "roles");

module.exports = Role;