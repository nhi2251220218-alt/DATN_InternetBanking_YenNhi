const express = require('express');
const router = express.Router();

const auth = require('../middleware/auth');

const User = require('../models/User');
const Transaction = require('../models/Transaction');
const PendingTransfer = require('../models/PendingTransfer');
const Beneficiary = require('../models/Beneficiary');

const bcrypt = require('bcryptjs');
const auditLog = require('../utils/auditLogger');
const { notifyUser } = require('../utils/notify');
const { sendTransferOTPEmail } = require('../utils/mailer');
const {
  hashAccountForSearch,
  decryptAccount,
  maskAccount
} = require('../utils/encryptionHelper');


// ==============================
// CẤU HÌNH HẠN MỨC / BẢO MẬT GIAO DỊCH
// ==============================
// Hạn mức tổng chuyển khoản trong 1 ngày cho mỗi tài khoản — khớp với con số
// đã hiển thị sẵn ở giao diện Transfer.jsx ("Hạn mức 500 triệu/ngày").
const DAILY_TRANSFER_LIMIT = 500_000_000;

// Từ mức này trở lên, giao dịch bắt buộc phải xác thực thêm bằng mã OTP gửi
// qua email trước khi thực sự trừ/cộng tiền — tương tự cơ chế 2FA của ngân hàng thật.
const OTP_REQUIRED_THRESHOLD = 20_000_000;

// OTP xác thực giao dịch có hiệu lực trong 10 phút, tối đa 5 lần nhập sai.
const TRANSFER_OTP_TTL_MS = 10 * 60 * 1000;
const TRANSFER_OTP_MAX_ATTEMPTS = 5;


// Tính tổng số tiền đã chuyển THÀNH CÔNG trong ngày hôm nay của 1 tài khoản
// (dùng STK đã mask, vì Transaction đang lưu fromAccount dạng masked).
async function getTodayTransferredTotal(senderMaskedAccount) {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const result = await Transaction.aggregate([
    {
      $match: {
        fromAccount: senderMaskedAccount,
        status: 'success',
        createdAt: { $gte: startOfDay }
      }
    },
    {
      $group: { _id: null, total: { $sum: '$amount' } }
    }
  ]);

  return result[0]?.total || 0;
}

// Thực hiện chuyển tiền THẬT SỰ (trừ/cộng số dư, lưu Transaction, ghi audit
// log) — dùng chung cho cả 2 luồng: chuyển ngay (không cần OTP) và chuyển
// sau khi đã xác thực OTP thành công.
async function executeTransfer({ req, sender, receiver, transferAmount, description }) {
  // Kiểm tra lại số dư ngay trước khi trừ tiền — phòng trường hợp số dư đã
  // thay đổi trong lúc chờ xác thực OTP (vài phút trước đó).
  if (Number(sender.balance) < transferAmount) {
    const err = new Error('Số dư không đủ');
    err.statusCode = 400;
    throw err;
  }

  sender.balance = Number(sender.balance) - transferAmount;
  receiver.balance = Number(receiver.balance) + transferAmount;

  await sender.save();
  await receiver.save();

  const senderMasked = maskAccount(decryptAccount(sender.accountNumber));
  const receiverFull = decryptAccount(receiver.accountNumber);
  const receiverMasked = maskAccount(receiverFull);

  const tx = new Transaction({
    fromAccount: senderMasked,
    fromName: sender.fullName,
    fromUserId: sender._id,
    toAccount: receiverMasked,
    toUserId: receiver._id,
    toName: receiver.fullName,
    // Số tài khoản ĐẦY ĐỦ của người nhận — KHÔNG hiển thị trong lịch sử giao
    // dịch (FE không đọc trường này ở đó), chỉ dùng nội bộ để mục "Chuyển
    // khoản nhanh" trên Dashboard tự điền lại đúng người khi bấm vào.
    toAccountFull: receiverFull,
    amount: transferAmount,
    description,
    status: 'success'
  });

  await tx.save();

  await auditLog({
    req,
    action: 'TRANSFER_SUCCESS',
    description: `Chuyển tiền thành công: ${sender.fullName} → ${receiver.fullName}, ${transferAmount.toLocaleString('vi-VN')} ₫`,
    actorId: sender._id,
    actorName: sender.fullName,
    actorRole: 'user',
    status: 'SUCCESS',
    metadata: {
      fromAccount: senderMasked,
      toAccount: receiverMasked,
      amount: transferAmount,
      description
    }
  });

  // Nếu người nhận này nằm trong danh sách "người nhận yêu thích" của người
  // gửi, cập nhật lastUsedAt để lần sau nó được xếp lên đầu danh sách (giống
  // cách các app ngân hàng khác ưu tiên hiển thị người nhận gần đây nhất).
  // Không chặn luồng chính nếu lỗi — đây chỉ là tiện ích sắp xếp, không phải
  // dữ liệu giao dịch cốt lõi.
  Beneficiary.updateOne(
    { user: sender._id, accountNumber: receiverFull },
    { lastUsedAt: new Date() }
  ).catch((err) => console.error('Không thể cập nhật lastUsedAt cho beneficiary:', err.message));

  // ─── Thông báo real-time qua Socket.io + lưu vào DB ───
  // io được lấy từ req.app (server.js đã set: app.set('io', io)), giống hệt
  // cách adminChat.js đang dùng — mỗi user tự động ở trong phòng riêng
  // `user:<id>` (xem socket/chatSocket.js) nên bắn thẳng vào đó là đến đúng người.
  // notifyUser() lưu thông báo vào DB trước rồi mới bắn realtime, để người
  // dùng vẫn thấy lại được khi F5 hoặc lúc không online.
  const io = req.app.get('io');
  notifyUser({
    io,
    userId: receiver._id,
    type: 'transfer_received',
    message: `Bạn vừa nhận ${transferAmount.toLocaleString('vi-VN')} ₫ từ ${sender.fullName}`,
    amount: transferAmount,
  });
  notifyUser({
    io,
    userId: sender._id,
    type: 'transfer_sent',
    message: `Chuyển khoản thành công ${transferAmount.toLocaleString('vi-VN')} ₫ đến ${receiver.fullName}`,
    amount: transferAmount,
  });

  return { balance: Math.round(sender.balance) };
}


