// Script vá dữ liệu 1 lần: điền lại "toAccountFull" (số tài khoản đầy đủ của
// người nhận) cho các giao dịch CŨ được tạo trước khi field này tồn tại —
// để mục "Chuyển khoản nhanh" trên Dashboard bấm vào được ngay, không phải
// chờ bạn chuyển khoản mới.
//
// Cách chạy (từ thư mục backend/):
//   node scripts/backfillToAccountFull.js
//
// Cách làm: với mỗi giao dịch chuyển khoản (toAccount khác 'SYSTEM') mà
// chưa có toAccountFull, tìm User có fullName khớp đúng tên người nhận đã
// lưu trong giao dịch (toName). Nếu tìm thấy DUY NHẤT 1 người dùng khớp tên
// đó, giải mã số tài khoản thật của họ và điền vào. Nếu có nhiều người trùng
// tên (không chắc chắn là ai) hoặc không tìm thấy ai, giao dịch đó được bỏ
// qua (an toàn) — sẽ được liệt kê ra cuối script để bạn biết.

require('dotenv').config();
const mongoose = require('mongoose');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const { decryptAccount } = require('../utils/encryptionHelper');

const MONGO_URI =
  process.env.MONGO_URI ||
  process.env.MONGODB_URI ||
  'mongodb://127.0.0.1:27017/yn_banking';

async function run() {
  await mongoose.connect(MONGO_URI);
  console.log('✔ Đã kết nối MongoDB:', MONGO_URI);

  const missing = await Transaction.find({
    toAccount: { $ne: 'SYSTEM' },
    $or: [{ toAccountFull: { $exists: false } }, { toAccountFull: '' }],
  });

  console.log(`Tìm thấy ${missing.length} giao dịch chưa có số tài khoản đầy đủ.`);

  let updated = 0;
  let skippedNoMatch = 0;
  let skippedAmbiguous = 0;
  const skippedList = [];

  for (const tx of missing) {
    if (!tx.toName) {
      skippedNoMatch++;
      skippedList.push({ id: tx._id.toString(), reason: 'không có toName', toName: tx.toName });
      continue;
    }

    const candidates = await User.find({ fullName: tx.toName });

    if (candidates.length === 0) {
      skippedNoMatch++;
      skippedList.push({ id: tx._id.toString(), reason: 'không tìm thấy user', toName: tx.toName });
      continue;
    }

    if (candidates.length > 1) {
      skippedAmbiguous++;
      skippedList.push({ id: tx._id.toString(), reason: `${candidates.length} user trùng tên`, toName: tx.toName });
      continue;
    }

    const fullAccount = decryptAccount(candidates[0].accountNumber);
    tx.toAccountFull = fullAccount;
    await tx.save();
    updated++;
  }

  console.log(`\n✔ Đã cập nhật: ${updated} giao dịch`);
  console.log(`— Bỏ qua (không khớp user): ${skippedNoMatch}`);
  console.log(`— Bỏ qua (trùng tên nhiều user): ${skippedAmbiguous}`);

  if (skippedList.length > 0) {
    console.log('\nChi tiết các giao dịch bị bỏ qua:');
    skippedList.forEach((s) => {
      console.log(`  - Giao dịch ${s.id} → người nhận "${s.toName}": ${s.reason}`);
    });
  }

  await mongoose.disconnect();
  console.log('\n✔ Hoàn tất, đã ngắt kết nối.');
  process.exit(0);
}

run().catch((err) => {
  console.error('✘ Lỗi khi chạy script:', err);
  process.exit(1);
});