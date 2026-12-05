const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    // unique: mỗi khách hàng chỉ có đúng 1 hội thoại hỗ trợ
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    userName: { type: String, required: true },
    status: { type: String, enum: ['open', 'closed'], default: 'open' },
    lastMessage: { type: String, default: '' },
    lastMessageAt: { type: Date, default: Date.now },
    unreadByAdmin: { type: Number, default: 0 },
    unreadByUser: { type: Number, default: 0 },
    // AI tự trả lời khi true; tắt khi admin nhắn vào hội thoại này,
    // tự bật lại khi admin im lặng quá lâu (xem ADMIN_IDLE_MS trong services/chatService.js)
    aiEnabled: { type: Boolean, default: true },
    // AI tự đánh cờ khi gặp câu hỏi nhạy cảm/khó, để admin biết cần vào xử lý
    needsHuman: { type: Boolean, default: false },
    // Lần cuối admin nhắn — dùng để tự trả hội thoại về cho AI khi admin im lặng quá lâu
    lastAdminReplyAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Conversation', conversationSchema);