// ==============================
// NẠP TIỀN
// ==============================
// Người dùng KHÔNG còn được tự nạp tiền — endpoint /transactions/deposit đã
// bị gỡ bỏ. Nạp/rút tiền cho người dùng giờ chỉ do ADMIN thực hiện, thông
// qua PUT /api/admin/add-money/:id và PUT /api/admin/subtract-money/:id
// (xem routes/adminRoutes.js).


// ==============================
// CHUYỂN TIỀN
// ==============================
router.post('/transfer', auth, async (req, res) => {
  try {
    const {
      toAccount,
      amount,
      description,
      transferPassword
    } = req.body;

    // Kiểm tra mật khẩu chuyển tiền
    if (!transferPassword) {
      return res.status(400).json({
        msg: 'Thiếu mật khẩu chuyển tiền'
      });
    }

    // Tìm người gửi
    const sender = await User.findById(req.user.id);

    if (!sender) {
      return res.status(404).json({
        msg: 'Không tìm thấy tài khoản gửi'
      });
    }

    // Kiểm tra tài khoản bị khóa
    if (sender.isBlocked) {
      return res.status(403).json({
        msg: 'Tài khoản đã bị khóa'
      });
    }

    // So sánh mật khẩu chuyển tiền
    const isMatch = await bcrypt.compare(
      transferPassword,
      sender.transferPassword
    );

    if (!isMatch) {
      await auditLog({
        req,
        action: 'TRANSFER_FAILED',
        description: `Chuyển tiền thất bại: sai mật khẩu chuyển tiền`,
        actorId: sender._id,
        actorName: sender.fullName,
        actorRole: 'user',
        status: 'FAILED',
        metadata: { toAccount: maskAccount(toAccount), amount }
      });
      return res.status(400).json({
        msg: 'Mật khẩu chuyển tiền không đúng'
      });
    }

    // Tìm người nhận — dùng hash để lookup (STK trong DB đã mã hóa)
    const toAccountHash = hashAccountForSearch(toAccount);
    const receiver = await User.findOne({ accountNumberHash: toAccountHash });

    if (!receiver) {
      return res.status(404).json({
        msg: 'Tài khoản nhận không tồn tại'
      });
    }

    // Không cho chuyển cho chính mình
    if (sender.accountNumberHash === toAccountHash) {
      return res.status(400).json({
        msg: 'Không thể chuyển cho chính mình'
      });
    }

    // Chuyển amount về số nguyên
    const transferAmount = parseInt(amount, 10);

    // Kiểm tra số tiền
    if (isNaN(transferAmount) || transferAmount <= 0) {
      return res.status(400).json({
        msg: 'Số tiền không hợp lệ'
      });
    }

    // Kiểm tra số dư
    if (Number(sender.balance) < transferAmount) {
      return res.status(400).json({
        msg: 'Số dư không đủ'
      });
    }

    // ─── Kiểm tra hạn mức chuyển khoản trong ngày ───
    const senderMasked = maskAccount(decryptAccount(sender.accountNumber));
    const alreadyTransferredToday = await getTodayTransferredTotal(senderMasked);

    if (alreadyTransferredToday + transferAmount > DAILY_TRANSFER_LIMIT) {
      const remaining = Math.max(DAILY_TRANSFER_LIMIT - alreadyTransferredToday, 0);

      await auditLog({
        req,
        action: 'TRANSFER_FAILED',
        description: `Chuyển tiền thất bại: vượt hạn mức ngày (đã chuyển ${alreadyTransferredToday.toLocaleString('vi-VN')} ₫, còn lại ${remaining.toLocaleString('vi-VN')} ₫)`,
        actorId: sender._id,
        actorName: sender.fullName,
        actorRole: 'user',
        status: 'FAILED',
        metadata: { amount: transferAmount, alreadyTransferredToday }
      });

      return res.status(400).json({
        msg: `Vượt hạn mức chuyển khoản ${DAILY_TRANSFER_LIMIT.toLocaleString('vi-VN')} ₫/ngày. Bạn đã chuyển ${alreadyTransferredToday.toLocaleString('vi-VN')} ₫ hôm nay, chỉ còn có thể chuyển tối đa ${remaining.toLocaleString('vi-VN')} ₫`
      });
    }

    // ─── Giao dịch lớn: bắt buộc xác thực OTP qua email trước khi thực hiện ───
    if (transferAmount >= OTP_REQUIRED_THRESHOLD) {
      // Dọn các pending transfer cũ (nếu có) của cùng người gửi để tránh rác
      await PendingTransfer.deleteMany({ sender: sender._id });

      const otp = String(Math.floor(100000 + Math.random() * 900000));
      const hashedOtp = await bcrypt.hash(otp, 10);

      const pending = new PendingTransfer({
        sender: sender._id,
        toAccountHash,
        amount: transferAmount,
        description: description || '',
        otp: hashedOtp,
        otpExpires: new Date(Date.now() + TRANSFER_OTP_TTL_MS),
        attempts: 0
      });

      await pending.save();

      const receiverMaskedForEmail = maskAccount(decryptAccount(receiver.accountNumber));
      const { previewUrl } = await sendTransferOTPEmail(sender.email, otp, sender.fullName, {
        amount: transferAmount,
        toAccountMasked: receiverMaskedForEmail
      });

      await auditLog({
        req,
        action: 'TRANSFER_OTP_REQUESTED',
        description: `Yêu cầu OTP xác thực giao dịch lớn: ${sender.fullName} → ${receiver.fullName}, ${transferAmount.toLocaleString('vi-VN')} ₫`,
        actorId: sender._id,
        actorName: sender.fullName,
        actorRole: 'user',
        status: 'SUCCESS',
        metadata: { amount: transferAmount }
      });

      return res.json({
        requireOtp: true,
        pendingId: pending._id,
        msg: 'Giao dịch giá trị lớn cần xác thực OTP. Mã đã được gửi về email của bạn.',
        ...(process.env.NODE_ENV !== 'production' ? { previewUrl } : {})
      });
    }

    // ─── Giao dịch nhỏ hơn ngưỡng OTP: thực hiện ngay ───
    const result = await executeTransfer({
      req,
      sender,
      receiver,
      transferAmount,
      description
    });

    res.json({
      msg: 'Chuyển tiền thành công',
      balance: result.balance
    });

  } catch (err) {
    console.error(err);
    res.status(err.statusCode || 500).json({
      msg: err.statusCode ? err.message : 'Giao dịch thất bại'
    });
  }
});


