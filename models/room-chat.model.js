const mongoose = require("mongoose");

const roomChatSchema = new mongoose.Schema({
    title: { type: String, required: true },
    typeRoom: { type: String, enum: ['private','public','group','support'], default: 'private' },
    avatar: String,
    status: { type: String, enum: ['active','inactive'], default: 'active' },
    users: [{
        user_id: { type: mongoose.Schema.Types.Mixed, ref: 'User' },
        role: { type: String }
    }],
    deleted: { type: Boolean, default: false },
    deletedAt: Date,
}, { timestamps: true });

const RoomChat = mongoose.model("RoomChat", roomChatSchema, "rooms-chat");

module.exports = RoomChat;