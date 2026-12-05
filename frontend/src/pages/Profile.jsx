import { useEffect, useRef, useState } from 'react';
import axios from '../api/axios';
import { useNavigate } from 'react-router-dom';

import {
  User,
  Mail,
  Phone,
  ShieldCheck,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  Check,
  AlertCircle,
  Camera,
  BadgeCheck,
  KeyRound,
  LogOut,
} from 'lucide-react';

/* ---------------------------------------------------------------- */
/*  Design tokens — shared visual language with the Dashboard page   */
/* ---------------------------------------------------------------- */
const COLOR = {
  paper: '#EEF1F6',
  surface: '#FFFFFF',
  surfaceStrong: '#F6F7FA',
  ink: '#16233D',
  inkSoft: '#5B6678',
  inkFaint: '#8A93A3',
  line: '#E2E6EC',
  brass: '#95753C',
  brassDeep: '#7A5F2F',
  brassBg: '#FAF6EC',
  forest: '#2F6F52',
  forestBg: '#EAF3EE',
  rust: '#A8462E',
  rustBg: '#FBECE8',
};

const FONT_SERIF = "'Source Serif 4', Georgia, serif";
const FONT_SANS =
  "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

/* Inject the two Google Fonts once, without touching index.html */
function useFonts() {
  useEffect(() => {
    const id = 'yn-banking-fonts';
    if (document.getElementById(id)) return;
    const link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,400;8..60,600;8..60,700&family=Inter:wght@400;500;600;700&display=swap';
    document.head.appendChild(link);
  }, []);
}

/* ---------------------------------------------------------------- */
/*  Small shared pieces                                               */
/* ---------------------------------------------------------------- */
function FieldLabel({ children }) {
  return (
    <label
      style={{
        display: 'block',
        color: COLOR.inkSoft,
        fontSize: '13px',
        fontWeight: 500,
        marginBottom: '8px',
      }}
    >
      {children}
    </label>
  );
}

function TextInput({ icon: Icon, style, ...props }) {
  const [focused, setFocused] = useState(false);
  return (
    <div style={{ position: 'relative' }}>
      {Icon && (
        <Icon
          size={17}
          color={focused ? COLOR.ink : COLOR.inkFaint}
          style={{
            position: 'absolute',
            top: '13px',
            left: '14px',
            pointerEvents: 'none',
          }}
        />
      )}
      <input
        {...props}
        onFocus={(e) => {
          setFocused(true);
          props.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          props.onBlur?.(e);
        }}
        style={{
          width: '100%',
          boxSizing: 'border-box',
          height: '44px',
          padding: Icon ? '0 14px 0 42px' : '0 14px',
          background: props.disabled ? '#F6F7F9' : COLOR.surface,
          border: `1px solid ${focused ? COLOR.ink : COLOR.line}`,
          borderRadius: '10px',
          color: COLOR.ink,
          fontSize: '14.5px',
          fontFamily: FONT_SANS,
          outline: 'none',
          transition: 'border-color 120ms ease',
          ...style,
        }}
      />
    </div>
  );
}

function Notice({ tone = 'success', children }) {
  const map = {
    success: { bg: COLOR.forestBg, fg: COLOR.forest, Icon: Check },
    error: { bg: COLOR.rustBg, fg: COLOR.rust, Icon: AlertCircle },
  };
  const { bg, fg, Icon } = map[tone];
  return (
    <div
      style={{
        marginTop: '16px',
        padding: '11px 14px',
        borderRadius: '10px',
        background: bg,
        color: fg,
        fontSize: '13.5px',
        fontWeight: 500,
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
      }}
    >
      <Icon size={16} style={{ flexShrink: 0 }} />
      {children}
    </div>
  );
}

