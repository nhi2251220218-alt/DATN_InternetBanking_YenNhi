import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation
} from 'react-router-dom';

import {
  AuthProvider,
  useAuth
} from './context/AuthContext';

import Navbar from './components/Navbar';
import ChatWidget from './components/ChatWidget';

import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Transfer from './pages/Transfer';
import History from './pages/History';
import Profile from './pages/Profile';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import QRPay from './pages/QRPay';
import Statistics from './pages/Statistics';

import AdminLogin from './admin/pages/AdminLogin';
import AdminDashboard from './admin/pages/AdminDashboard';

// Helper lấy admin an toàn
const getAdmin = () => {
  try {
    const raw = localStorage.getItem('admin');

    if (!raw || raw === 'undefined')
      return null;

    return JSON.parse(raw);
  } catch {
    return null;
  }
};

// USER Protected Route
const ProtectedRoute = ({ children }) => {
  const { user } = useAuth();

  return user
    ? children
    : <Navigate to="/login" />;
};

// ADMIN Protected Route
const AdminProtectedRoute = ({ children }) => {
  const admin = getAdmin();

  return admin
    ? children
    : <Navigate to="/admin/login" />;
};

// Các trang công khai (chưa đăng nhập) — Navbar và ChatWidget KHÔNG BAO GIỜ
// được hiện ở đây, kể cả khi state "user" chưa kịp cập nhật về null ngay lúc
// vừa bấm Đăng xuất (tránh bị "chớp" đè lên trang Đăng nhập).
const PUBLIC_ONLY_PATHS = ['/login', '/register', '/forgot-password', '/reset-password'];

function AppRoutes() {
  const { user } = useAuth();
  const location = useLocation();

  // Ẩn navbar + chat ở trang admin
  const isAdminPage =
    location.pathname.startsWith('/admin');

  const isPublicOnlyPage = PUBLIC_ONLY_PATHS.includes(location.pathname);

  const showUserChrome = user && !isAdminPage && !isPublicOnlyPage;

  return (
    <>
      {showUserChrome && <Navbar />}

      {/* Widget chat được gắn 1 LẦN DUY NHẤT ở đây cho toàn bộ phiên (giống Navbar),
          nên hiện trên mọi trang của khách hàng và không bị mất kết nối khi chuyển trang.
          KHÔNG gắn thêm <ChatWidget /> ở Dashboard hay chỗ nào khác. */}
      {showUserChrome && <ChatWidget />}

      <Routes>

        {/* USER */}
        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/register"
          element={<Register />}
        />

        <Route
          path="/forgot-password"
          element={<ForgotPassword />}
        />

        <Route
          path="/reset-password"
          element={<ResetPassword />}
        />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/transfer"
          element={
            <ProtectedRoute>
              <Transfer />
            </ProtectedRoute>
          }
        />

        <Route
          path="/history"
          element={
            <ProtectedRoute>
              <History />
            </ProtectedRoute>
          }
        />

        <Route
          path="/profile"
          element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          }
        />

        <Route
          path="/qr"
          element={
            <ProtectedRoute>
              <QRPay />
            </ProtectedRoute>
          }
        />

        <Route
          path="/statistics"
          element={
            <ProtectedRoute>
              <Statistics />
            </ProtectedRoute>
          }
        />

        {/* ADMIN */}
        <Route
          path="/admin/login"
          element={<AdminLogin />}
        />

        <Route
          path="/admin/dashboard"
          element={
            <AdminProtectedRoute>
              <AdminDashboard />
            </AdminProtectedRoute>
          }
        />

        {/* DEFAULT */}
        <Route
          path="*"
          element={<Navigate to="/login" />}
        />

      </Routes>
    </>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}