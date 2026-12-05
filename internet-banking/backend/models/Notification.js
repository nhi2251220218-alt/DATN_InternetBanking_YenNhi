const mongoose = require('mongoose');

// Thông báo real-time cho người dùng (chuông 🔔 ở Navbar) — TRƯỚC ĐÂY hoàn
// toàn không có model này: thông báo chỉ tồn tại trong state React của
// Navbar, bắn qua Socket.io rồi biến mất vĩnh viễn. Hậu quả: F5 lại trang
// là mất sạch, và nếu người dùng không online đúng lúc sự kiện xảy ra (admin
// cộng/trừ tiền, có người chuyển khoản tới...) thì HỌ VĨNH VIỄN KHÔNG BAO
// GIỜ THẤY thông báo đó. Model này lưu lại thật trong DB để khắc phục.
const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['deposit', 'withdraw', 'transfer_received', 'transfer_sent'],
      required: true,
    },
    message: {
      type: String,
      required: true,
    },
    amount: {
      type: Number,
      default: null,
    },
    read: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);