// ==============================
// XÁC THỰC OTP ĐỂ HOÀN TẤT GIAO DỊCH LỚN
// ==============================
router.post('/transfer/confirm-otp', auth, async (req, res) => {
  try {
    const { pendingId, otp } = req.body;

    if (!pendingId || !otp) {
      return res.status(400).json({
        msg: 'Vui lòng nhập mã OTP'
      });
    }

    const pending = await PendingTransfer.findById(pendingId);

    if (!pending) {
      return res.status(400).json({
        msg: 'Yêu cầu xác thực đã hết hạn hoặc không tồn tại, vui lòng thực hiện lại giao dịch'
      });
    }

    // Chỉ chủ giao dịch mới được xác thực OTP của chính mình
    if (String(pending.sender) !== String(req.user.id)) {
      return res.status(403).json({
        msg: 'Không có quyền xác thực giao dịch này'
      });
    }

    if (pending.otpExpires.getTime() < Date.now()) {
      await PendingTransfer.deleteOne({ _id: pending._id });
      return res.status(400).json({
        msg: 'Mã OTP đã hết hạn, vui lòng thực hiện lại giao dịch'
      });
    }

    if (pending.attempts >= TRANSFER_OTP_MAX_ATTEMPTS) {
      await PendingTransfer.deleteOne({ _id: pending._id });
      return res.status(400).json({
        msg: 'Bạn đã nhập sai mã quá nhiều lần, vui lòng thực hiện lại giao dịch'
      });
    }

    const isOtpMatch = await bcrypt.compare(otp, pending.otp);

    if (!isOtpMatch) {
      pending.attempts += 1;
      await pending.save();
      return res.status(400).json({
        msg: `Mã OTP không đúng (còn ${TRANSFER_OTP_MAX_ATTEMPTS - pending.attempts} lần thử)`
      });
    }

    // OTP đúng — lấy lại sender/receiver mới nhất rồi thực hiện chuyển tiền thật
    const sender = await User.findById(pending.sender);
    const receiver = await User.findOne({ accountNumberHash: pending.toAccountHash });

    if (!sender || !receiver) {
      await PendingTransfer.deleteOne({ _id: pending._id });
      return res.status(404).json({
        msg: 'Không tìm thấy tài khoản gửi hoặc nhận, vui lòng thực hiện lại giao dịch'
      });
    }

    if (sender.isBlocked) {
      await PendingTransfer.deleteOne({ _id: pending._id });
      return res.status(403).json({
        msg: 'Tài khoản đã bị khóa'
      });
    }

    // Kiểm tra lại hạn mức ngày một lần nữa (phòng trường hợp người dùng đã
    // thực hiện thêm giao dịch khác trong lúc chờ xác thực OTP)
    const senderMasked = maskAccount(decryptAccount(sender.accountNumber));
    const alreadyTransferredToday = await getTodayTransferredTotal(senderMasked);

    if (alreadyTransferredToday + pending.amount > DAILY_TRANSFER_LIMIT) {
      await PendingTransfer.deleteOne({ _id: pending._id });
      const remaining = Math.max(DAILY_TRANSFER_LIMIT - alreadyTransferredToday, 0);
      return res.status(400).json({
        msg: `Vượt hạn mức chuyển khoản ${DAILY_TRANSFER_LIMIT.toLocaleString('vi-VN')} ₫/ngày. Chỉ còn có thể chuyển tối đa ${remaining.toLocaleString('vi-VN')} ₫`
      });
    }

    const result = await executeTransfer({
      req,
      sender,
      receiver,
      transferAmount: pending.amount,
      description: pending.description
    });

    await PendingTransfer.deleteOne({ _id: pending._id });

    res.json({
      msg: 'Chuyển tiền thành công',
      balance: result.balance
    });

  } catch (err) {
    console.error(err);
    res.status(err.statusCode || 500).json({
      msg: err.statusCode ? err.message : 'Xác thực giao dịch thất bại'
    });
  }
});


