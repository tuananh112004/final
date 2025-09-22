const mongoose = require("mongoose");
const generate = require("../helper/generate");

const userSchema = new mongoose.Schema({
    fullName: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true, unique: true, required: true },
    password: { type: String, required: true },
    avatar: String,
    tokenUser: {
        type: String,
        default: generate.generateRandomString(30)
    },
    phone: { type: String },
    friendList: [
        {
            user_id: { type: mongoose.Schema.Types.Mixed, ref: 'User' },
            room_chat_id: { type: mongoose.Schema.Types.Mixed, ref: 'RoomChat' }
        }
    ],
    statusOnline: { type: String, enum: ['online', 'offline', 'away'], default: 'offline' },
    acceptFriends: { type: [mongoose.Schema.Types.Mixed], default: [] },
    requestFriends: { type: [mongoose.Schema.Types.Mixed], default: [] },
    status: {
        type: String,
        enum: ['active', 'inactive', 'banned'],
        default: "active"
    },
    deleted: {
        type: Boolean,
        default: false
    },
    deletedAt: Date,
}, { timestamps: true });

const User = mongoose.model("User", userSchema, "users");

module.exports = User;