/**
 * Kiểm thử tích hợp chức năng Chat hỗ trợ + AI (TC-CH-01 → TC-CH-07)
 *
 * - MongoDB chạy trong bộ nhớ (mongodb-memory-server) -> không đụng vào DB thật
 * - Socket.io server/client THẬT, chạy trên port ngẫu nhiên
 * - Gemini được GIẢ LẬP (thay client giả qua _internal.setClientForTest) -> không tốn quota, kết quả ổn định
 *
 * Chạy:  npm test   (dùng trình chạy test có sẵn của Node >= 20, không cần cài jest)
 */
process.env.JWT_SECRET = 'test-secret';
process.env.GEMINI_API_KEY = 'fake-key-for-test';

// ---------- Giả lập Gemini ----------
const { describe, test, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');

const mockGemini = { mode: 'normal', delayMs: 0, calls: 0, lastContents: null };
const fakeGeminiClient = {
  models: {
    generateContent: async ({ contents }) => {
      mockGemini.calls += 1;
      mockGemini.lastContents = contents;
      if (mockGemini.delayMs) await new Promise((r) => setTimeout(r, mockGemini.delayMs)); // giả lập Gemini mất thời gian soạn
      if (mockGemini.mode === 'fail') {
        throw new Error('{"error":{"code":503,"message":"The model is overloaded","status":"UNAVAILABLE"}}');
      }
      if (mockGemini.mode === 'truncated') {
        return { text: '{"reply": "Bạn vào mục Lịch sử', candidates: [{ finishReason: 'MAX_TOKENS' }] };
      }
      const lastUser = contents[contents.length - 1].parts[0].text;
      if (/tranh chấp|khiếu nại|trừ sai/i.test(lastUser)) {
        return {
          text: JSON.stringify({
            reply: '[CẦN_NHÂN_VIÊN_HỖ_TRỢ] Nhân viên hỗ trợ sẽ liên hệ với bạn sớm.',
            needsHuman: true,
          }),
          candidates: [{ finishReason: 'STOP' }],
        };
      }
      return {
        text: '```json\n{"reply": "Bạn vào mục **Lịch sử** trên thanh menu để xem giao dịch.", "needsHuman": false}\n```',
        candidates: [{ finishReason: 'STOP' }],
      };
    },
  },
};

const http = require('http');
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const { io: ioClient } = require('socket.io-client');
const { MongoMemoryServer } = require('mongodb-memory-server');

const User = require('../models/User');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const chatRoutes = require('../routes/chatRoutes');
const adminChatRoutes = require('../routes/adminChat');
const initChatSocket = require('../socket/chatSocket');
const { sendMessage, _waitForAI } = require('../services/chatService');
const { _internal } = require('../services/aiReply');

_internal.setClientForTest(fakeGeminiClient);

let mongod;
let httpServer;
let io;
let baseUrl;
let user;
let admin;
let userToken;
let adminToken;
const clients = [];

function connectClient(token) {
  return new Promise((resolve, reject) => {
    const socket = ioClient(baseUrl, { auth: { token }, transports: ['websocket'], forceNew: true });
    clients.push(socket);
    socket.on('connect', () => resolve(socket));
    socket.on('connect_error', reject);
  });
}

function waitForEvent(socket, event, predicate = () => true, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Không nhận được sự kiện ${event}`)), timeout);
    const handler = (payload) => {
      if (!predicate(payload)) return;
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(payload);
    };
    socket.on(event, handler);
  });
}

const emitAck = (socket, event, payload) => new Promise((resolve) => socket.emit(event, payload, resolve));

async function api(method, path, token, body) {
  const res = await fetch(`${baseUrl}/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, body: await res.json() };
}

async function freshConversation() {
  await Message.deleteMany({});
  await Conversation.deleteMany({});
  const { body } = await api('GET', '/chat/conversations/me', userToken);
  return body;
}

before(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await Conversation.syncIndexes();

  user = await User.create({
    fullName: 'Nguyễn Văn A', email: 'a@test.vn', password: 'x', transferPassword: 'y', accountNumber: 'enc-0123456789',
  });
  admin = await User.create({
    fullName: 'Admin Hỗ Trợ', email: 'admin@test.vn', password: 'x', transferPassword: 'y', accountNumber: 'enc-0999999999', role: 'admin',
  });
  userToken = jwt.sign({ id: user._id }, process.env.JWT_SECRET);
  adminToken = jwt.sign({ user: { id: admin._id } }, process.env.JWT_SECRET);

  const app = express();
  app.use(express.json());
  app.use('/api/admin/chat', adminChatRoutes);
  app.use('/api/chat', chatRoutes);
  httpServer = http.createServer(app);
  io = new Server(httpServer);
  app.set('io', io);
  initChatSocket(io);
  await new Promise((r) => httpServer.listen(0, r));
  baseUrl = `http://localhost:${httpServer.address().port}`;
});