// ==============================
// LẤY TÊN NGƯỜI NHẬN
// ==============================
router.get('/recipient-name', auth, async (req, res) => {
  try {
    const { accountNumber } = req.query;

    if (!accountNumber) {
      return res.status(400).json({
        msg: 'Thiếu số tài khoản'
      });
    }

    const acctHash = hashAccountForSearch(accountNumber);
    const user = await User.findOne({ accountNumberHash: acctHash });

    if (!user) {
      return res.status(404).json({
        msg: 'Không tìm thấy tài khoản'
      });
    }

    res.json({
      name: user.fullName
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({
      msg: 'Lỗi server'
    });
  }
});


// ==============================
// LỊCH SỬ GIAO DỊCH
// ==============================
router.get('/history', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        msg: 'Không tìm thấy người dùng'
      });
    }

    const { startDate, endDate } = req.query;

    const myMasked = maskAccount(decryptAccount(user.accountNumber));

    let filter = {
      $or: [
        { fromAccount: myMasked },
        { toAccount: myMasked }
      ]
    };

    if (startDate || endDate) {
      filter.createdAt = {};

      if (startDate) {
        filter.createdAt.$gte = new Date(startDate);
      }

      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    const transactions = await Transaction.find(filter).sort({ createdAt: -1 });

    res.json(transactions);

  } catch (err) {
    console.error(err);
    res.status(500).json({
      msg: 'Lỗi lấy lịch sử giao dịch'
    });
  }
});

