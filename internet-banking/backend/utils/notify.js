const Notification = require('../models/Notification');

// Helper dùng chung — thay thế cho việc trước đây mỗi nơi (routes/transactionRoutes.js,
// routes/adminRoutes.js) tự gọi thẳng io.to(...).emit('new_notification', {...})
// mà KHÔNG lưu gì vào DB cả. Giờ mỗi thông báo được lưu thật vào DB trước,
// rồi mới bắn realtime kèm _id thật — để Navbar có thể tải lại đúng lịch sử
// khi F5, và người dùng offline lúc xảy ra sự kiện vẫn thấy được khi quay lại.
async function notifyUser({ io, userId, type, message, amount = null }) {
  try {
    const notif = await Notification.create({ user: userId, type, message, amount });

    if (io) {
      io.to(`user:${userId}`).emit('new_notification', {
        _id: notif._id,
        type: notif.type,
        message: notif.message,
        amount: notif.amount,
        read: notif.read,
        at: notif.createdAt,
      });
    }

    return notif;
  } catch (err) {
    console.error('Không thể tạo thông báo:', err.message);
    return null;
  }
}

module.exports = { notifyUser };