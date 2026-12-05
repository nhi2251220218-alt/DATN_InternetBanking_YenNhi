const express = require('express');
const router = express.Router();

const auth = require('../middleware/auth');
const User = require('../models/User');
const Beneficiary = require('../models/Beneficiary');
const { hashAccountForSearch, decryptAccount } = require('../utils/encryptionHelper');

// Giới hạn số lượng người nhận được lưu — tránh 1 tài khoản lưu vô hạn gây
// phình DB/UI (tương tự tinh thần các giới hạn khác đã có trong hệ thống).
const MAX_BENEFICIARIES = 30;

// ===============================
// Danh sách người nhận đã lưu của chính người dùng đang đăng nhập
// ===============================
router.get('/', auth, async (req, res) => {
  try {
    const list = await Beneficiary.find({ user: req.user.id })
      // Dùng gần đây nhất lên đầu; chưa dùng lần nào thì xếp theo mới lưu nhất
      .sort({ lastUsedAt: -1, createdAt: -1 })
      .lean();

    res.json(list);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});

// ===============================
// Lưu 1 người nhận mới
// ===============================
router.post('/', auth, async (req, res) => {
  try {
    const accountNumber = String(req.body.accountNumber || '').trim();
    const nickname = String(req.body.nickname || '').trim().slice(0, 50);

    if (!accountNumber) {
      return res.status(400).json({ msg: 'Vui lòng nhập số tài khoản' });
    }

    const me = await User.findById(req.user.id).select('accountNumber');
    if (!me) return res.status(404).json({ msg: 'Không tìm thấy người dùng' });

    // Không cho lưu chính số tài khoản của mình
    const myAccountNumber = decryptAccount(me.accountNumber);
    if (myAccountNumber === accountNumber) {
      return res.status(400).json({ msg: 'Không thể lưu chính số tài khoản của bạn' });
    }

    // Xác nhận số tài khoản có thật trong hệ thống — vừa tránh lưu rác, vừa
    // lấy sẵn tên chủ tài khoản để hiển thị nhanh sau này.
    const acctHash = hashAccountForSearch(accountNumber);
    const receiver = await User.findOne({ accountNumberHash: acctHash }).select('fullName');
    if (!receiver) {
      return res.status(404).json({ msg: 'Không tìm thấy tài khoản này' });
    }

    const currentCount = await Beneficiary.countDocuments({ user: req.user.id });
    if (currentCount >= MAX_BENEFICIARIES) {
      return res.status(400).json({
        msg: `Bạn chỉ có thể lưu tối đa ${MAX_BENEFICIARIES} người nhận. Vui lòng xóa bớt trước khi thêm mới.`,
      });
    }

    const beneficiary = await Beneficiary.create({
      user: req.user.id,
      accountNumber,
      nickname,
      cachedName: receiver.fullName,
    });

    res.status(201).json(beneficiary);
  } catch (err) {
    // Trùng số tài khoản đã lưu — do unique index { user, accountNumber }
    if (err.code === 11000) {
      return res.status(400).json({ msg: 'Bạn đã lưu người nhận này rồi' });
    }
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});

// ===============================
// Đổi biệt danh 1 người nhận đã lưu
// ===============================
router.put('/:id', auth, async (req, res) => {
  try {
    const nickname = String(req.body.nickname || '').trim().slice(0, 50);

    const beneficiary = await Beneficiary.findOne({ _id: req.params.id, user: req.user.id });
    if (!beneficiary) return res.status(404).json({ msg: 'Không tìm thấy người nhận này' });

    beneficiary.nickname = nickname;
    await beneficiary.save();

    res.json(beneficiary);
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});

// ===============================
// Xóa 1 người nhận đã lưu
// ===============================
router.delete('/:id', auth, async (req, res) => {
  try {
    const result = await Beneficiary.deleteOne({ _id: req.params.id, user: req.user.id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ msg: 'Không tìm thấy người nhận này' });
    }
    res.json({ msg: 'Đã xóa' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Lỗi server' });
  }
});

module.exports = router;