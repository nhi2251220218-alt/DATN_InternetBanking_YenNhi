const express = require('express');

const router = express.Router();

const bcrypt = require('bcryptjs');

const jwt = require('jsonwebtoken');

const User = require('../models/User');
const auditLog = require('../utils/auditLogger');
const {
  encryptAccount,
  hashAccountForSearch
} = require('../utils/encryptionHelper');
const { sendOTPEmail } = require('../utils/mailer');

// ─── Chống brute-force khi đăng nhập ───
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000; // khóa tạm 15 phút


// =========================
// ĐĂNG KÝ
// =========================
router.post('/register', async (req, res) => {

  try {

    const {
      fullName,
      email,
      password,
      transferPassword,
      phone,
      chosenAccountNumber
    } = req.body;

    // Validate thông tin cơ bản
    if (!fullName || !email || !password || !transferPassword) {
      return res.status(400).json({
        msg: 'Vui lòng nhập đầy đủ thông tin'
      });
    }

    // Trước đây không có bước này — cho phép đăng ký với mật khẩu chỉ 1 ký tự
    // (kể cả mật khẩu chuyển tiền), trong khi reset-password lại yêu cầu tối
    // thiểu 6 ký tự. Đồng bộ lại cho nhất quán và an toàn hơn.
    if (password.length < 6) {
      return res.status(400).json({
        msg: 'Mật khẩu đăng nhập phải có ít nhất 6 ký tự'
      });
    }
    if (transferPassword.length < 6) {
      return res.status(400).json({
        msg: 'Mật khẩu chuyển tiền phải có ít nhất 6 ký tự'
      });
    }

    // Validate STK: bắt buộc, đúng 10 số, bắt đầu bằng 0
    if (!chosenAccountNumber) {
      return res.status(400).json({
        msg: 'Vui lòng chọn số tài khoản'
      });
    }
    if (!/^\d{10}$/.test(chosenAccountNumber)) {
      return res.status(400).json({
        msg: 'Số tài khoản phải đúng 10 chữ số'
      });
    }
    if (!chosenAccountNumber.startsWith('0')) {
      return res.status(400).json({
        msg: 'Số tài khoản phải bắt đầu bằng số 0'
      });
    }

    // Không cho trùng password
    if (password === transferPassword) {
      return res.status(400).json({
        msg: 'Mật khẩu đăng nhập và mật khẩu chuyển tiền không được giống nhau'
      });
    }

    // Check email trùng
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        msg: 'Email đã tồn tại'
      });
    }

    // Check STK trùng — dùng hash để tìm kiếm
    const stkHash = hashAccountForSearch(chosenAccountNumber);
    const existingAccount = await User.findOne({ accountNumberHash: stkHash });
    if (existingAccount) {
      return res.status(400).json({
        msg: 'Số tài khoản đã được sử dụng, vui lòng chọn số khác'
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    const hashedTransferPassword = await bcrypt.hash(transferPassword, 10);

    // Mã hóa STK trước khi lưu DB
    const encryptedAccount = encryptAccount(chosenAccountNumber);

    // Tạo user
    const user = new User({
      fullName,
      email,
      password: hashedPassword,
      transferPassword: hashedTransferPassword,
      phone,
      accountNumber: encryptedAccount,
      accountNumberHash: stkHash
    });

    await user.save();

    // Ghi audit log
    await auditLog({
      req,
      action: 'REGISTER',
      description: `Tài khoản mới được tạo: ${email}`,
      actorId: user._id,
      actorName: fullName,
      actorRole: 'user',
      status: 'SUCCESS',
      metadata: { email, maskedAccount: `******${chosenAccountNumber.slice(-4)}` }
    });

    res.status(201).json({
      msg: 'Đăng ký thành công',
      accountNumber: chosenAccountNumber
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      msg: 'Lỗi server'
    });

  }

});