afterEach(() => {
  mockGemini.mode = 'normal';
  mockGemini.delayMs = 0;
  clients.splice(0).forEach((s) => s.disconnect());
});

after(async () => {
  io.close();
  await new Promise((r) => httpServer.close(r));
  await mongoose.disconnect();
  await mongod.stop();
});

describe('Chat hỗ trợ khách hàng', () => {
  test('Tạo hội thoại: gọi /conversations/me song song nhiều lần chỉ tạo 1 hội thoại', async () => {
    await Conversation.deleteMany({});
    const results = await Promise.all([1, 2, 3].map(() => api('GET', '/chat/conversations/me', userToken)));
    const ids = new Set(results.map((r) => r.body._id));
    assert.equal(ids.size, 1);
    assert.equal(await Conversation.countDocuments({ user: user._id }), 1);
  });

  test('TC-CH-01: Gửi tin nhắn hợp lệ -> lưu DB, cập nhật lastMessage, bắn new_message', async () => {
    const conv = await freshConversation();
    const socket = await connectClient(userToken);
    await emitAck(socket, 'join_conversation', conv._id);

    const received = waitForEvent(socket, 'new_message', (m) => m.sender === 'user');
    const ack = await emitAck(socket, 'send_message', { conversationId: conv._id, content: 'Tôi muốn hỏi về lịch sử giao dịch' });
    assert.equal(ack.ok, true);

    const msg = await received;
    assert.equal(msg.content, 'Tôi muốn hỏi về lịch sử giao dịch');
    assert.equal(await Message.countDocuments({ conversation: conv._id, sender: 'user' }), 1);
    const updated = await Conversation.findById(conv._id);
    assert.equal(updated.lastMessage, 'Tôi muốn hỏi về lịch sử giao dịch');
    await _waitForAI(conv._id);
  });

  test('TC-CH-02: Tin nhắn rỗng / toàn khoảng trắng bị từ chối', async () => {
    const conv = await freshConversation();
    await assert.rejects(sendMessage({ conversationId: conv._id, sender: 'user', senderName: 'A', content: '   ' }), { message: 'Nội dung tin nhắn trống' });
    const res = await api('POST', `/chat/conversations/${conv._id}/messages`, userToken, { content: '   ' });
    assert.equal(res.status, 400);
    assert.equal(res.body.msg, 'Nội dung tin nhắn trống');
    assert.equal(await Message.countDocuments({}), 0);
  });

  test('TC-CH-03: Tin nhắn vượt quá 2000 ký tự bị từ chối', async () => {
    const conv = await freshConversation();
    const res = await api('POST', `/chat/conversations/${conv._id}/messages`, userToken, { content: 'a'.repeat(2001) });
    assert.equal(res.status, 400);
    assert.equal(res.body.msg, 'Tin nhắn quá dài (tối đa 2000 ký tự)');
    assert.equal(await Message.countDocuments({}), 0);

    const ok = await api('POST', `/chat/conversations/${conv._id}/messages`, userToken, { content: 'a'.repeat(2000) });
    assert.equal(ok.status, 201); // đúng 2000 ký tự vẫn hợp lệ (giá trị biên)
    await _waitForAI(conv._id);
  });

  test('TC-CH-04: AI trả lời câu hỏi thông thường, needsHuman = false, không lộ markdown/tag', async () => {
    const conv = await freshConversation();
    const socket = await connectClient(userToken);
    await emitAck(socket, 'join_conversation', conv._id);

    const typing = waitForEvent(socket, 'ai_typing');
    const aiMsg = waitForEvent(socket, 'new_message', (m) => m.sender === 'ai');
    await emitAck(socket, 'send_message', { conversationId: conv._id, content: 'Làm sao để xem lịch sử giao dịch?' });

    await typing;
    const msg = await aiMsg;
    assert.equal(msg.content, 'Bạn vào mục Lịch sử trên thanh menu để xem giao dịch.');
    await _waitForAI(conv._id);
    const updated = await Conversation.findById(conv._id);
    assert.equal(updated.needsHuman, false);
    assert.equal(updated.aiEnabled, true);
  });

  test('TC-CH-05: Câu hỏi nhạy cảm -> needsHuman = true, admin được báo, tag không hiển thị', async () => {
    const conv = await freshConversation();
    const userSocket = await connectClient(userToken);
    const adminSocket = await connectClient(adminToken);
    await emitAck(userSocket, 'join_conversation', conv._id);

    const adminNotified = waitForEvent(adminSocket, 'conversation_needs_human', (c) => c._id === conv._id);
    const userStatus = waitForEvent(userSocket, 'conversation_status', (s) => s.needsHuman === true);
    const aiMsg = waitForEvent(userSocket, 'new_message', (m) => m.sender === 'ai');
    await emitAck(userSocket, 'send_message', { conversationId: conv._id, content: 'Tôi muốn khiếu nại, tài khoản bị trừ sai 5 triệu' });

    const msg = await aiMsg;
    assert.ok(!msg.content.includes('[CẦN_NHÂN_VIÊN_HỖ_TRỢ]'));
    assert.ok(msg.content.includes('Nhân viên hỗ trợ'));
    await adminNotified;
    await userStatus;
    await _waitForAI(conv._id);
    assert.equal((await Conversation.findById(conv._id)).needsHuman, true);

    // Đang chờ nhân viên -> AI KHÔNG tự trả lời tiếp
    const callsBefore = mockGemini.calls;
    await emitAck(userSocket, 'send_message', { conversationId: conv._id, content: 'Bao giờ có người hỗ trợ?' });
    await _waitForAI(conv._id);
    assert.equal(mockGemini.calls, callsBefore);
  });

  test('TC-CH-06: Gemini lỗi tạm thời -> báo bận, needsHuman KHÔNG bị bật, lần sau AI thử lại', async () => {
    const conv = await freshConversation();
    const socket = await connectClient(userToken);
    await emitAck(socket, 'join_conversation', conv._id);

    mockGemini.mode = 'fail';
    const busyMsg = waitForEvent(socket, 'new_message', (m) => m.sender === 'ai');
    await emitAck(socket, 'send_message', { conversationId: conv._id, content: 'Xin chào' });
    assert.ok((await busyMsg).content.includes('đang tạm thời bận'));
    await _waitForAI(conv._id);
    assert.equal((await Conversation.findById(conv._id)).needsHuman, false);

    mockGemini.mode = 'normal';
    const okMsg = waitForEvent(socket, 'new_message', (m) => m.sender === 'ai' && !m.content.includes('bận'));
    await emitAck(socket, 'send_message', { conversationId: conv._id, content: 'Làm sao xem lịch sử?' });
    assert.ok((await okMsg).content.includes('Lịch sử'));
    await _waitForAI(conv._id);
  });

  test('TC-CH-06b: Output bị cắt cụt (MAX_TOKENS) cũng không khóa hội thoại', async () => {
    const conv = await freshConversation();
    mockGemini.mode = 'truncated';
    await api('POST', `/chat/conversations/${conv._id}/messages`, userToken, { content: 'Xem lịch sử ở đâu?' });
    await _waitForAI(conv._id);
    const updated = await Conversation.findById(conv._id);
    assert.equal(updated.needsHuman, false);
    const ai = await Message.findOne({ conversation: conv._id, sender: 'ai' });
    assert.ok(ai.content.includes('đang tạm thời bận'));
  });

  test('TC-CH-07: Admin trả lời -> aiEnabled=false, needsHuman=false, khách nhận realtime', async () => {
    const conv = await freshConversation();
    await Conversation.updateOne({ _id: conv._id }, { needsHuman: true });
    const userSocket = await connectClient(userToken);
    const adminSocket = await connectClient(adminToken);
    await emitAck(userSocket, 'join_conversation', conv._id);
    await emitAck(adminSocket, 'join_conversation', conv._id);

    const received = waitForEvent(userSocket, 'new_message', (m) => m.sender === 'admin');
    const ack = await emitAck(adminSocket, 'send_message', { conversationId: conv._id, content: 'Chào anh A, em đã kiểm tra giao dịch.' });
    assert.equal(ack.ok, true);

    const msg = await received;
    assert.equal(msg.senderName, 'Admin Hỗ Trợ');
    const updated = await Conversation.findById(conv._id);
    assert.equal(updated.aiEnabled, false);
    assert.equal(updated.needsHuman, false);

    // AI đã tắt -> khách nhắn tiếp AI không chen vào
    const callsBefore = mockGemini.calls;
    await emitAck(userSocket, 'send_message', { conversationId: conv._id, content: 'Cảm ơn em' });
    await _waitForAI(conv._id);
    assert.equal(mockGemini.calls, callsBefore);

    // Admin bật lại AI -> khách nhận trạng thái mới
    const status = waitForEvent(userSocket, 'conversation_status', (s) => s.aiEnabled === true);
    const res = await api('PATCH', `/admin/chat/conversations/${conv._id}/enable-ai`, adminToken);
    assert.equal(res.status, 200);
    await status;
  });

  test('Khách gửi nhiều tin liên tiếp -> AI chỉ trả lời 1 lần, dựa trên toàn bộ tin', async () => {
    const conv = await freshConversation();
    const socket = await connectClient(userToken);
    await emitAck(socket, 'join_conversation', conv._id);
    mockGemini.delayMs = 400; // tin thứ 2 tới khi AI vẫn đang soạn câu trả lời cho tin thứ 1
    await emitAck(socket, 'send_message', { conversationId: conv._id, content: 'Chào bạn' });
    await emitAck(socket, 'send_message', { conversationId: conv._id, content: 'Cho mình hỏi cách xem lịch sử' });
    await _waitForAI(conv._id);
    assert.equal(await Message.countDocuments({ conversation: conv._id, sender: 'ai' }), 1);
    const lastTurn = mockGemini.lastContents[mockGemini.lastContents.length - 1].parts[0].text;
    assert.ok(lastTurn.includes('Chào bạn'));
    assert.ok(lastTurn.includes('cách xem lịch sử'));
  });

  test('Bảo mật: khách khác không thể vào phòng / đọc hội thoại của người khác', async () => {
    const conv = await freshConversation();
    const other = await User.create({
      fullName: 'Người Lạ', email: 'b@test.vn', password: 'x', transferPassword: 'y', accountNumber: 'enc-0111111111',
    });
    const otherToken = jwt.sign({ id: other._id }, process.env.JWT_SECRET);
    const socket = await connectClient(otherToken);
    const ack = await emitAck(socket, 'join_conversation', conv._id);
    assert.equal(ack.ok, false);
    const res = await api('GET', `/chat/conversations/${conv._id}/messages`, otherToken);
    assert.equal(res.status, 403);
    const send = await emitAck(socket, 'send_message', { conversationId: conv._id, content: 'hack' });
    assert.equal(send.ok, false);
  });
});