// ==============================
// THỐNG KÊ THU / CHI (cho trang biểu đồ)
// ==============================
router.get('/stats', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        msg: 'Không tìm thấy người dùng'
      });
    }

    const myMasked = maskAccount(decryptAccount(user.accountNumber));

    // Số tháng muốn xem (mặc định 6 tháng gần nhất, tối đa 12)
    const months = Math.min(Math.max(parseInt(req.query.months, 10) || 6, 1), 12);

    const now = new Date();
    const rangeStart = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);

    const transactions = await Transaction.find({
      status: 'success',
      createdAt: { $gte: rangeStart },
      $or: [
        { fromAccount: myMasked },
        { toAccount: myMasked }
      ]
    }).sort({ createdAt: 1 });

    // Khởi tạo sẵn khung các tháng theo thứ tự thời gian — kể cả tháng
    // không phát sinh giao dịch nào vẫn hiển thị cột 0 trên biểu đồ.
    const monthKeys = [];
    const monthlyMap = {};

    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthKeys.push(key);
      monthlyMap[key] = { month: key, income: 0, expense: 0 };
    }

    const curKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    let monthIncome = 0;
    let monthExpense = 0;
    let monthTxCount = 0; // tổng số giao dịch (cả nhận + chuyển) trong tháng hiện tại

    // Gộp theo tài khoản nhận để tìm "top người nhận chuyển khoản" — dùng
    // thay cho khái niệm category vì hệ thống hiện chưa phân loại giao dịch.
    const recipientMap = {};

    for (const tx of transactions) {
      const d = new Date(tx.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

      if (!monthlyMap[key]) continue; // an toàn, phòng lệch mốc thời gian

      const isIncome = tx.toAccount === myMasked;
      const isExpense = tx.fromAccount === myMasked;

      if (key === curKey && (isIncome || isExpense)) monthTxCount += 1;

      if (isIncome) {
        monthlyMap[key].income += tx.amount;
        if (key === curKey) monthIncome += tx.amount;
      }

      if (isExpense) {
        monthlyMap[key].expense += tx.amount;
        if (key === curKey) monthExpense += tx.amount;

        if (tx.toAccount && tx.toAccount !== 'SYSTEM') {
          if (!recipientMap[tx.toAccount]) {
            recipientMap[tx.toAccount] = {
              account: tx.toAccount,       // dạng che (•••• 2908) — chỉ để hiển thị nếu cần
              accountFull: tx.toAccountFull || '', // số đầy đủ — dùng để tự điền lại ở trang Chuyển tiền
              name: tx.toName,
              total: 0,
              count: 0
            };
          }
          recipientMap[tx.toAccount].total += tx.amount;
          recipientMap[tx.toAccount].count += 1;
          recipientMap[tx.toAccount].name = tx.toName; // giữ tên hiển thị mới nhất
          if (tx.toAccountFull) recipientMap[tx.toAccount].accountFull = tx.toAccountFull;
        }
      }
    }

    const monthly = monthKeys.map((k) => monthlyMap[k]);

    const topRecipients = Object.values(recipientMap)
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);

    res.json({
      monthly,
      currentMonth: {
        income: monthIncome,
        expense: monthExpense,
        net: monthIncome - monthExpense,
        txCount: monthTxCount
      },
      topRecipients,
      balance: Math.round(user.balance)
    });

  } catch (err) {
    console.error(err);
    res.status(500).json({
      msg: 'Lỗi lấy thống kê'
    });
  }
});

module.exports = router;