/* Ledger-style label/value row used in the identity summary */
function LedgerRow({ label, value, mono, last }) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '13px 0',
        borderBottom: last ? 'none' : `1px solid ${COLOR.line}`,
        gap: '20px',
      }}
    >
      <span
        style={{
          color: COLOR.inkSoft,
          fontSize: '13px',
          fontFamily: FONT_SANS,
          whiteSpace: 'nowrap',
        }}
      >
        {label}
      </span>
      <span
        style={{
          color: COLOR.ink,
          fontSize: '14.5px',
          fontWeight: 600,
          fontFamily: mono ? 'ui-monospace, SFMono-Regular, Menlo, monospace' : FONT_SANS,
          letterSpacing: mono ? '0.03em' : 'normal',
          textAlign: 'right',
        }}
      >
        {value}
      </span>
    </div>
  );
}

/* Small pill used to show verification state for email / phone */
function VerifyBadge({ label, verified }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        padding: '4px 10px',
        borderRadius: '999px',
        fontSize: '12px',
        fontWeight: 600,
        background: verified ? COLOR.forestBg : COLOR.surfaceStrong,
        color: verified ? COLOR.forest : COLOR.inkFaint,
        border: `1px solid ${verified ? '#2F6F5233' : COLOR.line}`,
      }}
    >
      <BadgeCheck size={13} />
      {label}
    </span>
  );
}

/* Toggle switch for the 2FA setting */
function ToggleSwitch({ checked, onChange }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      aria-pressed={checked}
      style={{
        width: '44px',
        height: '26px',
        borderRadius: '999px',
        border: 'none',
        padding: 0,
        cursor: 'pointer',
        background: checked ? COLOR.ink : COLOR.line,
        position: 'relative',
        transition: 'background 150ms ease',
        flexShrink: 0,
      }}
    >
      <span
        style={{
          position: 'absolute',
          top: '3px',
          left: checked ? '21px' : '3px',
          width: '20px',
          height: '20px',
          borderRadius: '50%',
          background: '#fff',
          boxShadow: '0 1px 3px rgba(22,35,61,0.35)',
          transition: 'left 150ms ease',
        }}
      />
    </button>
  );
}

function initialsOf(name) {
  if (!name) return '';
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] || '';
  const last = parts.length > 1 ? parts[parts.length - 1][0] : '';
  return (first + last).toUpperCase();
}

function maskAccount(num) {
  const s = String(num || '');
  if (s.length <= 4) return s;
  return '•••• ' + s.slice(-4);
}

function formatJoinDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/* Giới hạn phía client — khớp với giới hạn 3MB của multer bên backend, để
   báo lỗi ngay lập tức thay vì phải đợi gọi API rồi mới biết ảnh quá nặng. */
const MAX_AVATAR_BYTES = 3 * 1024 * 1024;

