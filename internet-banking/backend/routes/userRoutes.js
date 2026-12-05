const express = require('express');

const router = express.Router();

const bcrypt = require('bcryptjs');
const multer = require('multer');

const auth = require('../middleware/auth');
const User = require('../models/User');
const { decryptAccount } = require('../utils/encryptionHelper');

// ===============================
// Cấu hình upload ảnh đại diện
// ===============================
// Lưu file tạm trong RAM (không ghi ra ổ đĩa), sau đó chuyển thành chuỗi
// base64 và lưu thẳng vào MongoDB (avatarUrl). Cách này không cần cấu hình
// thêm thư mục static/serve file trên server — ảnh trả về là 1 data URL
// (data:image/...;base64,...) dùng được ngay trong thẻ <img src="...">.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 3 * 1024 * 1024 }, // tối đa 3MB/ảnh
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('CHỈ_NHẬN_ẢNH'));
    }
    // SVG có thể nhúng <script>/onload... — loại trừ để tránh nguy cơ XSS nếu
    // ảnh này sau này bị mở trực tiếp (ví dụ người dùng bấm "mở ảnh trong tab
    // mới") thay vì chỉ hiển thị qua <img src="...">.
    if (file.mimetype === 'image/svg+xml') {
      return cb(new Error('CHỈ_NHẬN_ẢNH'));
    }
    cb(null, true);
  },
});

// ===============================
// Xem thông tin cá nhân + số dư
// ===============================
router.get('/profile', auth, async (req, res) => {

  try {

    const user = await User.findById(
      req.user.id
    ).select('-password -transferPassword');

    if (!user) {
      return res.status(404).json({
        msg: 'Không tìm thấy người dùng'
      });
    }

    // Giải mã STK trước khi trả về
    const plainAccount = decryptAccount(user.accountNumber);

    res.json({
      _id: user._id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      balance: user.balance,
      role: user.role,
      isBlocked: user.isBlocked,
      accountNumber: plainAccount,   // ← trả về số thật, không phải mã hóa
      avatarUrl: user.avatarUrl || '', // ← ảnh đại diện (data URL base64), rỗng nếu chưa đặt
      createdAt: user.createdAt,
    });

  } catch (err) {

    console.error(err);

    res.status(500).json({
      msg: 'Lỗi server'
    });

  }

});


// ===============================
// Cập nhật thông tin cá nhân
// ===============================
router.put('/profile', auth, async (req, res) => {

  try {

    const {
      fullName,
      phone
    } = req.body;

    await User.findByIdAndUpdate(
      req.user.id,
      {
        fullName,
        phone
      }
    );

    res.json({
      msg: 'Cập nhật thành công'
    });

  } catch (err) {

    console.error(err);

    res.status(500).json({
      msg: 'Lỗi server'
    });

  }

});


// ===============================
// Đổi ảnh đại diện
// ===============================
// Frontend (trang Hồ sơ) gửi multipart/form-data với field tên "avatar".
// Trả về { avatarUrl } để frontend cập nhật ngay, đồng thời trang chủ
// (Dashboard) sẽ tự lấy avatarUrl mới ở lần gọi GET /profile kế tiếp.
router.put('/avatar', auth, (req, res) => {

  upload.single('avatar')(req, res, async (err) => {

    if (err) {
      const msg =
        err.message === 'CHỈ_NHẬN_ẢNH'
          ? 'Chỉ chấp nhận file ảnh (jpg, png, webp...).'
          : 'Ảnh không hợp lệ hoặc vượt quá 3MB.';
      return res.status(400).json({ msg });
    }

    if (!req.file) {
      return res.status(400).json({
        msg: 'Vui lòng chọn ảnh để tải lên'
      });
    }

    try {

      const base64 = req.file.buffer.toString('base64');
      const avatarUrl = `data:${req.file.mimetype};base64,${base64}`;

      await User.findByIdAndUpdate(
        req.user.id,
        { avatarUrl }
      );

      res.json({
        msg: 'Cập nhật ảnh đại diện thành công',
        avatarUrl
      });

    } catch (e) {

      console.error(e);

      res.status(500).json({
        msg: 'Lỗi server'
      });

    }

  });

});


// ===============================
// Đổi mật khẩu
// ===============================
router.put('/change-password', auth, async (req, res) => {

  try {

    const {
      oldPassword,
      newPassword
    } = req.body;

    if (!oldPassword || !newPassword) {
      return res.status(400).json({
        msg: 'Vui lòng nhập đầy đủ mật khẩu cũ và mật khẩu mới'
      });
    }

    // Trước đây thiếu bước này — có thể đổi mật khẩu thành chuỗi 1 ký tự,
    // không đồng nhất với ràng buộc tối thiểu 6 ký tự ở reset-password/đăng ký.
    if (newPassword.length < 6) {
      return res.status(400).json({
        msg: 'Mật khẩu mới phải có ít nhất 6 ký tự'
      });
    }

    const user = await User.findById(
      req.user.id
    );

    if (!user) {
      return res.status(404).json({
        msg: 'Không tìm thấy người dùng'
      });
    }

    // Kiểm tra mật khẩu cũ
    const isMatch = await bcrypt.compare(
      oldPassword,
      user.password
    );

    if (!isMatch) {
      return res.status(400).json({
        msg: 'Mật khẩu cũ không đúng'
      });
    }

    // Mã hóa mật khẩu mới
    user.password = await bcrypt.hash(
      newPassword,
      10
    );

    await user.save();

    res.json({
      msg: 'Đổi mật khẩu thành công'
    });

  } catch (err) {

    console.error(err);

    res.status(500).json({
      msg: 'Lỗi server'
    });

  }

});


module.exports = router;