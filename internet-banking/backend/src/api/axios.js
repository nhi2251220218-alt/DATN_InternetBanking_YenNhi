import axios from 'axios';

const instance = axios.create({
  baseURL: 'http://localhost:5000/api',
});

instance.interceptors.request.use((config) => {

  const token = localStorage.getItem('token');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

// ─────────────────────────────────────────────────────────────────────────
// Response interceptor: xử lý khi phiên đăng nhập không còn hợp lệ nữa —
// ví dụ token hết hạn, hoặc admin vừa khóa tài khoản trong lúc người dùng
// đang có phiên đăng nhập cũ (backend nay đã kiểm tra isBlocked ở mỗi
// request, xem middleware/auth.js). Trước đây các trường hợp này chỉ hiện
// lỗi lẻ tẻ trên từng trang mà không đưa người dùng quay lại trang đăng
// nhập, khiến họ bị "kẹt" trên trang cũ với dữ liệu không còn dùng được.
// ─────────────────────────────────────────────────────────────────────────
instance.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const requestUrl = error.config?.url || '';

    // Không can thiệp vào chính request đăng nhập/đăng ký — lỗi 401 ở đó là
    // "sai mật khẩu"/"tài khoản bị khóa lúc đăng nhập", đã có UI riêng xử lý.
    const isAuthRequest = /\/(login|register|forgot-password|reset-password)\b/i.test(requestUrl);

    if ((status === 401 || status === 403) && !isAuthRequest) {
      const isAdminSession = Boolean(localStorage.getItem('admin'));
      const msg = error.response?.data?.msg || '';

      if (isAdminSession) {
        localStorage.clear();
        if (!window.location.pathname.startsWith('/admin/login')) {
          window.location.href = '/admin/login';
        }
      } else if (localStorage.getItem('token')) {
        localStorage.clear();
        try {
          sessionStorage.setItem(
            'sessionEndedMessage',
            msg || 'Phiên đăng nhập đã kết thúc. Vui lòng đăng nhập lại.'
          );
        } catch {
          // bỏ qua nếu trình duyệt chặn sessionStorage
        }
        if (!window.location.pathname.startsWith('/login')) {
          window.location.href = '/login';
        }
      }
    }

    return Promise.reject(error);
  }
);

export default instance;