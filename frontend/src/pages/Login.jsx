import { useState, useEffect } from 'react';
import axios from 'axios';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

import { Landmark, LockKeyhole, Mail, Eye, EyeOff, UserCog, Users, ArrowRight, Shield, Zap, Globe } from 'lucide-react';

/* ─── Keyframe injector ─── */
const injectStyles = () => {
  if (document.getElementById('yn-login-styles')) return;
  const style = document.createElement('style');
  style.id = 'yn-login-styles';
  style.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@300;400;500;600;700&family=DM+Sans:wght@300;400;500;600&display=swap');

    * { box-sizing: border-box; }

    @keyframes floatOrb {
      0%, 100% { transform: translateY(0px) scale(1); }
      50% { transform: translateY(-30px) scale(1.04); }
    }
    @keyframes fadeUp {
      from { opacity: 0; transform: translateY(28px); }
      to   { opacity: 1; transform: translateY(0);    }
    }
    @keyframes shimmer {
      0%   { background-position: -200% center; }
      100% { background-position:  200% center; }
    }
    @keyframes pulse-ring {
      0%   { box-shadow: 0 0 0 0px rgba(201,168,76,0.35); }
      70%  { box-shadow: 0 0 0 14px rgba(201,168,76,0); }
      100% { box-shadow: 0 0 0 0px rgba(201,168,76,0); }
    }
    @keyframes livePulseDot {
      0%, 100% { opacity: 1; transform: scale(1); box-shadow: 0 0 0 0 rgba(111,207,151,0.5); }
      50%      { opacity: 0.7; transform: scale(0.82); box-shadow: 0 0 0 5px rgba(111,207,151,0); }
    }
    @keyframes lineGrow {
      from { width: 0; }
      to   { width: 48px; }
    }
    @keyframes gridFade {
      from { opacity: 0; }
      to   { opacity: 0.04; }
    }
    @keyframes spin-slow {
      from { transform: rotate(0deg); }
      to   { transform: rotate(360deg); }
    }
    @keyframes counterSpin {
      from { transform: rotate(0deg); }
      to   { transform: rotate(-360deg); }
    }
    @keyframes shakeX {
      10%, 90% { transform: translateX(-1px); }
      20%, 80% { transform: translateX(2px); }
      30%, 50%, 70% { transform: translateX(-4px); }
      40%, 60% { transform: translateX(4px); }
    }
    @keyframes spinLoader {
      to { transform: rotate(360deg); }
    }

    .yn-page       { animation: fadeUp 0.8s ease both; }
    .yn-left-inner { animation: fadeUp 0.9s 0.1s ease both; }
    .yn-form-box   { animation: fadeUp 0.9s 0.2s ease both; }

    .yn-btn:hover  { transform: translateY(-2px); box-shadow: 0 12px 40px rgba(201,168,76,0.4) !important; }
    .yn-btn:active { transform: translateY(0px) scale(0.99); }

    .yn-input-wrap input:focus {
      border-color: rgba(201,168,76,0.6) !important;
      background: rgba(255,255,255,0.06) !important;
      box-shadow: 0 0 0 4px rgba(201,168,76,0.08);
    }

    .yn-type-btn:hover { opacity: 0.9; }

    .yn-link { color: #C9A84C; text-decoration: none; font-weight: 500; }
    .yn-link:hover { text-decoration: underline; }

    .yn-forgot-link { color: rgba(255,255,255,0.4); text-decoration: none; font-weight: 500; transition: color 0.2s; }
    .yn-forgot-link:hover { color: #E8C97A; text-decoration: underline; }

    .orb1 { animation: floatOrb 10s ease-in-out infinite; }
    .orb2 { animation: floatOrb 14s ease-in-out infinite reverse; }
    .orb3 { animation: floatOrb 18s ease-in-out infinite 4s; }
    .orb4 { animation: floatOrb 16s ease-in-out infinite reverse 2s; }

    .shimmer-text {
      background: linear-gradient(90deg, #C9A84C, #E8C97A, #fff, #E8C97A, #C9A84C);
      background-size: 200% auto;
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      background-clip: text;
      animation: shimmer 5s linear infinite;
    }

    .accent-line {
      display: block;
      height: 2px;
      background: linear-gradient(90deg, #C9A84C, transparent);
      animation: lineGrow 1s 0.6s ease both;
    }

    .logo-ring {
      animation: pulse-ring 2.5s ease-out infinite;
    }

    .live-dot-login {
      animation: livePulseDot 2s ease-in-out infinite;
    }

    .grid-bg {
      animation: gridFade 1.5s ease both;
    }

    .stat-card {
      transition: transform 0.25s ease, background 0.25s ease, border-color 0.25s ease;
    }
    .stat-card:hover {
      transform: translateY(-3px);
      background: rgba(255,255,255,0.06) !important;
      border-color: rgba(201,168,76,0.3) !important;
    }

    .ring-outer { animation: spin-slow 20s linear infinite; }
    .ring-inner { animation: counterSpin 15s linear infinite; }

    .close-btn:hover { background: rgba(239,68,68,0.2) !important; }

    .yn-error-shake { animation: shakeX 0.5s ease; }

    .yn-spin-loader {
      display: inline-block; width: 15px; height: 15px;
      border: 2px solid rgba(7,28,51,0.25); border-top-color: #071C33;
      border-radius: 50%; animation: spinLoader 0.7s linear infinite;
    }

    .yn-form-card:hover { border-color: rgba(255,255,255,0.13); }

    ::-webkit-scrollbar { width: 4px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: rgba(201,168,76,0.3); border-radius: 2px; }

    /* ───────────────── RESPONSIVE ───────────────── */
    @media (max-width: 980px) {
      .yn-shell { flex-direction: column !important; padding: 36px 24px !important; gap: 44px !important; }
      .yn-left { width: 100% !important; max-width: 560px; padding-right: 0 !important; text-align: center; }
      .yn-left-logo-row { justify-content: center !important; }
      .yn-left-live { justify-content: center !important; }
      .yn-left-desc { margin-left: auto !important; margin-right: auto !important; }
      .yn-accent-line { margin-left: auto !important; margin-right: auto !important; }
      .yn-form-wrap { width: 100% !important; align-items: center !important; }
      .yn-form-card { width: 100% !important; max-width: 440px !important; }
      .yn-ring-wrap { display: none !important; }
      .yn-corner-label { text-align: center !important; margin-right: 0 !important; }
      .yn-skyline { opacity: 0.5; }
    }
    @media (max-width: 560px) {
      .yn-headline { font-size: 36px !important; }
      .yn-stats-row { flex-wrap: wrap !important; }
      .yn-stat-card { flex: 1 1 45% !important; min-width: 110px; }
      .yn-form-card { padding: 32px 22px !important; border-radius: 22px !important; }
      .yn-skyline { display: none !important; }
    }
    @media (max-width: 380px) {
      .yn-type-btn span { font-size: 12.5px; }
    }
  `;
  document.head.appendChild(style);
};

export default function Login() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [type, setType] = useState('user');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showBlockedModal, setShowBlockedModal] = useState(false);
  const [blockedMessage, setBlockedMessage] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => { injectStyles(); }, []);

  // Nếu vừa bị đăng xuất bắt buộc (token hết hạn, hoặc admin khóa tài khoản
  // ngay trong lúc đang có phiên cũ — xem interceptor trong api/axios.js),
  // hiện lại đúng lý do cho người dùng thay vì im lặng đưa họ về trang đăng
  // nhập không rõ nguyên nhân.
  useEffect(() => {
    try {
      const msg = sessionStorage.getItem('sessionEndedMessage');
      if (msg) {
        setBlockedMessage(msg);
        setShowBlockedModal(true);
        sessionStorage.removeItem('sessionEndedMessage');
      }
    } catch {
      // bỏ qua nếu trình duyệt chặn sessionStorage
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      setError('');
      if (type === 'admin') {
        const res = await axios.post('http://localhost:5000/api/admin/login', { email, password });
        localStorage.setItem('admin', JSON.stringify(res.data.admin));
        localStorage.setItem('token', res.data.token);
        navigate('/admin/dashboard');
        return;
      }
      const res = await axios.post('http://localhost:5000/api/auth/login', { email, password });
      login(res);
      navigate('/dashboard');
    } catch (err) {
      const msg = err.response?.data?.msg || 'Đăng nhập thất bại';
      if (err.response?.status === 403) {
        setBlockedMessage(msg);
        setShowBlockedModal(true);
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const typeOptions = [
    { value: 'user', label: 'Khách hàng', icon: <Users size={15} /> },
    { value: 'admin', label: 'Quản trị viên', icon: <UserCog size={15} /> },
  ];

  return (
    <div className="yn-page yn-shell" style={styles.page}>

      {/* ── Background orbs — 4 sắc độ (xanh dương, vàng gold, tím, ngọc lục bảo)
           để nền có chiều sâu và sinh động hơn thay vì chỉ 1-2 tông đơn điệu ── */}
      <div className="orb1" style={styles.orb1} />
      <div className="orb2" style={styles.orb2} />
      <div className="orb3" style={styles.orb3} />
      <div className="orb4" style={styles.orb4} />

      {/* ── Grid overlay ── */}
      <div className="grid-bg" style={styles.grid} />

      {/* ══════════ LEFT PANEL ══════════ */}
      <div className="yn-left-inner yn-left" style={styles.left}>

        {/* Skyline silhouette — motif thành phố, gợi nhắc trung tâm tài chính */}
        <svg className="yn-skyline" style={styles.skyline} viewBox="0 0 460 160" preserveAspectRatio="none" fill="none">
          <defs>
            <linearGradient id="skylineGold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#E8C97A" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#C9A84C" stopOpacity="0.02" />
            </linearGradient>
            <linearGradient id="skylineBlue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.09" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0.02" />
            </linearGradient>
          </defs>
          <rect x="0"   y="78"  width="26" height="82" fill="url(#skylineBlue)" />
          <rect x="30"  y="52"  width="20" height="108" fill="url(#skylineGold)" />
          <rect x="54"  y="92"  width="30" height="68" fill="url(#skylineBlue)" />
          <rect x="88"  y="34"  width="16" height="126" fill="url(#skylineGold)" />
          <rect x="108" y="68"  width="24" height="92" fill="url(#skylineBlue)" />
          <rect x="136" y="18"  width="18" height="142" fill="url(#skylineGold)" />
          <rect x="158" y="86"  width="28" height="74" fill="url(#skylineBlue)" />
          <rect x="352" y="70"  width="24" height="90" fill="url(#skylineBlue)" />
          <rect x="380" y="30"  width="18" height="130" fill="url(#skylineGold)" />
          <rect x="402" y="60"  width="22" height="100" fill="url(#skylineBlue)" />
          <rect x="428" y="88"  width="20" height="72" fill="url(#skylineGold)" />
          <line x1="0" y1="160" x2="460" y2="160" stroke="rgba(201,168,76,0.25)" strokeWidth="1" />
        </svg>

        <div style={styles.leftContent}>
          {/* Logo */}
          <div className="yn-left-logo-row" style={styles.logoRow}>
            <div className="logo-ring" style={styles.logoRing}>
              <div style={styles.logoBox}>
                <Landmark size={28} color="#071C33" strokeWidth={2.5} />
              </div>
            </div>
            <div>
              <div style={styles.logoName}>YN Banking</div>
              <div style={styles.logoSub}>DIGITAL BANKING PLATFORM</div>
            </div>
          </div>

          {/* Live status badge */}
          <div className="yn-left-live" style={styles.liveBadge}>
            <span className="live-dot-login" style={styles.liveDot} />
            Hệ thống đang hoạt động ổn định
          </div>

          {/* Headline */}
          <div style={{ marginTop: 24 }}>
            <p style={styles.eyebrow}>Since 2024 · Ho Chi Minh City</p>
            <h1 className="yn-headline" style={styles.headline}>
              <span className="shimmer-text">Ngân hàng số</span>
              <br />
              <span style={{ color: '#fff', fontWeight: 300 }}>hiện đại &</span>
              <br />
              <em style={{ color: '#8FB8FF', fontStyle: 'italic', fontWeight: 300 }}>bảo mật tuyệt đối</em>
            </h1>
            <span className="accent-line yn-accent-line" style={{ marginTop: 20 }} />
          </div>

          {/* Description */}
          <p className="yn-left-desc" style={styles.desc}>
            Trải nghiệm hệ thống Internet Banking với giao diện cao cấp,
            chuyển tiền tức thì và quản lý tài khoản thông minh — mọi lúc,
            mọi nơi.
          </p>

          {/* Stats row */}
          <div className="yn-stats-row" style={styles.statsRow}>
            {[
              { icon: <Shield size={16} />, value: '256-bit', label: 'Mã hoá SSL', accent: '#60A5FA', glow: 'rgba(96,165,250,0.16)' },
              { icon: <Zap size={16} />, value: '<1s', label: 'Chuyển tiền', accent: '#E8C97A', glow: 'rgba(232,201,122,0.18)' },
              { icon: <Globe size={16} />, value: '24/7', label: 'Hỗ trợ', accent: '#6FCF97', glow: 'rgba(111,207,151,0.16)' },
            ].map((s, i) => (
              <div
                key={i}
                className="stat-card yn-stat-card"
                style={{
                  ...styles.statCard,
                  background: s.glow,
                  borderColor: `${s.accent}33`,
                }}
              >
                <div style={{ ...styles.statIcon, color: s.accent }}>{s.icon}</div>
                <div style={{ fontFamily: "'Cormorant Garamond', serif", fontSize: 22, fontWeight: 700, color: s.accent, lineHeight: 1 }}>{s.value}</div>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', marginTop: 3, fontFamily: "'DM Sans', sans-serif", letterSpacing: '0.05em', textTransform: 'uppercase' }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* ══════════ RIGHT FORM ══════════ */}
      <div className="yn-form-box yn-form-wrap" style={styles.formWrap}>

        {/* Form card */}
        <div className="yn-form-card" style={styles.formCard}>

          {/* Header */}
          <div style={styles.formHeader}>
            <div style={styles.formHeaderLine} />
            <span style={styles.formHeaderText}>Đăng nhập</span>
          </div>
          <p style={styles.formSub}>Chào mừng trở lại. Vui lòng nhập thông tin của bạn.</p>

          {/* Error */}
          {error && !showBlockedModal && (
            <div className="yn-error-shake" style={styles.errorBox}>
              <span style={{ fontSize: 16 }}>⚠</span> {error}
            </div>
          )}

          {/* Type selector — segmented control với thanh trượt */}
          <div style={styles.typeTray}>
            <div
              style={{
                ...styles.typePill,
                transform: type === 'user' ? 'translateX(0%)' : 'translateX(100%)',
                background: type === 'user' ? 'rgba(37,99,235,0.16)' : 'rgba(201,168,76,0.12)',
                borderColor: type === 'user' ? 'rgba(96,165,250,0.4)' : 'rgba(201,168,76,0.4)',
                boxShadow: type === 'user' ? '0 0 20px rgba(37,99,235,0.15)' : '0 0 20px rgba(201,168,76,0.12)',
              }}
            />
            {typeOptions.map((t) => {
              const active = type === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  className="yn-type-btn"
                  onClick={() => setType(t.value)}
                  style={{
                    ...styles.typeBtn,
                    color: active ? (t.value === 'user' ? '#93c5fd' : '#E8C97A') : 'rgba(255,255,255,0.45)',
                    fontWeight: active ? 600 : 500,
                  }}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Divider */}
          <div style={styles.divider}>
            <div style={styles.dividerLine} />
            <span style={styles.dividerText}>thông tin đăng nhập</span>
            <div style={styles.dividerLine} />
          </div>

          {/* Email */}
          <div className="yn-input-wrap" style={styles.fieldWrap}>
            <label style={styles.label}>Địa chỉ Email</label>
            <div style={styles.inputBox}>
              <Mail size={16} style={styles.icoLeft} />
              <input
                style={styles.input}
                placeholder="example@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          {/* Password */}
          <div className="yn-input-wrap" style={styles.fieldWrap}>
            <div style={styles.labelRow}>
              <label style={styles.label}>Mật khẩu</label>
              <Link to="/forgot-password" className="yn-forgot-link" style={styles.forgotLink}>
                Quên mật khẩu?
              </Link>
            </div>
            <div style={styles.inputBox}>
              <LockKeyhole size={16} style={styles.icoLeft} />
              <input
                style={{ ...styles.input, paddingRight: 44 }}
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button type="button" onClick={() => setShowPassword(!showPassword)} style={styles.eyeBtn}>
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          {/* Submit */}
          <button
            className="yn-btn"
            onClick={handleSubmit}
            disabled={loading}
            style={{
              ...styles.submitBtn,
              opacity: loading ? 0.75 : 1,
              cursor: loading ? 'wait' : 'pointer',
            }}
          >
            {loading ? (
              <>
                <span className="yn-spin-loader" />
                <span style={{ opacity: 0.85 }}>Đang xử lý...</span>
              </>
            ) : (
              <>
                <span>Đăng nhập</span>
                <ArrowRight size={18} />
              </>
            )}
          </button>

          {/* Trust line */}
          <div style={styles.trustRow}>
            <Shield size={12} color="#93C5FD" />
            <span>Mã hoá TLS 1.3 · Dữ liệu được bảo mật tuyệt đối</span>
          </div>

          {/* Footer link */}
          <p style={styles.footerText}>
            Chưa có tài khoản?{' '}
            <Link to="/register" className="yn-link">Đăng ký ngay</Link>
          </p>

        </div>

        {/* Decorative corner label */}
        <div className="yn-corner-label" style={styles.cornerLabel}>YN · {new Date().getFullYear()}</div>

      </div>

      {/* ══════════ BLOCKED MODAL ══════════ */}
      {showBlockedModal && (
        <div style={styles.overlay}>
          <div style={styles.modal}>
            <div style={styles.modalIcon}>
              {/tạm kh(o|ó)a/i.test(blockedMessage) ? '⏳' : /kh(o|ó)a/i.test(blockedMessage) ? '🚫' : 'ℹ️'}
            </div>
            <h3 style={styles.modalTitle}>
              {/tạm kh(o|ó)a/i.test(blockedMessage)
                ? 'Tài khoản tạm khoá'
                : /kh(o|ó)a/i.test(blockedMessage)
                  ? 'Tài khoản bị khoá'
                  : 'Phiên đăng nhập đã kết thúc'}
            </h3>
            <div style={styles.modalDivider} />
            <p style={styles.modalBody}>
              {blockedMessage || 'Tài khoản của bạn đã bị khoá bởi quản trị viên. Vui lòng liên hệ bộ phận hỗ trợ để biết thêm chi tiết.'}
            </p>
            <button className="close-btn" onClick={() => setShowBlockedModal(false)} style={styles.modalBtn}>
              Đã hiểu
            </button>
          </div>
        </div>
      )}

    </div>
  );
}

/* ─────────────────────────────── STYLES ─────────────────────────────── */

const styles = {
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'radial-gradient(ellipse 90% 80% at 15% -10%, #1E3A8A22, transparent 55%), radial-gradient(ellipse 80% 70% at 90% 10%, #7C3AED1F, transparent 55%), radial-gradient(ellipse 80% 80% at 50% -20%, #123163, #071A33 55%, #030D1B)',
    fontFamily: "'DM Sans', sans-serif",
    padding: '40px 24px',
    position: 'relative',
    overflow: 'hidden',
    gap: 0,
  },

  /* Orbs — 4 tông màu (xanh dương, vàng gold, tím, ngọc lục bảo) đan xen để
     nền có chiều sâu, sinh động hơn bản gốc chỉ có 2 tông mờ nhạt */
  orb1: {
    position: 'absolute', borderRadius: '50%', pointerEvents: 'none',
    width: 640, height: 640,
    background: 'radial-gradient(circle, rgba(37,99,235,0.30) 0%, transparent 70%)',
    top: -220, right: -120,
  },
  orb2: {
    position: 'absolute', borderRadius: '50%', pointerEvents: 'none',
    width: 540, height: 540,
    background: 'radial-gradient(circle, rgba(232,201,122,0.22) 0%, transparent 70%)',
    bottom: -220, left: -120,
  },
  orb3: {
    position: 'absolute', borderRadius: '50%', pointerEvents: 'none',
    width: 340, height: 340,
    background: 'radial-gradient(circle, rgba(139,92,246,0.20) 0%, transparent 70%)',
    top: '38%', left: '32%',
  },
  orb4: {
    position: 'absolute', borderRadius: '50%', pointerEvents: 'none',
    width: 260, height: 260,
    background: 'radial-gradient(circle, rgba(111,207,151,0.16) 0%, transparent 70%)',
    top: '8%', left: '58%',
  },

  /* Grid */
  grid: {
    position: 'absolute', inset: 0, pointerEvents: 'none',
    backgroundImage: `
      linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)
    `,
    backgroundSize: '60px 60px',
  },

  /* ── Left ── */
  left: {
    flex: '0 0 auto',
    width: 460,
    paddingRight: 64,
    zIndex: 2,
    position: 'relative',
  },
  leftContent: {
    position: 'relative',
    zIndex: 1,
  },
  skyline: {
    position: 'absolute',
    left: 0, right: 0, bottom: -12,
    width: '100%', height: 160,
    zIndex: 0,
    pointerEvents: 'none',
  },

  logoRow: { display: 'flex', alignItems: 'center', gap: 18 },
  logoRing: {
    borderRadius: '50%', padding: 4,
    background: 'transparent',
    display: 'flex',
  },
  logoBox: {
    width: 64, height: 64, borderRadius: 20,
    background: 'linear-gradient(135deg,#C9A84C,#F0D98A)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    boxShadow: '0 12px 36px rgba(201,168,76,0.3)',
  },
  logoName: {
    fontFamily: "'Cormorant Garamond', serif",
    color: '#fff', fontSize: 32, fontWeight: 700, letterSpacing: '-0.01em', lineHeight: 1,
  },
  logoSub: {
    color: 'rgba(255,255,255,0.3)', fontSize: 9.5, letterSpacing: '0.22em',
    marginTop: 4, fontFamily: "'DM Sans', sans-serif",
  },

  liveBadge: {
    display: 'inline-flex', alignItems: 'center', gap: 8,
    marginTop: 18,
    fontSize: 11.5, fontWeight: 600, color: '#8FE0B4',
    letterSpacing: '0.03em',
    fontFamily: "'DM Sans', sans-serif",
  },
  liveDot: {
    width: 7, height: 7, borderRadius: '50%',
    background: '#6FCF97', display: 'inline-block', flexShrink: 0,
  },

  eyebrow: {
    color: '#C9A84C', fontSize: 11, letterSpacing: '0.18em',
    textTransform: 'uppercase', marginBottom: 16, fontWeight: 500,
  },
  headline: {
    fontFamily: "'Cormorant Garamond', serif",
    fontSize: 58, lineHeight: 1.08, margin: 0, fontWeight: 700,
  },

  desc: {
    color: 'rgba(255,255,255,0.52)', fontSize: 15,
    lineHeight: 1.85, maxWidth: 400, marginTop: 28,
  },

  statsRow: {
    display: 'flex', gap: 14, marginTop: 40,
  },
  statCard: {
    flex: 1,
    padding: '18px 14px',
    borderRadius: 16,
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.07)',
    backdropFilter: 'blur(10px)',
    textAlign: 'center',
  },
  statIcon: {
    color: '#C9A84C', display: 'flex', justifyContent: 'center',
    marginBottom: 8, opacity: 0.85,
  },

  ringWrap: {
    position: 'absolute', bottom: -40, right: -20,
    width: 160, height: 160,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    opacity: 0.7, pointerEvents: 'none',
  },

  /* ── Right / Form ── */
  formWrap: {
    zIndex: 2, position: 'relative',
    display: 'flex', flexDirection: 'column', alignItems: 'flex-end',
  },

  formCard: {
    width: 420,
    padding: '44px 40px',
    borderRadius: 28,
    background: 'linear-gradient(165deg, rgba(255,255,255,0.06), rgba(96,165,250,0.02))',
    border: '1px solid rgba(232,201,122,0.16)',
    backdropFilter: 'blur(30px)',
    boxShadow: '0 30px 80px rgba(0,0,0,0.4), 0 0 0 1px rgba(96,165,250,0.05), inset 0 1px 0 rgba(255,255,255,0.08)',
    transition: 'border-color 0.3s ease',
  },

  formHeader: { display: 'flex', alignItems: 'center', gap: 14, marginBottom: 6 },
  formHeaderLine: { width: 4, height: 28, background: 'linear-gradient(#C9A84C,#F0D98A)', borderRadius: 2 },
  formHeaderText: {
    fontFamily: "'Cormorant Garamond', serif",
    color: '#fff', fontSize: 30, fontWeight: 700, letterSpacing: '-0.01em',
  },
  formSub: { color: 'rgba(255,255,255,0.4)', fontSize: 13.5, marginBottom: 28, lineHeight: 1.5 },

  /* Type selector — tray + sliding pill */
  typeTray: {
    position: 'relative',
    display: 'flex',
    gap: 0,
    marginBottom: 24,
    padding: 4,
    borderRadius: 16,
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid rgba(255,255,255,0.06)',
  },
  typePill: {
    position: 'absolute',
    top: 4, bottom: 4, left: 4,
    width: 'calc(50% - 4px)',
    borderRadius: 12,
    border: '1px solid transparent',
    transition: 'transform 0.35s cubic-bezier(.65,0,.35,1), background 0.3s ease, box-shadow 0.3s ease, border-color 0.3s ease',
    zIndex: 0,
  },
  typeBtn: {
    flex: 1,
    position: 'relative',
    zIndex: 1,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    gap: 8, padding: '11px 14px',
    borderRadius: 12,
    cursor: 'pointer',
    background: 'transparent',
    border: 'none',
    fontSize: 13.5,
    fontFamily: "'DM Sans', sans-serif",
    transition: 'color 0.2s ease',
  },

  /* Divider */
  divider: { display: 'flex', alignItems: 'center', gap: 12, marginBottom: 22 },
  dividerLine: { flex: 1, height: 1, background: 'rgba(255,255,255,0.07)' },
  dividerText: {
    fontSize: 10.5, color: 'rgba(255,255,255,0.25)',
    letterSpacing: '0.12em', textTransform: 'uppercase', whiteSpace: 'nowrap',
  },

  /* Fields */
  fieldWrap: { marginBottom: 18 },
  label: {
    display: 'block', fontSize: 11.5, color: 'rgba(255,255,255,0.4)',
    letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 8, fontWeight: 600,
  },
  labelRow: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8,
  },
  forgotLink: {
    fontSize: 12, fontWeight: 500,
  },
  inputBox: { position: 'relative' },
  input: {
    width: '100%', padding: '13px 14px 13px 42px',
    borderRadius: 13, outline: 'none',
    border: '1px solid rgba(255,255,255,0.08)',
    background: 'rgba(255,255,255,0.03)',
    color: '#fff', fontSize: 14.5,
    fontFamily: "'DM Sans', sans-serif",
    transition: 'all 0.2s',
    letterSpacing: '0.01em',
  },
  icoLeft: {
    position: 'absolute', left: 13, top: '50%',
    transform: 'translateY(-50%)', color: 'rgba(255,255,255,0.3)',
    pointerEvents: 'none',
  },
  eyeBtn: {
    position: 'absolute', right: 12, top: '50%',
    transform: 'translateY(-50%)',
    background: 'none', border: 'none', cursor: 'pointer',
    color: 'rgba(255,255,255,0.3)', padding: 4, lineHeight: 0,
    transition: 'color 0.2s',
  },

  /* Submit */
  submitBtn: {
    width: '100%', marginTop: 8, padding: '14px 20px',
    borderRadius: 14, border: 'none',
    background: 'linear-gradient(135deg, #C9A84C 0%, #F0D98A 35%, #E8C97A 65%, #C9A84C 100%)',
    backgroundSize: '200% auto',
    color: '#071C33', fontWeight: 700, fontSize: 15,
    fontFamily: "'DM Sans', sans-serif", letterSpacing: '0.02em',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
    transition: 'all 0.25s ease',
    boxShadow: '0 10px 32px rgba(201,168,76,0.35)',
  },

  trustRow: {
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
    marginTop: 16,
    color: 'rgba(255,255,255,0.3)',
    fontSize: 11,
    letterSpacing: '0.01em',
    fontFamily: "'DM Sans', sans-serif",
  },

  footerText: {
    marginTop: 18, textAlign: 'center',
    color: 'rgba(255,255,255,0.35)', fontSize: 13.5,
  },

  /* Error */
  errorBox: {
    background: 'rgba(239,68,68,0.08)',
    border: '1px solid rgba(239,68,68,0.25)',
    borderLeft: '3px solid #ef4444',
    padding: '11px 14px',
    borderRadius: 12,
    color: '#fca5a5', fontSize: 13.5,
    marginBottom: 18, display: 'flex', alignItems: 'center', gap: 10,
  },

  cornerLabel: {
    marginTop: 16, marginRight: 4,
    color: 'rgba(255,255,255,0.15)', fontSize: 10.5,
    letterSpacing: '0.15em', textTransform: 'uppercase',
    fontFamily: "'DM Sans', sans-serif",
  },

  /* Modal */
  overlay: {
    position: 'fixed', inset: 0,
    background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(10px)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    zIndex: 9999,
  },
  modal: {
    width: 380, background: '#071524',
    borderRadius: 24, padding: '38px 34px',
    textAlign: 'center',
    border: '1px solid rgba(255,255,255,0.07)',
    boxShadow: '0 40px 80px rgba(0,0,0,0.5)',
  },
  modalIcon: { fontSize: 52 },
  modalTitle: {
    fontFamily: "'Cormorant Garamond', serif",
    color: '#fff', fontSize: 26, fontWeight: 700, margin: '14px 0 0',
  },
  modalDivider: {
    height: 1, background: 'rgba(255,255,255,0.07)',
    margin: '18px 0',
  },
  modalBody: {
    color: 'rgba(255,255,255,0.45)', fontSize: 14, lineHeight: 1.7,
  },
  modalBtn: {
    marginTop: 22, padding: '11px 28px',
    borderRadius: 12, border: '1px solid rgba(239,68,68,0.3)',
    background: 'rgba(239,68,68,0.1)',
    color: '#fca5a5', fontWeight: 600, fontSize: 14,
    cursor: 'pointer', transition: 'all 0.2s',
    fontFamily: "'DM Sans', sans-serif",
  },
};