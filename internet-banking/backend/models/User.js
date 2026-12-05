const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({

  // Họ tên
  fullName: {
    type: String,
    required: true
  },

  // Email
  email: {
    type: String,
    required: true,
    unique: true
  },

  // Password đăng nhập
  password: {
    type: String,
    required: true
  },

  // Password chuyển tiền
  transferPassword: {
    type: String,
    required: true
  },

  // Số điện thoại
  phone: {
    type: String
  },

  // Ảnh đại diện — lưu dạng base64 data URL (data:image/...;base64,...),
  // không cần upload file lên server riêng, chỉ cần lưu thẳng vào Mongo.
  // Để trống thì frontend tự hiển thị chữ cái đầu tên (như hiện tại).
  avatarUrl: {
    type: String,
    default: ''
  },

  // Số tài khoản — lưu dạng mã hóa AES-256
  accountNumber: {
    type: String,
    required: true,
    unique: true
  },

  // HMAC hash của STK — dùng để lookup/query nhanh mà không cần giải mã
  accountNumberHash: {
    type: String,
    unique: true,
    sparse: true
  },

  // Số dư
  balance: {
    type: Number,
    default: 0
  },

  // Khóa tài khoản (do ADMIN chủ động khóa — vĩnh viễn cho tới khi admin mở lại)
  isBlocked: {
    type: Boolean,
    default: false
  },

  // ─── Chống brute-force: tự động khóa tạm khi đăng nhập sai nhiều lần liên tiếp ───
  // Khác với isBlocked (admin khóa tay, vĩnh viễn) — đây là hệ thống tự khóa
  // tạm thời, tự hết hạn, không cần admin can thiệp (nhưng admin vẫn có thể
  // mở khóa sớm hơn qua nút "Mở khóa").
  failedLoginAttempts: {
    type: Number,
    default: 0
  },

  lockedUntil: {
    type: Date,
    default: null
  },

  // Vai trò
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },

  // ===== Quên mật khẩu / đặt lại mật khẩu =====
  // Mã OTP được hash (bcrypt) trước khi lưu — không bao giờ lưu OTP dạng thô,
  // giống hệt cách password/transferPassword đang được xử lý ở trên.
  resetOTP: {
    type: String,
    default: null
  },

  // Thời điểm OTP hết hạn
  resetOTPExpires: {
    type: Date,
    default: null
  },

  // Số lần nhập sai OTP liên tiếp — chặn brute-force mã 6 số
  resetOTPAttempts: {
    type: Number,
    default: 0
  },

  // Ngày tạo
  createdAt: {
    type: Date,
    default: Date.now
  }

});

module.exports = mongoose.model(
  'User',
  UserSchema
);