// =========================
// ĐĂNG NHẬP
// =========================
router.post('/login', async (req, res) => {

  try {

    const {
      email,
      password
    } = req.body;

    // Check user
    const user = await User.findOne({ email });

    if (!user) {
      // Audit log: login thất bại — email không tồn tại
      await auditLog({
        req,
        action: 'LOGIN_FAILED',
        description: `Đăng nhập thất bại: email không tồn tại (${email})`,
        status: 'FAILED',
        metadata: { email }
      });
      return res.status(400).json({
        msg: 'Email không tồn tại'
      });
    }

    if (user.isBlocked) {
      await auditLog({
        req,
        action: 'LOGIN_FAILED',
        description: `Đăng nhập thất bại: tài khoản bị khóa (${email})`,
        actorId: user._id,
        actorName: user.fullName,
        actorRole: user.role,
        status: 'WARNING',
        metadata: { email }
      });
      return res.status(403).json({
        msg: 'Tài khoản đã bị khóa'
      });
    }

    // Đang trong thời gian tự khóa tạm do đăng nhập sai quá nhiều lần
    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      const remainingMin = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      await auditLog({
        req,
        action: 'LOGIN_FAILED',
        description: `Đăng nhập thất bại: tài khoản đang tạm khóa do đăng nhập sai nhiều lần (${email})`,
        actorId: user._id,
        actorName: user.fullName,
        actorRole: user.role,
        status: 'WARNING',
        metadata: { email }
      });
      return res.status(403).json({
        msg: `Tài khoản tạm khóa do đăng nhập sai quá ${MAX_LOGIN_ATTEMPTS} lần. Vui lòng thử lại sau ${remainingMin} phút.`
      });
    }

    // Check password
    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;

      if (user.failedLoginAttempts >= MAX_LOGIN_ATTEMPTS) {
        user.lockedUntil = new Date(Date.now() + LOGIN_LOCKOUT_MS);
        user.failedLoginAttempts = 0;
        await user.save();

        await auditLog({
          req,
          action: 'ACCOUNT_LOCKED_BRUTE_FORCE',
          description: `Tài khoản tự động tạm khóa 15 phút do đăng nhập sai ${MAX_LOGIN_ATTEMPTS} lần liên tiếp (${email})`,
          actorId: user._id,
          actorName: user.fullName,
          actorRole: user.role,
          status: 'WARNING',
          metadata: { email }
        });

        return res.status(403).json({
          msg: `Bạn đã nhập sai mật khẩu ${MAX_LOGIN_ATTEMPTS} lần. Tài khoản tạm khóa 15 phút để bảo vệ an toàn.`
        });
      }

      await user.save();

      await auditLog({
        req,
        action: 'LOGIN_FAILED',
        description: `Đăng nhập thất bại: sai mật khẩu (${email}) — lần ${user.failedLoginAttempts}/${MAX_LOGIN_ATTEMPTS}`,
        actorId: user._id,
        actorName: user.fullName,
        actorRole: user.role,
        status: 'FAILED',
        metadata: { email, failedLoginAttempts: user.failedLoginAttempts }
      });
      return res.status(400).json({
        msg: `Mật khẩu sai (còn ${MAX_LOGIN_ATTEMPTS - user.failedLoginAttempts} lần thử trước khi tài khoản bị tạm khóa)`
      });
    }

    // Đăng nhập đúng — reset bộ đếm sai
    if (user.failedLoginAttempts > 0 || user.lockedUntil) {
      user.failedLoginAttempts = 0;
      user.lockedUntil = null;
      await user.save();
    }

    // Token
    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    // Audit log: đăng nhập thành công
    await auditLog({
      req,
      action: 'LOGIN_SUCCESS',
      description: `Đăng nhập thành công: ${email}`,
      actorId: user._id,
      actorName: user.fullName,
      actorRole: user.role,
      status: 'SUCCESS',
      metadata: { email }
    });

    // Giải mã STK chỉ để trả về cho chính user đó
    const { decryptAccount } = require('../utils/encryptionHelper');
    const plainAccount = decryptAccount(user.accountNumber);

    res.json({
      token,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        accountNumber: plainAccount,
        balance: user.balance
      }
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      msg: 'Lỗi server'
    });

  }

});


