const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Conversation = require('../models/Conversation');
const { sendMessage, statusPayload } = require('../services/chatService');

/**
 * Socket.io tự verify JWT bằng cách query trực tiếp model User, xử lý được
 * cả 2 dạng payload đang tồn tại trong hệ thống:
 *   - Token khách hàng (authRoutes.js):  jwt.sign({ id: user._id }, ...)
 *   - Token admin      (adminRoutes.js): jwt.sign({ user: { id: admin._id } }, ...)
 */
function initChatSocket(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('Thiếu token'));

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const accountId = decoded.user?.id || decoded.id;
      if (!accountId) return next(new Error('Token không hợp lệ'));

      const account = await User.findById(accountId).select('-password -transferPassword');
      if (!account) return next(new Error('Không tìm thấy tài khoản'));
      if (account.isBlocked) return next(new Error('Tài khoản đã bị khóa'));

      socket.account = account; // Mongoose doc: .id, .fullName, .role
      next();
    } catch (err) {
      next(new Error('Token không hợp lệ'));
    }
  });

  io.on('connection', (socket) => {
    const { account } = socket;
    const isAdmin = account.role === 'admin';

    // Admin tự động vào phòng chung để nhận cập nhật danh sách hội thoại/badge chưa đọc
    if (isAdmin) socket.join('admins');

    // Phòng riêng của từng tài khoản — dùng để bắn thông báo đích danh (giao dịch, nạp tiền...)
    socket.join(`user:${account.id}`);

    // Client xin vào phòng của 1 hội thoại cụ thể. Client nên gọi lại mỗi lần
    // (re)connect, vì khi mất kết nối server sẽ xoá socket khỏi mọi phòng.
    socket.on('join_conversation', async (conversationId, callback) => {
      try {
        const conversation = await Conversation.findById(conversationId);
        if (!conversation) return callback?.({ ok: false, error: 'Không tìm thấy hội thoại' });
        const isOwner = String(conversation.user) === account.id;
        if (!isOwner && !isAdmin) return callback?.({ ok: false, error: 'Không có quyền' });
        socket.join(`conversation:${conversationId}`);
        // Gửi trạng thái hiện tại (AI bật/tắt, đang chờ nhân viên) cho riêng socket này
        socket.emit('conversation_status', statusPayload(conversation));
        callback?.({ ok: true });
      } catch (err) {
        callback?.({ ok: false, error: 'Mã hội thoại không hợp lệ' });
      }
    });

    socket.on('send_message', async (payload, callback) => {
      try {
        const { conversationId, content } = payload || {};
        const conversation = await Conversation.findById(conversationId);
        if (!conversation) throw new Error('Không tìm thấy hội thoại');

        const isOwner = String(conversation.user) === account.id;
        if (!isOwner && !isAdmin) throw new Error('Không có quyền');

        const sender = isAdmin && !isOwner ? 'admin' : 'user';
        const message = await sendMessage({
          conversationId,
          sender,
          senderName: sender === 'admin' ? account.fullName : conversation.userName,
          content,
          io,
        });

        callback?.({ ok: true, message });
      } catch (err) {
        callback?.({ ok: false, error: err.message });
      }
    });

    socket.on('mark_read', async ({ conversationId }) => {
      try {
        const conversation = await Conversation.findById(conversationId);
        if (!conversation) return;
        if (isAdmin) conversation.unreadByAdmin = 0;
        else conversation.unreadByUser = 0;
        await conversation.save();
        io.to('admins').emit('conversation_updated', conversation);
      } catch (err) {
        // bỏ qua
      }
    });
  });
}

module.exports = initChatSocket;