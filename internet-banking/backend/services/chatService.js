const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const aiReplyService = require('./aiReply');

const MAX_MESSAGE_LENGTH = 2000;
// Admin im lặng quá thời gian này thì tin nhắn mới của khách được trả về cho AI
const ADMIN_IDLE_MS = Number(process.env.ADMIN_IDLE_MINUTES || 10) * 60 * 1000;

// Trạng thái AI theo từng hội thoại (trong bộ nhớ): đảm bảo mỗi hội thoại chỉ có
// 1 lượt AI chạy tại một thời điểm. Nếu khách gửi thêm tin trong lúc AI đang
// soạn, câu trả lời cũ bị bỏ và AI soạn lại 1 lần dựa trên toàn bộ tin mới.
const aiRuns = new Map(); // conversationId -> { pending: boolean, promise }

function statusPayload(conversation) {
  return {
    conversationId: String(conversation._id),
    aiEnabled: conversation.aiEnabled !== false,
    needsHuman: Boolean(conversation.needsHuman),
  };
}

function emitStatus(io, conversation) {
  if (!io) return;
  io.to(`conversation:${conversation._id}`).emit('conversation_status', statusPayload(conversation));
}

/**
 * Tạo 1 tin nhắn, cập nhật hội thoại, và bắn sự kiện realtime qua Socket.io.
 * Dùng chung cho cả REST route và socket handler để tránh trùng logic.
 */
async function sendMessage({ conversationId, sender, senderName, content, io }) {
  const conversation = await Conversation.findById(conversationId);
  if (!conversation) throw new Error('Không tìm thấy hội thoại');

  const trimmed = typeof content === 'string' ? content.trim() : '';
  if (!trimmed) throw new Error('Nội dung tin nhắn trống');
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    throw new Error(`Tin nhắn quá dài (tối đa ${MAX_MESSAGE_LENGTH} ký tự)`);
  }

  const message = await Message.create({
    conversation: conversationId,
    sender,
    senderName: senderName || (sender === 'admin' ? 'Nhân viên hỗ trợ' : 'Khách hàng'),
    content: trimmed,
  });

  // Admin đã vào xử lý -> tắt AI cho hội thoại này, tránh "đá nhau" với admin
  let statusChanged = false;
  if (sender === 'admin') {
    statusChanged = conversation.aiEnabled !== false || conversation.needsHuman;
    conversation.aiEnabled = false;
    conversation.needsHuman = false;
    conversation.lastAdminReplyAt = new Date();
  }

  // AI đang tắt vì admin từng trả lời, nhưng admin đã im lặng quá lâu -> trả lại cho AI,
  // tránh khách nhắn mãi mà không ai phản hồi
  if (sender === 'user' && conversation.aiEnabled === false && !conversation.needsHuman) {
    const lastAdmin = conversation.lastAdminReplyAt ? new Date(conversation.lastAdminReplyAt).getTime() : 0;
    if (Date.now() - lastAdmin > ADMIN_IDLE_MS) {
      conversation.aiEnabled = true;
      statusChanged = true;
    }
  }

  conversation.lastMessage = trimmed.slice(0, 200);
  conversation.lastMessageAt = new Date();
  if (sender === 'user') conversation.unreadByAdmin += 1;
  if (sender === 'admin' || sender === 'ai') conversation.unreadByUser += 1;
  await conversation.save();

  if (io) {
    io.to(`conversation:${conversationId}`).emit('new_message', message);
    io.to('admins').emit('conversation_updated', conversation);
    if (statusChanged) emitStatus(io, conversation);
  }

  // Chỉ để AI tự trả lời khi AI đang bật VÀ hội thoại chưa bị chuyển cho nhân viên
  if (sender === 'user' && conversation.aiEnabled !== false && !conversation.needsHuman) {
    scheduleAIReply(String(conversationId), io);
  }

  return message;
}

function scheduleAIReply(conversationId, io) {
  const existing = aiRuns.get(conversationId);
  if (existing) {
    existing.pending = true; // AI đang soạn -> đánh dấu cần soạn lại với tin mới
    return existing.promise;
  }

  const state = { pending: false, promise: null };
  aiRuns.set(conversationId, state);

  state.promise = (async () => {
    try {
      do {
        state.pending = false;
        await triggerAIReply(conversationId, io, state);
      } while (state.pending);
    } catch (err) {
      console.error('[AI] Lỗi khi AI trả lời:', err.message);
    } finally {
      aiRuns.delete(conversationId);
      if (io) io.to(`conversation:${conversationId}`).emit('ai_typing_stop', { conversationId });
    }
  })();

  return state.promise;
}

async function triggerAIReply(conversationId, io, state = { pending: false }) {
  // Báo NGAY cho khách là AI đang soạn (hiện 3 chấm), trước khi gọi Gemini
  if (io) io.to(`conversation:${conversationId}`).emit('ai_typing', { conversationId });

  const { reply, needsHuman, infraError, skip } = await aiReplyService.generateAIReply(conversationId);
  if (skip) return;

  // Khách vừa gửi thêm tin trong lúc AI đang soạn -> bỏ câu trả lời cũ, vòng lặp sẽ soạn lại
  if (state.pending) return;

  const conversation = await Conversation.findById(conversationId);
  // Trong lúc chờ AI, admin có thể đã nhắn vào (aiEnabled=false) -> để admin xử lý
  if (!conversation || conversation.aiEnabled === false || conversation.needsHuman) return;

  // Lỗi hạ tầng (Gemini quá tải/timeout...) KHÔNG phải câu hỏi khó -> không đụng tới needsHuman,
  // để lần nhắn sau AI vẫn tự thử lại bình thường (TC-CH-06).
  const escalate = !infraError && needsHuman;
  if (escalate) {
    conversation.needsHuman = true;
    await conversation.save();
  }

  await sendMessage({
    conversationId,
    sender: 'ai',
    senderName: 'Trợ lý ảo',
    content: reply,
    io,
  });

  if (escalate && io) {
    const fresh = await Conversation.findById(conversationId);
    io.to('admins').emit('conversation_needs_human', fresh);
    emitStatus(io, fresh);
  }
}

module.exports = {
  sendMessage,
  statusPayload,
  emitStatus,
  MAX_MESSAGE_LENGTH,
  // export để test có thể chờ AI chạy xong
  _waitForAI: (conversationId) => aiRuns.get(String(conversationId))?.promise || Promise.resolve(),
};