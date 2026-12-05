const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth'); // gắn req.user = { id } — không có fullName, nên cần tự query khi cần
const User = require('../models/User');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const { sendMessage } = require('../services/chatService');

// Route dành cho KHÁCH HÀNG (mount ở /api/chat, bảo vệ bởi middleware `auth` thường)
// Trang admin dùng file routes/adminChat.js riêng (bảo vệ bởi `adminAuth`).

// Lấy hoặc tạo hội thoại hỗ trợ của chính người dùng đang đăng nhập
router.get('/conversations/me', auth, async (req, res) => {
  try {
    let conversation = await Conversation.findOne({ user: req.user.id });
    if (!conversation) {
      // auth.js chỉ có req.user.id, cần lấy fullName từ DB để lưu vào hội thoại
      const user = await User.findById(req.user.id).select('fullName');
      if (!user) return res.status(404).json({ msg: 'Không tìm thấy người dùng' });

      // Dùng upsert (nguyên tử) thay vì create: React StrictMode / mở nhiều tab gọi
      // route này 2 lần cùng lúc sẽ KHÔNG còn tạo ra 2 hội thoại trùng cho 1 người dùng.
      try {
        conversation = await Conversation.findOneAndUpdate(
          { user: req.user.id },
          { $setOnInsert: { user: req.user.id, userName: user.fullName } },
          { upsert: true, new: true, setDefaultsOnInsert: true }
        );
      } catch (err) {
        if (err.code !== 11000) throw err; // trùng khóa do request song song -> lấy bản đã tạo
        conversation = await Conversation.findOne({ user: req.user.id });
      }
    }
    res.json(conversation);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});

// Lấy lịch sử tin nhắn — chỉ chủ hội thoại mới xem được ở route này
router.get('/conversations/:id/messages', auth, async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) return res.status(404).json({ msg: 'Không tìm thấy hội thoại' });

    if (String(conversation.user) !== req.user.id) {
      return res.status(403).json({ msg: 'Không có quyền truy cập' });
    }

    const messages = await Message.find({ conversation: conversation._id }).sort({ createdAt: 1 });
    res.json(messages);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});

// Gửi tin nhắn qua REST (dự phòng khi socket chưa kết nối kịp, ví dụ tin nhắn đầu tiên)
router.post('/conversations/:id/messages', auth, async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) return res.status(404).json({ msg: 'Không tìm thấy hội thoại' });

    if (String(conversation.user) !== req.user.id) {
      return res.status(403).json({ msg: 'Không có quyền truy cập' });
    }

    const message = await sendMessage({
      conversationId: conversation._id,
      sender: 'user',
      senderName: conversation.userName, // đã lưu sẵn từ lúc tạo hội thoại — auth.js không cấp fullName
      content: req.body.content,
      io: req.app.get('io'),
    });

    res.status(201).json(message);
  } catch (err) {
    res.status(400).json({ msg: err.message || 'Lỗi server' });
  }
});

// Đánh dấu đã đọc phía khách hàng
router.patch('/conversations/:id/read', auth, async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) return res.status(404).json({ msg: 'Không tìm thấy hội thoại' });

    if (String(conversation.user) !== req.user.id) {
      return res.status(403).json({ msg: 'Không có quyền truy cập' });
    }

    conversation.unreadByUser = 0;
    await conversation.save();
    req.app.get('io')?.to('admins').emit('conversation_updated', conversation);
    res.json(conversation);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});

module.exports = router;