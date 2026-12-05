const mongoose = require('mongoose');

const TransactionSchema = new mongoose.Schema({

  fromAccount: {
    type: String,
    required: true
  },

  fromName: {
    type: String
  },

  // ID thật của người gửi (nếu có tài khoản trong hệ thống — không có với
  // giao dịch SYSTEM) — dùng để admin khóa nhanh tài khoản khi phát hiện
  // giao dịch nghi ngờ, không cần tự tra cứu thủ công.
  fromUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },

  toAccount: {
    type: String,
    required: true
  },

  toUserId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },

  toName: {
    type: String
  },

  // Số tài khoản ĐẦY ĐỦ (không che) của người nhận — chỉ dùng nội bộ để mục
  // "Chuyển khoản nhanh" trên Dashboard tự điền lại đúng người khi bấm vào,
  // KHÔNG hiển thị trực tiếp cho người dùng ở màn hình lịch sử giao dịch.
  toAccountFull: {
    type: String,
    default: ''
  },

  amount: {
    type: Number,
    required: true
  },

  description: {
    type: String
  },

  status: {
    type: String,
    enum: ['success', 'failed'],
    default: 'success'
  },

  // ─── Rà soát giao dịch giá trị lớn (admin) ───
  reviewedByAdmin: {
    type: Boolean,
    default: false
  },

  reviewedAt: {
    type: Date,
    default: null
  },

  reviewedByName: {
    type: String,
    default: ''
  },

  // Kết luận sau khi rà soát: 'normal' = bình thường, 'suspicious' = nghi ngờ
  // gian lận/rửa tiền — cần theo dõi/xử lý tiếp (khóa tài khoản liên quan...)
  reviewStatus: {
    type: String,
    enum: ['normal', 'suspicious'],
    default: 'normal'
  },

  // Ghi chú lý do của admin khi rà soát (đặc biệt quan trọng nếu đánh dấu nghi ngờ)
  reviewNote: {
    type: String,
    default: ''
  },

  createdAt: {
    type: Date,
    default: Date.now
  }

});
TransactionSchema.index({
  fromAccount: 1,
  createdAt: -1
});

TransactionSchema.index({
  toAccount: 1,
  createdAt: -1
});

module.exports = mongoose.model(
  'Transaction',
  TransactionSchema
);