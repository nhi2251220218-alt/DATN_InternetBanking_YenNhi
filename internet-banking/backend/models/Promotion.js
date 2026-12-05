const mongoose = require('mongoose');

// Mỗi ưu đãi gắn với 1 "cardKey" — khớp đúng slug của từng thẻ (card) đang
// hiển thị trên Dashboard (3 nhóm: danh mục, ưu đãi cho bạn, sản phẩm & dịch
// vụ). Một cardKey có thể có nhiều Promotion — vì 1 thẻ (ví dụ "Du lịch")
// có thể có nhiều ưu đãi/quảng cáo liên quan khác nhau.
const PromotionSchema = new mongoose.Schema({
  cardKey: {
    type: String,
    required: true,
    index: true,
    trim: true
  },

  // Nhóm thẻ — chỉ để phân loại/thống kê phía admin, không bắt buộc dùng ở FE
  cardGroup: {
    type: String,
    enum: ['category', 'personal', 'product'],
    required: true
  },

  title: {
    type: String,
    required: true,
    trim: true
  },

  // Nhãn nhỏ góc trên: "Nổi bật" / "Mới" / "Hot" / "Giới hạn"...
  badge: {
    type: String,
    default: ''
  },

  // Con số/nội dung ưu đãi nổi bật: "Hoàn 5%", "-30%", "0% lãi suất"...
  discountText: {
    type: String,
    default: ''
  },

  description: {
    type: String,
    default: ''
  },

  // Ảnh minh họa cho ưu đãi — chỉ cần dán link ảnh (URL), không cần upload file.
  // Có thể để trống nếu ưu đãi đó chưa có ảnh.
  imageUrl: {
    type: String,
    default: ''
  },

  // Điều kiện áp dụng, hiển thị dạng text nhỏ trong modal
  terms: {
    type: String,
    default: ''
  },

  // Đối tác/thương hiệu liên kết (nếu có)
  partner: {
    type: String,
    default: ''
  },

  validUntil: {
    type: Date
  },

  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Promotion', PromotionSchema);