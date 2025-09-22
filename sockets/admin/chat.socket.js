const Chat = require("../../models/chat.model");
const Account = require("../../models/account.model");
const uploadToCLoudinary = require("../../helper/uploadImageToCloudinary");
const jwtHelper = require('../../helper/jwt');
const logger = require('../../helper/logger');

module.exports = (io) => {
  io.on("connection", async (socket) => {
    logger.info('Admin socket connected', { socketId: socket.id });

    // Authenticate socket: accept JWT in query or cookie 'jwt' or legacy token
    try {
      const token = socket.handshake.query && socket.handshake.query.token
        ? socket.handshake.query.token
        : (socket.handshake.headers.cookie && socket.handshake.headers.cookie.match(/(?:^|; )jwt=([^;]+)/) ? socket.handshake.headers.cookie.match(/(?:^|; )jwt=([^;]+)/)[1] : null) ||
          (socket.handshake.headers.cookie && socket.handshake.headers.cookie.match(/(?:^|; )token=([^;]+)/) ? socket.handshake.headers.cookie.match(/(?:^|; )token=([^;]+)/)[1] : null);

      if (!token) {
        logger.warn('Admin socket authentication failed - no token', { socketId: socket.id });
        socket.emit('ERROR', { message: 'Authentication required' });
        socket.disconnect(true);
        return;
      }

      let account = null;
      if (jwtHelper.isJwtLike(token)) {
        const payload = jwtHelper.verify(token);
        if (!payload || !payload.id) {
          logger.warn('Invalid JWT on socket connect', { socketId: socket.id });
          socket.emit('ERROR', { message: 'Invalid token' });
          socket.disconnect(true);
          return;
        }
        account = await Account.findById(payload.id);
      } else {
        account = await Account.findOne({ token: token, deleted: false });
      }

      if (!account) {
        logger.warn('Socket auth: account not found or deleted', { socketId: socket.id });
        socket.emit('ERROR', { message: 'Account not found' });
        socket.disconnect(true);
        return;
      }

      // attach account info to socket
      socket.accountId = account._id;
      socket.accountName = account.fullName || 'Admin';
    } catch (err) {
      logger.error('Error during socket auth', err);
      socket.emit('ERROR', { message: 'Authentication error' });
      socket.disconnect(true);
      return;
    }

    socket.on("JOIN_ROOM", (roomId) => {
      try {
        if (!roomId) return socket.emit('ERROR', { message: 'Room ID required' });
        socket.join(roomId);
        socket.roomId = roomId;
        logger.info('Admin socket joined room', { socketId: socket.id, roomId });
      } catch (err) {
        logger.error('JOIN_ROOM handler error', err);
        socket.emit('ERROR', { message: 'Could not join room' });
      }
    });

    socket.on("SET_ADMIN_INFO", (adminInfo) => {
      try {
        if (!adminInfo || !adminInfo.accountId) return;
        socket.accountId = adminInfo.accountId;
        socket.accountName = adminInfo.accountName;
        logger.info('Admin info set via socket', { socketId: socket.id, accountId: adminInfo.accountId });
      } catch (err) {
        logger.error('SET_ADMIN_INFO handler error', err);
      }
    });

    socket.on("ADMIN_SEND_MESSAGE", async (data) => {
      try {
        if (!data) return socket.emit('ERROR', { message: 'Invalid message payload' });
        const { content, images: imageBuffers, roomId } = data;
        const accountId = socket.accountId;

        if (!roomId) return socket.emit('ERROR', { message: 'Room ID required' });

        // process uploads safely
        const images = [];
        if (Array.isArray(imageBuffers)){
          for (const buffer of imageBuffers) {
            try {
              if (!buffer) continue;
              const link = await uploadToCLoudinary(buffer);
              images.push(link);
            } catch (upErr) {
              logger.warn('Image upload failed for socket message', upErr);
            }
          }
        }

        const chat = new Chat({
          user_id: accountId,
          room_chat_id: roomId,
          content,
          images,
        });
        await chat.save();
        logger.info('Admin message saved', { socketId: socket.id, roomId, accountId });

        const messageData = {
          accountId,
          fullName: socket.accountName || "Admin",
          content,
          images,
          isAdmin: true
        };

        io.to(roomId).emit("SERVER_RETURN_MESSAGE", messageData);
      } catch (err) {
        logger.error('ADMIN_SEND_MESSAGE handler error', err);
        socket.emit('ERROR', { message: 'Could not send message' });
      }
    });

    socket.on("ADMIN_SEND_TYPING", (type) => {
      try {
        const roomId = socket.roomId;
        if (roomId) {
          io.to(roomId).emit("SERVER_RETURN_TYPING", {
            accountId: socket.accountId,
            fullName: socket.accountName,
            type,
            isAdmin: true
          });
        }
      } catch (err) {
        logger.error('ADMIN_SEND_TYPING handler error', err);
      }
    });
  });
}; 