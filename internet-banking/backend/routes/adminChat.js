const express = require('express');
const router = express.Router();
const adminAuth = require('../middleware/adminAuth'); // middleware hiện có của bạn — gắn req.admin (User doc, role admin)
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const { sendMessage, emitStatus } = require('../services/chatService');

// Route dành cho ADMIN (mount ở /api/admin/chat, bảo vệ bởi `adminAuth` — giống adminRoutes.js hiện có)

// Danh sách toàn bộ hội thoại — ưu tiên hội thoại "cần xử lý" lên đầu, rồi mới đến mới nhất
router.get('/conversations', adminAuth, async (req, res) => {
  try {
    const conversations = await Conversation.find().sort({ needsHuman: -1, lastMessageAt: -1 });
    res.json(conversations);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});

// Lịch sử tin nhắn của 1 hội thoại bất kỳ
router.get('/conversations/:id/messages', adminAuth, async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) return res.status(404).json({ msg: 'Không tìm thấy hội thoại' });

    const messages = await Message.find({ conversation: conversation._id }).sort({ createdAt: 1 });
    res.json(messages);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});

// Admin trả lời một hội thoại
router.post('/conversations/:id/messages', adminAuth, async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) return res.status(404).json({ msg: 'Không tìm thấy hội thoại' });

    const message = await sendMessage({
      conversationId: conversation._id,
      sender: 'admin',
      senderName: req.admin.fullName,
      content: req.body.content,
      io: req.app.get('io'),
    });

    res.status(201).json(message);
  } catch (err) {
    res.status(400).json({ msg: err.message || 'Lỗi server' });
  }
});

// Đánh dấu đã đọc phía admin
router.patch('/conversations/:id/read', adminAuth, async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) return res.status(404).json({ msg: 'Không tìm thấy hội thoại' });

    conversation.unreadByAdmin = 0;
    await conversation.save();
    req.app.get('io')?.to('admins').emit('conversation_updated', conversation);
    res.json(conversation);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});

// Trả hội thoại về cho AI — dùng khi admin đã xử lý xong vấn đề khó,
// muốn để AI tiếp tục tự trả lời các câu hỏi thông thường tiếp theo
router.patch('/conversations/:id/enable-ai', adminAuth, async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) return res.status(404).json({ msg: 'Không tìm thấy hội thoại' });

        conversation.aiEnabled = true;
    conversation.needsHuman = false;
    await conversation.save();

    const io = req.app.get('io');
    io?.to('admins').emit('conversation_updated', conversation);
    emitStatus(io, conversation); // báo cho khách: trợ lý AI đã hoạt động lại
    res.json(conversation);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});

module.exports = router;