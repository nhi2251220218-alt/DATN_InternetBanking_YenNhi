const mongoose = require('mongoose');

// Lưu tạm 1 giao dịch chuyển khoản LỚN đang chờ xác thực OTP qua email.
// Sau khi người dùng nhập đúng OTP, giao dịch thật (Transaction) mới được tạo
// và document này bị xóa. Nếu không xác thực kịp, TTL index bên dưới sẽ tự
// động xóa document sau 5 phút (300 giây) kể từ lúc tạo — không cần cron dọn dẹp thủ công.
const PendingTransferSchema = new mongoose.Schema({

  // Người gửi (đã đăng nhập, đã qua bước nhập mật khẩu chuyển tiền)
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },

  // Hash của STK người nhận — dùng để tra lại người nhận lúc xác thực OTP
  // thành công (giống cách tra cứu trong transactionRoutes.js)
  toAccountHash: {
    type: String,
    required: true
  },

  amount: {
    type: Number,
    required: true
  },

  description: {
    type: String,
    default: ''
  },

  // Mã OTP đã hash (bcrypt) — không bao giờ lưu OTP dạng thô
  otp: {
    type: String,
    required: true
  },

  otpExpires: {
    type: Date,
    required: true
  },

  // Số lần nhập sai OTP liên tiếp — chặn brute-force mã 6 số
  attempts: {
    type: Number,
    default: 0
  },

  createdAt: {
    type: Date,
    default: Date.now,
    expires: 300 // TTL: MongoDB tự xóa document này sau 300 giây (5 phút)
  }

});

module.exports = mongoose.model('PendingTransfer', PendingTransferSchema);