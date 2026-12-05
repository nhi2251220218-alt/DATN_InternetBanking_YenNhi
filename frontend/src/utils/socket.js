import { io } from 'socket.io-client';

// ⚠️ npm install socket.io-client (frontend) và npm install socket.io (backend) nếu chưa có.
let socket = null;
let currentToken = null;

// token: truyền vào token JWT tương ứng (token khách hàng hoặc token admin —
// backend/socket/chatSocket.js đã xử lý được cả 2 dạng payload).
export function getSocket(token) {
  // Nếu đã có socket nhưng được gọi với token KHÁC với lúc tạo (vd: vừa đăng
  // nhập lại bằng tài khoản khác trong cùng 1 tab, không reload trang) thì
  // phải ngắt kết nối cũ và tạo lại — nếu không, server vẫn nhận diện danh
  // tính CŨ cho mọi tin nhắn gửi đi sau đó (đây chính là lỗi hiển thị sai
  // tên người gửi khi admin trả lời hoặc khi khách hàng gửi tin).
  if (socket && token && token !== currentToken) {
    socket.disconnect();
    socket = null;
  }

  if (!socket) {
    currentToken = token;
    socket = io('http://localhost:5000', {
      auth: { token },
      autoConnect: false,
    });
  }
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
  currentToken = null;
}