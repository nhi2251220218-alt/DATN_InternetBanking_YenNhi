const express = require('express');
const http = require('http');
const mongoose = require('mongoose');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { Server } = require('socket.io');

require('dotenv').config();

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const adminRoutes = require('./routes/adminRoutes');
const adminChatRoutes = require('./routes/adminChat');
const chatRoutes = require('./routes/chatRoutes');
const promotionRoutes = require('./routes/promotionRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const initChatSocket = require('./socket/chatSocket');

const app = express();

// ⚠️ Đổi origin này thành đúng địa chỉ frontend của bạn khi deploy thật
// (có thể đặt CLIENT_ORIGIN trong file .env thay vì sửa code)
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:3000';
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors({ origin: CLIENT_ORIGIN, credentials: true }));
app.use(express.json());

// ---- Rate limit (FR-24, TC-SC-04, TC-SC-05) ----
// Giới hạn chung: 300 request / 15 phút / IP cho toàn bộ API
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { msg: 'Bạn đã gửi quá nhiều yêu cầu, vui lòng thử lại sau 15 phút.' },
});

// Giới hạn riêng cho đăng nhập / đăng ký: 20 request / 15 phút / IP (chống dò mật khẩu)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { msg: 'Quá nhiều yêu cầu đăng nhập/đăng ký, vui lòng thử lại sau 15 phút.' },
});

// Phải đặt TRƯỚC các route bên dưới thì mới có tác dụng
app.use('/api', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/admin/login', authLimiter);

// Routes (hỗ trợ cả 2 prefix để tương thích frontend)
app.use('/api/auth', authRoutes);

app.use('/api/user', userRoutes);       // frontend gọi /api/user
app.use('/api/users', userRoutes);      // giữ lại cũ

app.use('/api/transaction', transactionRoutes);   // frontend gọi /api/transaction
app.use('/api/transactions', transactionRoutes);  // giữ lại cũ

app.use('/api/admin', adminRoutes);
app.use('/api/admin/chat', adminChatRoutes);
app.use('/api/chat', chatRoutes);

// Ưu đãi liên quan (modal khi bấm card trên Dashboard) — frontend gọi /api/promotions/:cardKey
app.use('/api/promotions', promotionRoutes);

// Thông báo (lưu DB + real-time): GET danh sách, PATCH đánh dấu đã đọc, DELETE xóa hết
app.use('/api/notifications', notificationRoutes);

// ---- HTTP + Socket.IO dùng chung 1 server, chung 1 port ----
const httpServer = http.createServer(app);

const io = new Server(httpServer, {
  cors: {
    origin: CLIENT_ORIGIN,
    credentials: true,
  },
});

// Cho các route REST (chatRoutes, adminChat...) truy cập io qua req.app.get('io')
app.set('io', io);

// Gắn toàn bộ logic xác thực + sự kiện chat vào Socket.IO
initChatSocket(io);

// MongoDB
mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log('MongoDB connected');
    httpServer.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.log(err);
  });