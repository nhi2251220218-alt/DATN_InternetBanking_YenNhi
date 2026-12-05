const mongoose = require('mongoose');

// Danh sách "người nhận yêu thích" của từng người dùng — lưu lại số tài
// khoản hay chuyển tới kèm biệt danh tự đặt (ví dụ "Mẹ", "Tiền nhà"), để
// không phải gõ lại số tài khoản mỗi lần chuyển khoản cho cùng 1 người.
//
// Lưu ý về bảo mật: accountNumber ở đây lưu Ở DẠNG THƯỜNG (không mã hóa),
// nhất quán với cách Transaction.toAccountFull đang lưu (xem
// routes/transactionRoutes.js, executeTransfer()) — đây là số tài khoản của
// NGƯỜI KHÁC (người nhận), không phải số tài khoản của chính chủ sở hữu
// record này, và ứng dụng đã có tiền lệ lưu thường cho trường hợp này.
const beneficiarySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    accountNumber: {
      type: String,
      required: true,
    },
    // Biệt danh do người dùng tự đặt — có thể để trống, khi đó FE hiển thị
    // tạm bằng cachedName (tên chủ tài khoản tại thời điểm lưu).
    nickname: {
      type: String,
      default: '',
      trim: true,
      maxlength: 50,
    },
    // Tên chủ tài khoản tại thời điểm lưu — hiển thị nhanh không cần gọi lại
    // API tra cứu mỗi lần load danh sách. Có thể lệch với tên thật hiện tại
    // nếu người kia đổi tên sau đó, nhưng chấp nhận được cho mục đích gợi nhớ.
    cachedName: {
      type: String,
      default: '',
    },
    // Cập nhật mỗi khi được dùng để chuyển tiền thành công — dùng để sắp xếp
    // "gần đây nhất" lên đầu danh sách, giống mọi app ngân hàng khác.
    lastUsedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

// 1 người dùng không lưu trùng 1 số tài khoản 2 lần
beneficiarySchema.index({ user: 1, accountNumber: 1 }, { unique: true });

module.exports = mongoose.model('Beneficiary', beneficiarySchema);