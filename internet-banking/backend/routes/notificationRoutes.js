const express = require('express');
const router = express.Router();

const auth = require('../middleware/auth');
const Notification = require('../models/Notification');

// Số thông báo tối đa trả về cho chuông ở Navbar — đủ dùng cho 1 dropdown,
// tránh tải cả lịch sử dài vô hạn mỗi lần mở trang.
const NOTIFICATIONS_LIMIT = 30;

// ===============================
// Danh sách thông báo gần đây + số chưa đọc
// ===============================
router.get('/', auth, async (req, res) => {
  try {
    const [items, unreadCount] = await Promise.all([
      Notification.find({ user: req.user.id })
        .sort({ createdAt: -1 })
        .limit(NOTIFICATIONS_LIMIT)
        .lean(),
      Notification.countDocuments({ user: req.user.id, read: false }),
    ]);

    res.json({ items, unreadCount });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});

// ===============================
// Đánh dấu TẤT CẢ thông báo đã đọc — gọi khi người dùng mở dropdown chuông
// ===============================
router.patch('/read-all', auth, async (req, res) => {
  try {
    await Notification.updateMany(
      { user: req.user.id, read: false },
      { $set: { read: true } }
    );
    res.json({ msg: 'Đã đánh dấu đã đọc' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});

// ===============================
// Xóa toàn bộ thông báo của chính mình
// ===============================
router.delete('/', auth, async (req, res) => {
  try {
    await Notification.deleteMany({ user: req.user.id });
    res.json({ msg: 'Đã xóa tất cả thông báo' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});

module.exports = router;