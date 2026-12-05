const express = require('express');
const router = express.Router();

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const User = require('../models/User');
const Transaction = require('../models/Transaction');
const AuditLog = require('../models/AuditLog');
const auditLog = require('../utils/auditLogger');
const { notifyUser } = require('../utils/notify');
const adminAuth = require('../middleware/adminAuth');
const { decryptAccount, maskAccount } = require('../utils/encryptionHelper');

// ─── Chống brute-force khi đăng nhập admin ───
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000; // khóa tạm 15 phút


// ===============================
// LOGIN ADMIN
// ===============================
router.post('/login', async (req, res) => {
  try {

    const { email, password } = req.body;

    const admin = await User.findOne({ email, role: 'admin' });

    if (!admin) {
      return res.status(404).json({ msg: 'Admin không tồn tại' });
    }

    if (admin.isBlocked) {
      return res.status(403).json({ msg: 'Tài khoản admin đã bị khóa' });
    }

    if (admin.lockedUntil && admin.lockedUntil.getTime() > Date.now()) {
      const remainingMin = Math.ceil((admin.lockedUntil.getTime() - Date.now()) / 60000);
      await auditLog({
        req,
        action: 'ADMIN_LOGIN_FAILED',
        description: `Admin đăng nhập thất bại: tài khoản đang tạm khóa do đăng nhập sai nhiều lần (${email})`,
        actorId: admin._id,
        actorName: admin.fullName,
        actorRole: 'admin',
        status: 'WARNING',
        metadata: { email }
      });
      return res.status(403).json({
        msg: `Tài khoản tạm khóa do đăng nhập sai quá ${MAX_LOGIN_ATTEMPTS} lần. Vui lòng thử lại sau ${remainingMin} phút.`
      });
    }

    const isMatch = await bcrypt.compare(password, admin.password);

    if (!isMatch) {
      admin.failedLoginAttempts = (admin.failedLoginAttempts || 0) + 1;

      if (admin.failedLoginAttempts >= MAX_LOGIN_ATTEMPTS) {
        admin.lockedUntil = new Date(Date.now() + LOGIN_LOCKOUT_MS);
        admin.failedLoginAttempts = 0;
        await admin.save();

        await auditLog({
          req,
          action: 'ACCOUNT_LOCKED_BRUTE_FORCE',
          description: `Tài khoản admin tự động tạm khóa 15 phút do đăng nhập sai ${MAX_LOGIN_ATTEMPTS} lần liên tiếp (${email})`,
          actorId: admin._id,
          actorName: admin.fullName,
          actorRole: 'admin',
          status: 'WARNING',
          metadata: { email }
        });

        return res.status(403).json({
          msg: `Bạn đã nhập sai mật khẩu ${MAX_LOGIN_ATTEMPTS} lần. Tài khoản tạm khóa 15 phút để bảo vệ an toàn.`
        });
      }

      await admin.save();

      await auditLog({
        req,
        action: 'ADMIN_LOGIN_FAILED',
        description: `Admin đăng nhập thất bại: sai mật khẩu (${email}) — lần ${admin.failedLoginAttempts}/${MAX_LOGIN_ATTEMPTS}`,
        actorId: admin._id,
        actorName: admin.fullName,
        actorRole: 'admin',
        status: 'FAILED',
        metadata: { email, failedLoginAttempts: admin.failedLoginAttempts }
      });
      return res.status(400).json({
        msg: `Sai mật khẩu (còn ${MAX_LOGIN_ATTEMPTS - admin.failedLoginAttempts} lần thử trước khi tài khoản bị tạm khóa)`
      });
    }

    if (admin.failedLoginAttempts > 0 || admin.lockedUntil) {
      admin.failedLoginAttempts = 0;
      admin.lockedUntil = null;
      await admin.save();
    }

    const token = jwt.sign(
      { user: { id: admin._id } },
      process.env.JWT_SECRET,
      { expiresIn: '1d' }
    );

    await auditLog({
      req,
      action: 'ADMIN_LOGIN_SUCCESS',
      description: `Admin đăng nhập thành công: ${email}`,
      actorId: admin._id,
      actorName: admin.fullName,
      actorRole: 'admin',
      status: 'SUCCESS',
      metadata: { email }
    });

    res.json({
      token,
      admin: {
        id: admin._id,
        fullName: admin.fullName,
        email: admin.email,
        role: admin.role
      }
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});


// ===============================
// LẤY DANH SÁCH USER (không bao gồm admin)
// ===============================
router.get('/users', adminAuth, async (req, res) => {
  try {

    const users = await User.find({ role: { $ne: 'admin' } })
      .select('-password -transferPassword -accountNumberHash')
      .sort({ createdAt: -1 });

    // Mask STK — admin chỉ thấy 4 số cuối
    const safeUsers = users.map(u => {
      const obj = u.toObject();
      try {
        obj.accountNumber = maskAccount(decryptAccount(u.accountNumber));
      } catch {
        obj.accountNumber = '******';
      }
      return obj;
    });

    await auditLog({
      req,
      action: 'ADMIN_VIEW_USERS',
      description: `Admin xem danh sách người dùng`,
      actorId: req.admin.id,
      actorName: req.admin.fullName,
      actorRole: 'admin',
      status: 'SUCCESS'
    });

    res.json(safeUsers);

  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});


// ===============================
// LẤY DANH SÁCH GIAO DỊCH
// ===============================
router.get('/transactions', adminAuth, async (req, res) => {
  try {

    const transactions = await Transaction.find().sort({ createdAt: -1 });

    const result = transactions.map((t) => ({
      _id: t._id,
      fromName: t.fromName || '-',
      fromAccount: t.fromAccount || '-',
      fromUserId: t.fromUserId || null,
      toName: t.toName || '-',
      toAccount: t.toAccount || '-',
      toUserId: t.toUserId || null,
      amount: t.amount,
      description: t.description,
      status: t.status,
      createdAt: t.createdAt,
      reviewedByAdmin: t.reviewedByAdmin || false,
      reviewedAt: t.reviewedAt || null,
      reviewedByName: t.reviewedByName || '',
      reviewStatus: t.reviewStatus || 'normal',
      reviewNote: t.reviewNote || ''
    }));

    await auditLog({
      req,
      action: 'ADMIN_VIEW_TRANSACTIONS',
      description: `Admin xem danh sách giao dịch`,
      actorId: req.admin.id,
      actorName: req.admin.fullName,
      actorRole: 'admin',
      status: 'SUCCESS'
    });

    res.json(result);

  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});


// ===============================
// ĐÁNH DẤU GIAO DỊCH GIÁ TRỊ LỚN LÀ ĐÃ RÀ SOÁT
// (dùng bởi nút "Cần rà soát" ở tab Giao dịch của AdminDashboard)
// ===============================
router.put('/transactions/:id/review', adminAuth, async (req, res) => {
  try {

    const { status, note } = req.body; // status: 'normal' | 'suspicious'
    const reviewStatus = status === 'suspicious' ? 'suspicious' : 'normal';

    const tx = await Transaction.findById(req.params.id);

    if (!tx) return res.status(404).json({ msg: 'Không tìm thấy giao dịch' });

    tx.reviewedByAdmin = true;
    tx.reviewedAt = new Date();
    tx.reviewedByName = req.admin.fullName;
    tx.reviewStatus = reviewStatus;
    tx.reviewNote = (note || '').trim().slice(0, 500);
    await tx.save();

    await auditLog({
      req,
      action: reviewStatus === 'suspicious' ? 'ADMIN_FLAG_TRANSACTION_SUSPICIOUS' : 'ADMIN_REVIEW_TRANSACTION',
      description: reviewStatus === 'suspicious'
        ? `Admin đánh dấu NGHI NGỜ giao dịch ${Number(tx.amount).toLocaleString('vi-VN')} ₫ (${tx.fromName || '—'} → ${tx.toName || '—'})${tx.reviewNote ? `: ${tx.reviewNote}` : ''}`
        : `Admin đánh dấu đã rà soát (bình thường) giao dịch ${Number(tx.amount).toLocaleString('vi-VN')} ₫ (${tx.fromName || '—'} → ${tx.toName || '—'})`,
      actorId: req.admin.id,
      actorName: req.admin.fullName,
      actorRole: 'admin',
      status: 'SUCCESS',
      metadata: { transactionId: tx._id, amount: tx.amount, reviewStatus, note: tx.reviewNote }
    });

    res.json({
      reviewedByAdmin: tx.reviewedByAdmin,
      reviewedAt: tx.reviewedAt,
      reviewedByName: tx.reviewedByName,
      reviewStatus: tx.reviewStatus,
      reviewNote: tx.reviewNote
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});


// ===============================
// KHÓA USER
// ===============================
router.put('/block/:id', adminAuth, async (req, res) => {
  try {

    const user = await User.findById(req.params.id);

    if (!user) return res.status(404).json({ msg: 'Không tìm thấy user' });

    if (user.role === 'admin') {
      return res.status(400).json({ msg: 'Không thể khóa admin' });
    }

    user.isBlocked = true;
    await user.save();

    await auditLog({
      req,
      action: 'ADMIN_BLOCK_USER',
      description: `Admin khóa tài khoản: ${user.fullName} (${user.email})`,
      actorId: req.admin.id,
      actorName: req.admin.fullName,
      actorRole: 'admin',
      status: 'SUCCESS',
      metadata: { targetUserId: user._id, targetEmail: user.email }
    });

    res.json({ msg: 'Đã khóa tài khoản' });

  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});


// ===============================
// MỞ KHÓA USER
// ===============================
router.put('/unblock/:id', adminAuth, async (req, res) => {
  try {

    const user = await User.findById(req.params.id);

    if (!user) return res.status(404).json({ msg: 'Không tìm thấy user' });

    user.isBlocked = false;
    // Mở khóa tay cũng xóa luôn khóa tạm do brute-force (nếu có), thay vì
    // bắt người dùng phải đợi hết 15 phút mới đăng nhập lại được.
    user.lockedUntil = null;
    user.failedLoginAttempts = 0;
    await user.save();

    await auditLog({
      req,
      action: 'ADMIN_UNBLOCK_USER',
      description: `Admin mở khóa tài khoản: ${user.fullName} (${user.email})`,
      actorId: req.admin.id,
      actorName: req.admin.fullName,
      actorRole: 'admin',
      status: 'SUCCESS',
      metadata: { targetUserId: user._id, targetEmail: user.email }
    });

    res.json({ msg: 'Đã mở khóa tài khoản' });

  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});


// ===============================
// XÓA USER
// ===============================
router.delete('/delete/:id', adminAuth, async (req, res) => {
  try {

    const user = await User.findById(req.params.id);

    if (!user) return res.status(404).json({ msg: 'Không tìm thấy user' });

    if (user.role === 'admin') {
      return res.status(400).json({ msg: 'Không thể xóa admin' });
    }

    await User.findByIdAndDelete(req.params.id);

    await auditLog({
      req,
      action: 'ADMIN_DELETE_USER',
      description: `Admin xóa tài khoản: ${user.fullName} (${user.email})`,
      actorId: req.admin.id,
      actorName: req.admin.fullName,
      actorRole: 'admin',
      status: 'SUCCESS',
      metadata: { targetUserId: user._id, targetEmail: user.email }
    });

    res.json({ msg: 'Xóa user thành công' });

  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});


// ===============================
// NẠP TIỀN USER (chỉ admin được thực hiện)
// ===============================
router.put('/add-money/:id', adminAuth, async (req, res) => {
  try {

    const { amount } = req.body;
    const addAmount = Number(amount);

    if (!addAmount || addAmount <= 0) {
      return res.status(400).json({ msg: 'Số tiền không hợp lệ' });
    }

    if (addAmount > 500000000) {
      return res.status(400).json({ msg: 'Tối đa 500 triệu mỗi lần nạp' });
    }

    const user = await User.findById(req.params.id);

    if (!user) return res.status(404).json({ msg: 'Không tìm thấy user' });

    if (user.role === 'admin') {
      return res.status(400).json({ msg: 'Không thể nạp/rút tiền tài khoản admin' });
    }

    user.balance = Number(user.balance) + addAmount;
    await user.save();

    // Lưu giao dịch — để hiện trong Lịch sử / Thống kê của user, giống nạp tiền trước đây
    const myMasked = maskAccount(decryptAccount(user.accountNumber));

    const tx = new Transaction({
      fromAccount: 'SYSTEM',
      fromName: `Admin nạp tiền (${req.admin.fullName})`,
      toAccount: myMasked,
      toUserId: user._id,
      toName: user.fullName,
      amount: addAmount,
      description: 'Admin nạp tiền vào tài khoản',
      status: 'success'
    });

    await tx.save();

    await auditLog({
      req,
      action: 'ADMIN_ADD_MONEY',
      description: `Admin nạp ${addAmount.toLocaleString('vi-VN')} ₫ vào tài khoản: ${user.fullName}`,
      actorId: req.admin.id,
      actorName: req.admin.fullName,
      actorRole: 'admin',
      status: 'SUCCESS',
      metadata: { targetUserId: user._id, amount: addAmount, newBalance: user.balance }
    });

    // Thông báo cho user (chuông thông báo trên Navbar) — lưu vào DB rồi bắn realtime
    notifyUser({
      io: req.app.get('io'),
      userId: user._id,
      type: 'deposit',
      message: `Tài khoản của bạn vừa được cộng +${addAmount.toLocaleString('vi-VN')} ₫`,
      amount: addAmount,
    });

    res.json({ msg: 'Nạp tiền thành công', balance: Math.round(user.balance) });

  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});


// ===============================
// TRỪ / RÚT TIỀN USER (chỉ admin được thực hiện)
// ===============================
router.put('/subtract-money/:id', adminAuth, async (req, res) => {
  try {

    const { amount } = req.body;
    const subAmount = Number(amount);

    if (!subAmount || subAmount <= 0) {
      return res.status(400).json({ msg: 'Số tiền không hợp lệ' });
    }

    const user = await User.findById(req.params.id);

    if (!user) return res.status(404).json({ msg: 'Không tìm thấy user' });

    if (user.role === 'admin') {
      return res.status(400).json({ msg: 'Không thể nạp/rút tiền tài khoản admin' });
    }

    if (user.balance < subAmount) {
      return res.status(400).json({ msg: 'Số dư không đủ' });
    }

    user.balance = Number(user.balance) - subAmount;
    await user.save();

    // Lưu giao dịch — để hiện trong Lịch sử / Thống kê của user
    const myMasked = maskAccount(decryptAccount(user.accountNumber));

    const tx = new Transaction({
      fromAccount: myMasked,
      fromUserId: user._id,
      fromName: user.fullName,
      toAccount: 'SYSTEM',
      toName: `Admin rút tiền (${req.admin.fullName})`,
      amount: subAmount,
      description: 'Admin rút tiền khỏi tài khoản',
      status: 'success'
    });

    await tx.save();

    await auditLog({
      req,
      action: 'ADMIN_SUBTRACT_MONEY',
      description: `Admin trừ ${subAmount.toLocaleString('vi-VN')} ₫ khỏi tài khoản: ${user.fullName}`,
      actorId: req.admin.id,
      actorName: req.admin.fullName,
      actorRole: 'admin',
      status: 'SUCCESS',
      metadata: { targetUserId: user._id, amount: subAmount, newBalance: user.balance }
    });

    // Thông báo cho user (chuông thông báo trên Navbar) — lưu vào DB rồi bắn realtime.
    // Trước đây bị gắn nhầm type 'transfer_sent' (đây là admin trừ tiền, không
    // phải chuyển khoản) — sửa thành 'withdraw' cho đúng bản chất.
    notifyUser({
      io: req.app.get('io'),
      userId: user._id,
      type: 'withdraw',
      message: `Tài khoản của bạn vừa bị trừ -${subAmount.toLocaleString('vi-VN')} ₫ bởi quản trị viên`,
      amount: subAmount,
    });

    res.json({ msg: 'Trừ tiền thành công', balance: Math.round(user.balance) });

  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});


// ===============================
// AUDIT LOG
// ===============================
router.get('/audit-logs', adminAuth, async (req, res) => {
  try {

    const { action, status, limit = 100, page = 1 } = req.query;

    const filter = {};
    if (action) filter.action = action;
    if (status) filter.status = status;

    const skip = (Number(page) - 1) * Number(limit);

    const logs = await AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit));

    const total = await AuditLog.countDocuments(filter);

    res.json({ logs, total, page: Number(page), limit: Number(limit) });

  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});

module.exports = router;