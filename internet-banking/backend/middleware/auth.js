const jwt = require('jsonwebtoken');
const User = require('../models/User');

// ================================================
// USER AUTH MIDDLEWARE
// Trước đây middleware này chỉ giải mã JWT rồi tin luôn, KHÔNG kiểm tra lại
// trong DB — nghĩa là nếu admin khóa một tài khoản (isBlocked = true), token
// cũ (còn hạn tới 1 ngày) của người dùng đó vẫn dùng được bình thường để gọi
// API (chuyển tiền, đổi mật khẩu...). Nay kiểm tra lại giống adminAuth.js:
// tài khoản phải còn tồn tại và chưa bị khóa thì request mới được đi tiếp.
// ================================================
module.exports = async (req, res, next) => {

  try {

    // Lấy token từ header
    const token = req.header('Authorization');

    // Không có token
    if (!token) {
      return res.status(401).json({
        msg: 'Không có token'
      });
    }

    // Xóa "Bearer "
    const cleanToken = token.replace('Bearer ', '');

    // Giải mã token
    const decoded = jwt.verify(
      cleanToken,
      process.env.JWT_SECRET
    );

    const userId = decoded.id || decoded.user?.id;

    if (!userId) {
      return res.status(401).json({
        msg: 'Token không hợp lệ'
      });
    }

    // Verify trong DB — đảm bảo tài khoản vẫn tồn tại và chưa bị khóa
    const user = await User.findById(userId).select('isBlocked');

    if (!user) {
      return res.status(401).json({
        msg: 'Tài khoản không tồn tại'
      });
    }

    if (user.isBlocked) {
      return res.status(403).json({
        msg: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ ngân hàng để được hỗ trợ.'
      });
    }

    // Chỉ lưu id user — giữ nguyên định dạng cũ (string) để không phá vỡ các
    // chỗ đang so sánh trực tiếp req.user.id với String(...) ở nơi khác.
    req.user = {
      id: String(user._id)
    };

    next();

  } catch (err) {

    return res.status(401).json({
      msg: 'Token không hợp lệ'
    });

  }

};