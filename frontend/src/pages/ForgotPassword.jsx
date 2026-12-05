import { useState } from 'react';
import axios from '../api/axios';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, ArrowLeft, ShieldCheck, ExternalLink } from 'lucide-react';

export default function ForgotPassword() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');

  const validate = () => {
    if (!email.trim()) return 'Vui lòng nhập email';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Email không hợp lệ';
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
      const res = await axios.post('/auth/forgot-password', { email: email.trim() });
      setSent(true);
      setPreviewUrl(res.data?.previewUrl || '');
    } catch (err2) {
      setError(err2.response?.data?.msg || 'Không thể gửi yêu cầu, vui lòng thử lại');
    } finally {
      setLoading(false);
    }
  };

  const goToReset = () => {
    navigate('/reset-password', { state: { email: email.trim() } });
  };

  return (
    <div style={S.page}>
      <div style={S.card}>
        <Link to="/login" style={S.backLink}>
          <ArrowLeft size={15} /> Quay lại đăng nhập
        </Link>

        <div style={S.iconWrap}>
          <ShieldCheck size={26} color="#E8C97A" />
        </div>
        <h1 style={S.title}>Quên mật khẩu</h1>
        <p style={S.subtitle}>
          Nhập email đã đăng ký, chúng tôi sẽ gửi mã xác thực (OTP) gồm 6 số để bạn đặt lại mật khẩu.
        </p>

        {!sent ? (
          <form onSubmit={handleSubmit} style={S.form}>
            <label htmlFor="fp-email" style={S.label}>Email</label>
            <div style={S.inputWrap}>
              <Mail size={16} color="rgba(255,255,255,0.4)" />
              <input
                id="fp-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@vidu.com"
                style={S.input}
                autoComplete="email"
              />
            </div>

            {error && <div role="alert" style={S.error}>{error}</div>}

            <button type="submit" disabled={loading} style={S.btn}>
              {loading ? 'Đang gửi...' : 'Gửi mã xác thực'}
            </button>
          </form>
        ) : (
          <div style={S.form}>
            <div style={S.success}>
              Nếu email tồn tại trong hệ thống, mã xác thực đã được gửi. Mã có hiệu lực trong 10 phút.
            </div>

            {previewUrl && (
              <a href={previewUrl} target="_blank" rel="noreferrer" style={S.previewBtn}>
                <ExternalLink size={15} /> Xem email vừa gửi (môi trường thử nghiệm)
              </a>
            )}

            <p style={S.hint}>
              * Vì đây là môi trường đồ án/thử nghiệm, email được gửi qua hộp thư giả lập
              Ethereal — bấm nút phía trên để mở email và lấy mã OTP, không cần hộp thư thật.
            </p>

            <button type="button" onClick={goToReset} style={S.btn}>
              Tôi đã có mã, đặt lại mật khẩu
            </button>
          </div>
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
  form: { display: 'flex', flexDirection: 'column', gap: '14px' },
  label: { fontSize: '12px', color: 'rgba(255,255,255,0.6)', fontWeight: 600 },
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
    fontSize: '12.5px',
    borderRadius: '10px',
    padding: '12px 14px',
    lineHeight: 1.5,
  },
  previewBtn: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: '8px',
    padding: '11px',
    borderRadius: '12px',
    background: 'rgba(62,107,214,0.15)',
    border: '1px solid rgba(110,147,232,0.4)',
    color: '#8FA6F0',
    fontSize: '13px',
    fontWeight: 600,
    textDecoration: 'none',
  },
  hint: {
    fontSize: '11px',
    color: 'rgba(255,255,255,0.4)',
    lineHeight: 1.6,
    margin: 0,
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