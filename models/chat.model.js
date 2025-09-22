const mongoose = require("mongoose");

const ChatSchema = new mongoose.Schema({
    user_id: { type: mongoose.Schema.Types.Mixed, ref: 'User', required: true },
    content: { type: String, required: true },
    images: { type: [String], default: [] },
    room_chat_id: { type: mongoose.Schema.Types.Mixed, ref: 'RoomChat' },
    deleted: { type: Boolean, default: false },
    deletedAt: Date
}, { timestamps: true });

const Chat = mongoose.model("Chat", ChatSchema, "chats");

module.exports = Chat;