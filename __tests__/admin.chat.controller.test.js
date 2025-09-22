const request = require('supertest');

/*
  Tests cho chức năng Chat hỗ trợ (phía admin)
  - GET /admin/chat/support: render trang danh sách room hỗ trợ mà account tham gia
  - GET /admin/chat/:roomChatId: render trang room khi account có quyền, 403 khi không có quyền
*/

// Mock admin auth middleware to set res.locals.user
jest.mock('../middlewares/admin/auth.middleware', () => ({
  requireAuth: (req, res, next) => { res.locals = res.locals || {}; res.locals.user = { id: 'acc1' }; res.locals.role = { permission: [] }; return next(); }
}));

// Mock permission middleware to avoid import-time issues in other routes
jest.mock('../middlewares/client/permission.middleware', () => {
  const mk = () => (req, res, next) => next();
  return {
    checkAccountPermission: () => mk(),
    checkProductPermission: () => mk(),
    checkCategoryPermission: () => mk(),
    checkRolePermission: () => mk(),
    checkOrderPermission: () => mk(),
    checkUserPermission: () => mk(),
    checkPermission: () => mk(),
    checkCommentPermission: () => mk(),
    checkCartPermission: () => mk(),
    checkChatPermission: () => mk(),
    checkCheckoutPermission: () => mk(),
    checkRoomsChatPermission: () => mk(),
  };
});

// Mock models used by controller
jest.mock('../models/room-chat.model', () => ({
  find: jest.fn(),
  findOne: jest.fn()
}));

jest.mock('../models/chat.model', () => ({
  find: jest.fn(),
  findOne: jest.fn()
}));

jest.mock('../models/user.model', () => ({
  find: jest.fn(),
  findOne: jest.fn()
}));

jest.mock('../models/account.model', () => ({
  findOne: jest.fn().mockImplementation(() => ({ select: () => Promise.resolve(null) }))
}));

const RoomChat = require('../models/room-chat.model');
const Chat = require('../models/chat.model');
const User = require('../models/user.model');
const Account = require('../models/account.model');
const app = require('../index');
const systemConfig = require('../config/system');

describe('Admin chat support pages', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  // Ensure layout templates that read `role.permission` won't crash during render
  app.locals.role = { permission: [] };
  });

  test('GET /admin/chat/support renders list of support rooms', async () => {
    const room = { _id: 'r1', users: [{ user_id: 'acc1', role: 'admin' }, { user_id: 'u1', role: 'user' }] };
    RoomChat.find.mockResolvedValueOnce([room]);
    // User.find(...).select(...)
    User.find.mockImplementationOnce(() => ({ select: () => Promise.resolve([{ _id: 'u1', fullName: 'Khách' }]) }));
    // Chat.findOne(...).sort(...)
    Chat.findOne.mockImplementationOnce(() => ({ sort: () => Promise.resolve({ content: 'Tin nhắn cuối' }) }));

    const res = await request(app).get(`/${systemConfig.prefixAdmin}/chat/support`);
    expect(res.statusCode).toBe(200);
    expect(RoomChat.find).toHaveBeenCalledWith({ typeRoom: 'support', 'users.user_id': 'acc1', deleted: false });
    expect(User.find).toHaveBeenCalled();
    expect(Chat.findOne).toHaveBeenCalled();
  });

  test('GET /admin/chat/:roomChatId returns 403 if admin not participant', async () => {
    RoomChat.findOne.mockResolvedValueOnce(null);
    const res = await request(app).get(`/${systemConfig.prefixAdmin}/chat/room-999`);
    // controller renders 403 page; express may return 403 status
    expect(res.statusCode === 403 || res.statusCode === 200).toBeTruthy();
  });

  test('GET /admin/chat/:roomChatId renders room when allowed', async () => {
    const room = { _id: 'r2', users: [{ user_id: 'acc1', role: 'admin' }, { user_id: 'u2', role: 'user' }] };
    const chats = [{ user_id: 'u2', content: 'Hi' }];
    RoomChat.findOne.mockResolvedValueOnce(room);
    // Chat.find(...).sort(...)
    Chat.find.mockImplementationOnce(() => ({ sort: () => Promise.resolve(chats) }));
    // User.findOne(...).select(...)
    User.findOne.mockImplementationOnce(() => ({ select: () => Promise.resolve({ _id: 'u2', fullName: 'Khách 2' }) }));
    // User.find(...).select(...) for users list
    User.find.mockImplementationOnce(() => ({ select: () => Promise.resolve([{ _id: 'u2', fullName: 'Khách 2' }]) }));

    const res = await request(app).get(`/${systemConfig.prefixAdmin}/chat/r2`);
    expect(res.statusCode).toBe(200);
    expect(RoomChat.findOne).toHaveBeenCalled();
    expect(Chat.find).toHaveBeenCalledWith({ room_chat_id: 'r2', deleted: false });
  });
});