// =========================
// QUÊN MẬT KHẨU — Bước 1: gửi mã OTP về email
// =========================
router.post('/forgot-password', async (req, res) => {

  try {

    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        msg: 'Vui lòng nhập email'
      });
    }

    const user = await User.findOne({ email });

    // Không tiết lộ việc email có tồn tại hay không (tránh dò email hàng loạt) —
    // luôn trả về cùng 1 thông báo thành công dù email có tồn tại hay không.
    if (!user) {
      await auditLog({
        req,
        action: 'FORGOT_PASSWORD_REQUEST',
        description: `Yêu cầu quên mật khẩu với email không tồn tại (${email})`,
        status: 'WARNING',
        metadata: { email }
      });
      return res.json({
        msg: 'Nếu email tồn tại trong hệ thống, mã xác thực đã được gửi.'
      });
    }

    if (user.isBlocked) {
      return res.status(403).json({
        msg: 'Tài khoản đã bị khóa, vui lòng liên hệ hỗ trợ'
      });
    }

    // Sinh mã OTP 6 số ngẫu nhiên
    const otp = String(Math.floor(100000 + Math.random() * 900000));

    // Hash OTP trước khi lưu — không bao giờ lưu OTP dạng thô, giống hệt
    // cách password/transferPassword đang được xử lý.
    const hashedOTP = await bcrypt.hash(otp, 10);

    user.resetOTP = hashedOTP;
    user.resetOTPExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 phút
    user.resetOTPAttempts = 0;
    await user.save();

    // Gửi email qua Ethereal (hộp thư giả lập) — in link xem email ra
    // console để có thể "lấy" mã OTP dù email là email tự tạo/giả lập.
    const { previewUrl } = await sendOTPEmail(user.email, otp, user.fullName);

    await auditLog({
      req,
      action: 'FORGOT_PASSWORD_REQUEST',
      description: `Đã gửi mã OTP đặt lại mật khẩu cho ${email}`,
      actorId: user._id,
      actorName: user.fullName,
      actorRole: user.role,
      status: 'SUCCESS',
      metadata: { email }
    });

    // ⚠️ CHỈ TRẢ VỀ previewUrl trong môi trường DEV/đồ án để bạn xem được
    // email giả lập — khi triển khai thật (production) PHẢI xóa dòng
    // previewUrl khỏi response, vì đây là link xem email của mọi người,
    // không được để lộ ra ngoài.
    res.json({
      msg: 'Nếu email tồn tại trong hệ thống, mã xác thực đã được gửi.',
      ...(process.env.NODE_ENV !== 'production' ? { previewUrl } : {})
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      msg: 'Lỗi server'
    });

  }

});


// =========================
// QUÊN MẬT KHẨU — Bước 2: xác thực OTP + đặt mật khẩu mới
// =========================
router.post('/reset-password', async (req, res) => {

  try {

    const { email, otp, newPassword } = req.body;

    if (!email || !otp || !newPassword) {
      return res.status(400).json({
        msg: 'Vui lòng nhập đầy đủ thông tin'
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        msg: 'Mật khẩu mới phải có ít nhất 6 ký tự'
      });
    }

    const user = await User.findOne({ email });

    if (!user || !user.resetOTP || !user.resetOTPExpires) {
      return res.status(400).json({
        msg: 'Yêu cầu đặt lại mật khẩu không hợp lệ, vui lòng thử lại từ đầu'
      });
    }

    // Check hết hạn
    if (user.resetOTPExpires.getTime() < Date.now()) {
      user.resetOTP = null;
      user.resetOTPExpires = null;
      user.resetOTPAttempts = 0;
      await user.save();
      return res.status(400).json({
        msg: 'Mã xác thực đã hết hạn, vui lòng yêu cầu gửi lại mã mới'
      });
    }

    // Chặn brute-force: tối đa 5 lần nhập sai
    if (user.resetOTPAttempts >= 5) {
      user.resetOTP = null;
      user.resetOTPExpires = null;
      user.resetOTPAttempts = 0;
      await user.save();

      await auditLog({
        req,
        action: 'RESET_PASSWORD_FAILED',
        description: `Khóa yêu cầu đặt lại mật khẩu do nhập sai OTP quá nhiều lần (${email})`,
        actorId: user._id,
        actorName: user.fullName,
        actorRole: user.role,
        status: 'FAILED',
        metadata: { email }
      });

      return res.status(400).json({
        msg: 'Bạn đã nhập sai mã quá nhiều lần, vui lòng yêu cầu gửi lại mã mới'
      });
    }

    // So khớp OTP
    const isOTPMatch = await bcrypt.compare(otp, user.resetOTP);

    if (!isOTPMatch) {
      user.resetOTPAttempts += 1;
      await user.save();

      return res.status(400).json({
        msg: `Mã xác thực không đúng (còn ${5 - user.resetOTPAttempts} lần thử)`
      });
    }

    // OTP đúng — đặt mật khẩu mới
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    user.resetOTP = null;
    user.resetOTPExpires = null;
    user.resetOTPAttempts = 0;
    await user.save();

    await auditLog({
      req,
      action: 'RESET_PASSWORD_SUCCESS',
      description: `Đặt lại mật khẩu thành công cho ${email}`,
      actorId: user._id,
      actorName: user.fullName,
      actorRole: user.role,
      status: 'SUCCESS',
      metadata: { email }
    });

    res.json({
      msg: 'Đặt lại mật khẩu thành công, vui lòng đăng nhập lại'
    });

  } catch (err) {

    console.log(err);

    res.status(500).json({
      msg: 'Lỗi server'
    });

  }

});

module.exports = router;