describe('Hàm xử lý output của AI (unit test)', () => {
  test('parseModelOutput: JSON chuẩn, JSON trong code fence, text thường, JSON cụt', () => {
    assert.deepEqual(_internal.parseModelOutput('{"reply":"Xin chào","needsHuman":false}'), { reply: 'Xin chào', needsHuman: false });
    assert.deepEqual(_internal.parseModelOutput('```json\n{"reply":"Hi","needsHuman":true}\n```'), { reply: 'Hi', needsHuman: true });
    assert.deepEqual(_internal.parseModelOutput('[CẦN_NHÂN_VIÊN_HỖ_TRỢ] Vui lòng chờ'), { reply: 'Vui lòng chờ', needsHuman: true });
    assert.equal(_internal.parseModelOutput('{"reply": "Bạn vào'), null);
    assert.equal(_internal.parseModelOutput(''), null);
  });

  test('buildContents: bắt đầu & kết thúc bằng user, gộp tin liên tiếp, bỏ tin báo bận', () => {
    const contents = _internal.buildContents([
      { sender: 'ai', content: 'Tin AI cũ bị cắt đầu lịch sử' },
      { sender: 'user', content: 'A' },
      { sender: 'user', content: 'B' },
      { sender: 'ai', content: _internal.BUSY_REPLY },
      { sender: 'admin', content: 'Em chào anh' },
      { sender: 'user', content: 'C' },
    ]);
    assert.deepEqual(contents.map((c) => c.role), ['user', 'model', 'user']);
    assert.equal(contents[0].parts[0].text, 'A\nB');
    assert.ok(contents[1].parts[0].text.includes('(Nhân viên hỗ trợ)'));
  });
});