import { useState } from 'react';
import axios from '../api/axios';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { KeyRound, Lock, ArrowLeft, Eye, EyeOff } from 'lucide-react';

export default function ResetPassword() {
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState(location.state?.email || '');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const validate = () => {
    if (!email.trim()) return 'Vui lòng nhập email';
    if (!otp.trim()) return 'Vui lòng nhập mã xác thực';
    if (!/^\d{6}$/.test(otp.trim())) return 'Mã xác thực phải gồm 6 chữ số';
    if (newPassword.length < 6) return 'Mật khẩu mới phải có ít nhất 6 ký tự';
    if (newPassword !== confirmPassword) return 'Mật khẩu xác nhận không khớp';
    return '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const err = validate();
    if (err) {
      setError(err);
      return;
    }
    setError('');
    setLoading(true);
    try {
      await axios.post('/auth/reset-password', {
        email: email.trim(),
        otp: otp.trim(),
        newPassword,
      });
      setSuccess(true);
      setTimeout(() => navigate('/login'), 2200);
    } catch (err2) {
      setError(err2.response?.data?.msg || 'Không thể đặt lại mật khẩu, vui lòng thử lại');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={S.page}>
      <div style={S.card}>
        <Link to="/forgot-password" style={S.backLink}>
          <ArrowLeft size={15} /> Chưa có mã? Gửi lại
        </Link>

        <div style={S.iconWrap}>
          <KeyRound size={26} color="#E8C97A" />
        </div>
        <h1 style={S.title}>Đặt lại mật khẩu</h1>
        <p style={S.subtitle}>
          Nhập mã xác thực đã gửi về email và mật khẩu mới cho tài khoản của bạn.
        </p>

        {success ? (
          <div style={S.success}>
            Đặt lại mật khẩu thành công! Đang chuyển đến trang đăng nhập...
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={S.form}>
            <div>
              <label htmlFor="rp-email" style={S.label}>Email</label>
              <div style={S.inputWrap}>
                <input
                  id="rp-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@vidu.com"
                  style={S.input}
                  autoComplete="email"
                />
              </div>
            </div>

            <div>
              <label htmlFor="rp-otp" style={S.label}>Mã xác thực (OTP)</label>
              <div style={S.inputWrap}>
                <input
                  id="rp-otp"
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="123456"
                  style={{ ...S.input, letterSpacing: '4px', fontWeight: 700 }}
                />
              </div>
            </div>

            <div>
              <label htmlFor="rp-new" style={S.label}>Mật khẩu mới</label>
              <div style={S.inputWrap}>
                <Lock size={15} color="rgba(255,255,255,0.4)" />
                <input
                  id="rp-new"
                  type={showPw ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  style={S.input}
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  style={S.eyeBtn}
                  aria-label="Ẩn/hiện mật khẩu"
                >
                  {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="rp-confirm" style={S.label}>Xác nhận mật khẩu mới</label>
              <div style={S.inputWrap}>
                <Lock size={15} color="rgba(255,255,255,0.4)" />
                <input
                  id="rp-confirm"
                  type={showPw ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới"
                  style={S.input}
                  autoComplete="new-password"
                />
              </div>
            </div>

            {error && <div role="alert" style={S.error}>{error}</div>}

            <button type="submit" disabled={loading} style={S.btn}>
              {loading ? 'Đang xử lý...' : 'Đặt lại mật khẩu'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

const S = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'radial-gradient(120% 60% at 10% -10%, rgba(62,107,214,0.10) 0%, transparent 55%), radial-gradient(90% 60% at 100% 0%, rgba(201,168,76,0.10) 0%, transparent 45%), #0A1628',
    padding: '24px',
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  },
  card: {
    width: '100%',
    maxWidth: '400px',
    background: 'linear-gradient(155deg, #0F2242 0%, #17335F 60%, #0A1526 100%)',
    border: '1px solid rgba(201,168,76,0.25)',
    borderRadius: '24px',
    padding: '32px 28px',
    boxShadow: '0 24px 60px rgba(0,0,0,0.4)',
  },
  backLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    color: 'rgba(255,255,255,0.55)',
    fontSize: '12.5px',
    textDecoration: 'none',
    marginBottom: '20px',
  },
  iconWrap: {
    width: '48px',
    height: '48px',
    borderRadius: '14px',
    background: 'rgba(232,201,122,0.12)',
    border: '1px solid rgba(232,201,122,0.3)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: '16px',
  },
  title: {
    fontFamily: "'Source Serif 4', serif",
    fontSize: '22px',
    fontWeight: 600,
    color: '#F3F5F9',
    margin: '0 0 8px',
  },
  subtitle: {
    fontSize: '13px',
    color: 'rgba(255,255,255,0.55)',
    lineHeight: 1.6,
    margin: '0 0 24px',
  },
  form: { display: 'flex', flexDirection: 'column', gap: '16px' },
  label: { fontSize: '12px', color: 'rgba(255,255,255,0.6)', fontWeight: 600, display: 'block', marginBottom: '6px' },
  inputWrap: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    background: 'rgba(255,255,255,0.06)',
    border: '1px solid rgba(255,255,255,0.14)',
    borderRadius: '12px',
    padding: '12px 14px',
  },
  input: {
    flex: 1,
    background: 'transparent',
    border: 'none',
    outline: 'none',
    color: '#F3F5F9',
    fontSize: '14px',
  },
  eyeBtn: {
    background: 'transparent',
    border: 'none',
    color: 'rgba(255,255,255,0.5)',
    cursor: 'pointer',
    padding: '2px',
    display: 'flex',
  },
  error: {
    background: 'rgba(168,70,46,0.15)',
    border: '1px solid rgba(168,70,46,0.4)',
    color: '#E8927C',
    fontSize: '12.5px',
    borderRadius: '10px',
    padding: '10px 12px',
  },
  success: {
    background: 'rgba(47,111,82,0.15)',
    border: '1px solid rgba(47,111,82,0.4)',
    color: '#7FD9A6',
    fontSize: '13px',
    borderRadius: '10px',
    padding: '14px',
    lineHeight: 1.6,
    textAlign: 'center',
  },
  btn: {
    padding: '13px',
    borderRadius: '12px',
    border: 'none',
    background: 'linear-gradient(135deg,#C9A84C,#E8C97A)',
    color: '#0A1628',
    fontSize: '14px',
    fontWeight: 700,
    cursor: 'pointer',
  },
};