/* ---------------------------------------------------------------- */
/*  Page                                                              */
/* ---------------------------------------------------------------- */
export default function Profile() {
  useFonts();
  const navigate = useNavigate();
  const avatarInputRef = useRef(null);

  const [profile, setProfile] = useState({
    fullName: '',
    email: '',
    phone: '',
    accountNumber: '',
    balance: 0,
    avatarUrl: '',
    createdAt: '',
    emailVerified: undefined,
    phoneVerified: undefined,
  });
  const [loading, setLoading] = useState(true);

  const [pwForm, setPwForm] = useState({ oldPassword: '', newPassword: '' });

  const [msg, setMsg] = useState(null); // { tone, text }
  const [pwMsg, setPwMsg] = useState(null);
  const [avatarMsg, setAvatarMsg] = useState(null);

  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showAccount, setShowAccount] = useState(false);

  const [avatarPreview, setAvatarPreview] = useState(null);
  const [avatarUploading, setAvatarUploading] = useState(false);

  const [twoFA, setTwoFA] = useState(false);

  useEffect(() => {
    axios
      .get('/user/profile')
      .then((r) => {
        setProfile((p) => ({ ...p, ...r.data }));
        setTwoFA(Boolean(r.data?.twoFactorEnabled));
      })
      .finally(() => setLoading(false));
  }, []);

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      await axios.put('/user/profile', {
        fullName: profile.fullName,
        phone: profile.phone,
      });
      setMsg({ tone: 'success', text: 'Cập nhật thông tin thành công.' });
    } catch {
      setMsg({ tone: 'error', text: 'Cập nhật thất bại. Vui lòng thử lại.' });
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await axios.put('/user/change-password', pwForm);
      setPwMsg({ tone: 'success', text: 'Đổi mật khẩu thành công.' });
      setPwForm({ oldPassword: '', newPassword: '' });
    } catch (err) {
      setPwMsg({
        tone: 'error',
        text: err.response?.data?.msg || 'Đổi mật khẩu thất bại.',
      });
    }
  };

  const handleAvatarPick = () => avatarInputRef.current?.click();

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // cho phép chọn lại đúng file cũ ở lần sau nếu cần
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setAvatarMsg({ tone: 'error', text: 'Chỉ chấp nhận file ảnh (jpg, png, webp...).' });
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarMsg({ tone: 'error', text: 'Ảnh quá lớn — vui lòng chọn ảnh tối đa 3MB.' });
      return;
    }

    // Show an immediate local preview while the upload is in flight.
    const localUrl = URL.createObjectURL(file);
    setAvatarPreview(localUrl);
    setAvatarUploading(true);
    setAvatarMsg(null);

    try {
      const formData = new FormData();
      formData.append('avatar', file);
      // QUAN TRỌNG: không tự set header 'Content-Type': 'multipart/form-data'
      // ở đây — axios/trình duyệt cần tự sinh ra boundary cho multipart, nếu
      // set tay như vậy thì thiếu boundary, backend (multer) sẽ không đọc
      // được file và trả lỗi 400. Cứ để axios tự nhận diện FormData và tự
      // set header đúng.
      const res = await axios.put('/user/avatar', formData);
      setProfile((p) => ({ ...p, avatarUrl: res.data?.avatarUrl || localUrl }));
      setAvatarMsg({ tone: 'success', text: 'Đã cập nhật ảnh đại diện.' });
    } catch (err) {
      setAvatarMsg({
        tone: 'error',
        text:
          err.response?.data?.msg ||
          'Không tải được ảnh lên máy chủ — ảnh xem trước chỉ hiển thị tạm thời.',
      });
    } finally {
      setAvatarUploading(false);
    }
  };

  const handleToggle2FA = async (next) => {
    const prev = twoFA;
    setTwoFA(next);
    try {
      // NOTE: adjust this endpoint to match your backend route for 2FA.
      await axios.put('/user/2fa', { enabled: next });
    } catch {
      setTwoFA(prev);
      setMsg({ tone: 'error', text: 'Không thể cập nhật xác thực hai bước.' });
    }
  };

  const handleLogout = () => {
    // NOTE: adjust the storage key to match how your app stores the token.
    localStorage.removeItem('token');
    navigate('/login');
  };

  const avatarSrc = avatarPreview || profile.avatarUrl;

  return (
    <div
      style={{
        minHeight: '100vh',
        background: COLOR.paper,
        fontFamily: FONT_SANS,
        color: COLOR.ink,
      }}
    >
      <div
        style={{
          maxWidth: '900px',
          margin: '0 auto',
          padding: '40px 24px 80px',
        }}
      >
        {/* -------- Top bar -------- */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '36px',
          }}
        >
          <button
            onClick={() => navigate('/dashboard')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
              border: 'none',
              background: 'transparent',
              padding: '8px 4px',
              cursor: 'pointer',
              color: COLOR.inkSoft,
              fontSize: '14px',
              fontWeight: 500,
              fontFamily: FONT_SANS,
            }}
            onMouseEnter={(e) => (e.currentTarget.style.color = COLOR.ink)}
            onMouseLeave={(e) => (e.currentTarget.style.color = COLOR.inkSoft)}
          >
            <ArrowLeft size={16} />
            Trang chủ
          </button>

          <span
            style={{
              fontSize: '12px',
              fontWeight: 600,
              letterSpacing: '0.03em',
              color: COLOR.inkFaint,
            }}
          >
            YN Banking
          </span>
        </div>

        <h1
          style={{
            margin: '0 0 6px',
            fontFamily: FONT_SERIF,
            fontWeight: 600,
            fontSize: '30px',
            color: COLOR.ink,
          }}
        >
          Hồ sơ tài khoản
        </h1>
        <p
          style={{
            margin: '0 0 32px',
            color: COLOR.inkSoft,
            fontSize: '14.5px',
          }}
        >
          Xem thông tin định danh, số dư và quản lý bảo mật đăng nhập.
        </p>

        {/* -------- Identity summary -------- */}
        <div
          style={{
            background: COLOR.surface,
            border: `1px solid ${COLOR.line}`,
            borderRadius: '16px',
            padding: '28px 30px',
            marginBottom: '24px',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '18px',
              marginBottom: '22px',
            }}
          >
            {/* Avatar with upload affordance */}
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <div
                style={{
                  width: '58px',
                  height: '58px',
                  borderRadius: '50%',
                  background: avatarSrc ? `center/cover no-repeat url(${avatarSrc})` : COLOR.ink,
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: FONT_SERIF,
                  fontSize: '20px',
                  fontWeight: 600,
                  opacity: avatarUploading ? 0.5 : 1,
                  transition: 'opacity 150ms ease',
                }}
              >
                {!avatarSrc && (initialsOf(profile.fullName) || <User size={22} />)}
              </div>

              <button
                type="button"
                onClick={handleAvatarPick}
                aria-label="Đổi ảnh đại diện"
                style={{
                  position: 'absolute',
                  bottom: '-3px',
                  right: '-3px',
                  width: '24px',
                  height: '24px',
                  borderRadius: '50%',
                  background: COLOR.brass,
                  border: `2px solid ${COLOR.surface}`,
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <Camera size={12} />
              </button>

              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                style={{ display: 'none' }}
              />
            </div>

            <div style={{ minWidth: 0 }}>
              <h2
                style={{
                  margin: '0 0 3px',
                  fontFamily: FONT_SERIF,
                  fontWeight: 600,
                  fontSize: '20px',
                  color: COLOR.ink,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {loading ? 'Đang tải…' : profile.fullName || 'Khách hàng'}
              </h2>
              <p
                style={{
                  margin: 0,
                  color: COLOR.inkSoft,
                  fontSize: '13.5px',
                }}
              >
                {profile.email}
              </p>
            </div>

            <div
              style={{
                marginLeft: 'auto',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                color: COLOR.brassDeep,
                fontSize: '12px',
                fontWeight: 600,
                border: `1px solid ${COLOR.brass}55`,
                background: COLOR.brassBg,
                padding: '6px 11px',
                borderRadius: '999px',
                flexShrink: 0,
              }}
            >
              <ShieldCheck size={14} />
              Thành viên ưu tiên
            </div>
          </div>

          {avatarMsg && (
            <div style={{ marginBottom: '18px' }}>
              <Notice tone={avatarMsg.tone}>{avatarMsg.text}</Notice>
            </div>
          )}

          <div>
            <LedgerRow
              label="Số tài khoản"
              mono
              value={
                <button
                  onClick={() => setShowAccount((v) => !v)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    color: COLOR.ink,
                    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                    fontSize: '14.5px',
                    fontWeight: 600,
                    letterSpacing: '0.03em',
                  }}
                >
                  {showAccount
                    ? profile.accountNumber
                    : maskAccount(profile.accountNumber)}
                  {showAccount ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              }
            />
            <LedgerRow
              label="Số điện thoại đăng ký"
              value={profile.phone || '—'}
            />
            <LedgerRow
              label="Ngày tham gia"
              value={formatJoinDate(profile.createdAt)}
            />
            <LedgerRow
              label="Trạng thái xác minh"
              value={
                <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                  <VerifyBadge label="Email" verified={Boolean(profile.emailVerified)} />
                  <VerifyBadge label="SĐT" verified={Boolean(profile.phoneVerified)} />
                </div>
              }
            />
            <LedgerRow
              label="Số dư khả dụng"
              last
              value={
                <span
                  style={{
                    fontFamily: FONT_SERIF,
                    fontWeight: 600,
                    fontSize: '19px',
                    color: COLOR.brassDeep,
                  }}
                >
                  {Number(profile.balance || 0).toLocaleString('vi-VN')} ₫
                </span>
              }
            />
          </div>
        </div>

        {/* -------- Forms -------- */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '20px',
          }}
          className="yn-profile-grid"
        >
          {/* Personal info */}
          <div
            style={{
              background: COLOR.surface,
              border: `1px solid ${COLOR.line}`,
              borderRadius: '16px',
              padding: '26px',
            }}
          >
            <h3
              style={{
                margin: '0 0 3px',
                fontSize: '16px',
                fontWeight: 700,
                color: COLOR.ink,
              }}
            >
              Thông tin cá nhân
            </h3>
            <p
              style={{
                margin: '0 0 20px',
                fontSize: '13px',
                color: COLOR.inkFaint,
              }}
            >
              Họ tên và số điện thoại hiển thị trên các giao dịch của bạn.
            </p>

            <form onSubmit={handleUpdate}>
              <div style={{ marginBottom: '16px' }}>
                <FieldLabel>Họ và tên</FieldLabel>
                <TextInput
                  icon={User}
                  value={profile.fullName}
                  onChange={(e) =>
                    setProfile({ ...profile, fullName: e.target.value })
                  }
                />
              </div>

              <div style={{ marginBottom: '16px' }}>
                <FieldLabel>Email</FieldLabel>
                <TextInput icon={Mail} value={profile.email} disabled />
                <p
                  style={{
                    margin: '6px 2px 0',
                    fontSize: '12px',
                    color: COLOR.inkFaint,
                  }}
                >
                  Email đăng nhập không thể thay đổi.
                </p>
              </div>

              <div style={{ marginBottom: '22px' }}>
                <FieldLabel>Số điện thoại</FieldLabel>
                <TextInput
                  icon={Phone}
                  value={profile.phone || ''}
                  onChange={(e) =>
                    setProfile({ ...profile, phone: e.target.value })
                  }
                />
              </div>

              <button
                type="submit"
                style={{
                  width: '100%',
                  height: '46px',
                  border: 'none',
                  borderRadius: '10px',
                  background: COLOR.ink,
                  color: '#fff',
                  fontWeight: 600,
                  fontSize: '14px',
                  fontFamily: FONT_SANS,
                  cursor: 'pointer',
                }}
              >
                Lưu thay đổi
              </button>

              {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
            </form>
          </div>

          {/* Security */}
          <div
            style={{
              background: COLOR.surface,
              border: `1px solid ${COLOR.line}`,
              borderRadius: '16px',
              padding: '26px',
            }}
          >
            <h3
              style={{
                margin: '0 0 3px',
                fontSize: '16px',
                fontWeight: 700,
                color: COLOR.ink,
              }}
            >
              Bảo mật đăng nhập
            </h3>
            <p
              style={{
                margin: '0 0 20px',
                fontSize: '13px',
                color: COLOR.inkFaint,
              }}
            >
              Nên đổi mật khẩu định kỳ và không dùng chung với dịch vụ khác.
            </p>

            <form onSubmit={handleChangePassword}>
              <div style={{ marginBottom: '16px' }}>
                <FieldLabel>Mật khẩu hiện tại</FieldLabel>
                <div style={{ position: 'relative' }}>
                  <TextInput
                    icon={Lock}
                    type={showOld ? 'text' : 'password'}
                    style={{ paddingRight: '42px' }}
                    value={pwForm.oldPassword}
                    onChange={(e) =>
                      setPwForm({ ...pwForm, oldPassword: e.target.value })
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setShowOld((v) => !v)}
                    style={{
                      position: 'absolute',
                      top: '11px',
                      right: '12px',
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      color: COLOR.inkFaint,
                    }}
                  >
                    {showOld ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              <div style={{ marginBottom: '22px' }}>
                <FieldLabel>Mật khẩu mới</FieldLabel>
                <div style={{ position: 'relative' }}>
                  <TextInput
                    icon={Lock}
                    type={showNew ? 'text' : 'password'}
                    style={{ paddingRight: '42px' }}
                    value={pwForm.newPassword}
                    onChange={(e) =>
                      setPwForm({ ...pwForm, newPassword: e.target.value })
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    style={{
                      position: 'absolute',
                      top: '11px',
                      right: '12px',
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      color: COLOR.inkFaint,
                    }}
                  >
                    {showNew ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                <p
                  style={{
                    margin: '6px 2px 0',
                    fontSize: '12px',
                    color: COLOR.inkFaint,
                  }}
                >
                  Tối thiểu 8 ký tự, nên kết hợp chữ, số và ký tự đặc biệt.
                </p>
              </div>

              <button
                type="submit"
                style={{
                  width: '100%',
                  height: '46px',
                  border: `1px solid ${COLOR.rust}`,
                  borderRadius: '10px',
                  background: '#fff',
                  color: COLOR.rust,
                  fontWeight: 600,
                  fontSize: '14px',
                  fontFamily: FONT_SANS,
                  cursor: 'pointer',
                }}
              >
                Đổi mật khẩu
              </button>

              {pwMsg && <Notice tone={pwMsg.tone}>{pwMsg.text}</Notice>}
            </form>
          </div>
        </div>

        {/* -------- Advanced security -------- */}
        <div
          style={{
            background: COLOR.surface,
            border: `1px solid ${COLOR.line}`,
            borderRadius: '16px',
            padding: '26px',
            marginTop: '20px',
          }}
        >
          <h3
            style={{
              margin: '0 0 3px',
              fontSize: '16px',
              fontWeight: 700,
              color: COLOR.ink,
            }}
          >
            Bảo mật nâng cao
          </h3>
          <p
            style={{
              margin: '0 0 6px',
              fontSize: '13px',
              color: COLOR.inkFaint,
            }}
          >
            Các lớp bảo vệ bổ sung cho tài khoản của bạn.
          </p>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              padding: '16px 0',
              borderBottom: `1px solid ${COLOR.line}`,
            }}
          >
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '11px',
                background: COLOR.surfaceStrong,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                color: COLOR.inkSoft,
              }}
            >
              <KeyRound size={17} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: COLOR.ink }}>
                Xác thực hai bước (2FA)
              </p>
              <p style={{ margin: '2px 0 0', fontSize: '12.5px', color: COLOR.inkFaint }}>
                Yêu cầu mã OTP mỗi khi đăng nhập trên thiết bị mới.
              </p>
            </div>
            <ToggleSwitch checked={twoFA} onChange={handleToggle2FA} />
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              padding: '16px 0 4px',
            }}
          >
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '11px',
                background: COLOR.rustBg,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                color: COLOR.rust,
              }}
            >
              <LogOut size={17} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <p style={{ margin: 0, fontSize: '14px', fontWeight: 600, color: COLOR.ink }}>
                Đăng xuất khỏi thiết bị này
              </p>
              <p style={{ margin: '2px 0 0', fontSize: '12.5px', color: COLOR.inkFaint }}>
                Kết thúc phiên đăng nhập hiện tại.
              </p>
            </div>
            <button
              onClick={handleLogout}
              style={{
                padding: '9px 16px',
                borderRadius: '9px',
                border: `1px solid ${COLOR.rust}`,
                background: '#fff',
                color: COLOR.rust,
                fontWeight: 600,
                fontSize: '13px',
                fontFamily: FONT_SANS,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              Đăng xuất
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @media (max-width: 720px) {
          .yn-profile-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  );
}