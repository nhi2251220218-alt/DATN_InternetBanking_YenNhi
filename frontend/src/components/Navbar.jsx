import { useEffect, useRef, useState } from 'react';
import {
  Link,
  useNavigate,
  useLocation
} from 'react-router-dom';

import { Bell, ArrowDownLeft, ArrowUpRight, Wallet, Inbox, Trash2, LogOut } from 'lucide-react';

import { useAuth } from '../context/AuthContext';
import { getSocket, disconnectSocket } from '../utils/socket';
import axios from '../api/axios';

// Icon + màu riêng cho từng loại thông báo — giúp quét mắt nhanh hơn là chỉ đọc chữ
const NOTIF_STYLE = {
  deposit: { icon: Wallet, bg: 'rgba(62,107,214,0.16)', fg: '#8FB0F5' },
  transfer_received: { icon: ArrowDownLeft, bg: 'rgba(47,111,82,0.18)', fg: '#6FCF97' },
  transfer_sent: { icon: ArrowUpRight, bg: 'rgba(149,117,60,0.2)', fg: '#E0BD7C' },
};

function getNotifStyle(type) {
  return NOTIF_STYLE[type] || NOTIF_STYLE.deposit;
}

// "Vừa xong" / "5 phút trước" / "2 giờ trước" / rơi về giờ:phút nếu đã lâu
function formatRelativeTime(at) {
  const date = new Date(at);
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  return date.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
}

export default function Navbar() {

  const {
    user,
    logout
  } = useAuth();

  const navigate = useNavigate();

  const { pathname } = useLocation();

  // ─── Thông báo real-time (giao dịch, nạp tiền...) qua Socket.io ───
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const panelRef = useRef(null);

  // Ảnh đại diện hiển thị trên thanh menu — lấy trực tiếp từ /user/profile để
  // luôn khớp với ảnh mới nhất người dùng đã đổi ở trang Hồ sơ tài khoản.
  const [navProfile, setNavProfile] = useState(null);

  useEffect(() => {
    if (!user) return;
    axios.get('/user/profile').then((r) => setNavProfile(r.data)).catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) return;

    const token = localStorage.getItem('token');
    if (!token) return;

    let cancelled = false;

    // 1) Tải thông báo đã lưu trong DB -> F5 không mất, hiện lại lịch sử cũ
    axios.get('/notifications')
      .then((r) => {
        if (cancelled) return;
        setNotifications(r.data.items || []);
        setUnread(r.data.unreadCount || 0);
      })
      .catch(() => {});

    // 2) Lắng nghe thông báo mới real-time
    const socket = getSocket(token);
    socket.connect();

    const handleNotification = (payload) => {
      setNotifications((prev) => [payload, ...prev].slice(0, 30));
      setUnread((prev) => prev + 1);
    };

    socket.on('new_notification', handleNotification);

    return () => {
      cancelled = true;
      socket.off('new_notification', handleNotification);
    };
  }, [user]);

  // Đóng dropdown khi bấm ra ngoài
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleToggleNotifications = () => {
    setOpen((v) => !v);
    if (!open) {
      setUnread(0);
      // Đánh dấu đã đọc trong DB -> sau khi F5 vẫn giữ trạng thái đã đọc
      axios.patch('/notifications/read-all').catch(() => {});
    }
  };

  const handleClearNotifications = (e) => {
    e.stopPropagation();
    setNotifications([]);
    setUnread(0);
    axios.delete('/notifications').catch(() => {});
  };

  const handleLogout = () => {
    disconnectSocket(); // ngắt hẳn socket hiện tại, tránh phiên đăng nhập tiếp theo (dù là ai) bị dính danh tính cũ
    logout();
    navigate('/login');
  };

  const NAV_ITEMS = [
    { to: '/dashboard', label: 'Tổng quan' },
      { to: '/transfer', label: 'Chuyển tiền' },
    { to: '/history', label: 'Lịch sử' },
    { to: '/statistics', label: 'Thống kê' },
    { to: '/profile', label: 'Tài khoản' },
  ];

  const displayName = navProfile?.fullName || user?.fullName || '';
  const firstName = displayName.trim().split(/\s+/).slice(-1)[0] || 'Khách';

  return (
    <>
    <nav
      style={{
        background:
          'linear-gradient(135deg,#0A1628 0%,#173355 55%,#1A3A5C 100%)',
        borderBottom:
          '1px solid rgba(201,168,76,0.25)',
        padding: '0 20px',
        height: '60px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        width: '100%',
        boxSizing: 'border-box',
        zIndex: 100,
        boxShadow: '0 4px 24px rgba(0,0,0,0.28)',
      }}
    >
      <style>{`
        @keyframes yn-notif-panel-in {
          from { opacity: 0; transform: translateY(-6px) scale(0.98); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        .yn-notif-panel::-webkit-scrollbar { width: 5px; }
        .yn-notif-panel::-webkit-scrollbar-track { background: transparent; }
        .yn-notif-panel::-webkit-scrollbar-thumb { background: rgba(201,168,76,0.3); border-radius: 3px; }
        .yn-notif-item { transition: background 0.15s ease; }
        .yn-notif-item:hover { background: rgba(255,255,255,0.035); }
        .yn-notif-bell-btn { transition: all 0.15s ease; }
        .yn-notif-bell-btn:hover { background: rgba(255,255,255,0.1) !important; border-color: rgba(201,168,76,0.35) !important; }
        .yn-notif-clear-btn { transition: color 0.15s ease; }
        .yn-notif-clear-btn:hover { color: #E8927C !important; }

        .yn-nav-pills {
          display: flex; align-items: center; gap: 1px;
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.07);
          border-radius: 11px; padding: 3px;
          max-width: 100%; overflow-x: auto; scrollbar-width: none;
        }
        .yn-nav-pills::-webkit-scrollbar { display: none; }
        .yn-nav-link {
          display: inline-flex; align-items: center; white-space: nowrap; flex-shrink: 0;
          padding: 7px 12px; border-radius: 8px;
          font-size: 12.5px; font-weight: 600; letter-spacing: 0.01em;
          color: rgba(255,255,255,0.6); text-decoration: none;
          transition: background 150ms ease, color 150ms ease;
        }
        .yn-nav-link:hover { background: rgba(255,255,255,0.06); color: #F3F5F9; }
        .yn-nav-link.active { background: rgba(201,168,76,0.16); color: #E8C97A; }

        .yn-nav-divider { width: 1px; height: 22px; background: rgba(255,255,255,0.12); flex-shrink: 0; }

        .yn-user-chip {
          display: flex; align-items: center; gap: 7px; text-decoration: none; flex-shrink: 0;
          padding: 3px 11px 3px 3px; border-radius: 10px;
          border: 1px solid rgba(255,255,255,0.1); background: rgba(255,255,255,0.03);
          transition: background 150ms ease, border-color 150ms ease;
        }
        .yn-user-chip:hover { background: rgba(255,255,255,0.07); border-color: rgba(201,168,76,0.35); }
        .yn-user-avatar {
          width: 28px; height: 28px; border-radius: 8px; overflow: hidden; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
          background: linear-gradient(135deg,#C9A84C,#8A6B2E);
          color: #0A1628; font-weight: 700; font-size: 12px; font-family: 'Source Serif 4', serif;
        }
        .yn-user-avatar img { width: 100%; height: 100%; object-fit: cover; }
        .yn-user-name { color: #F3F5F9; font-size: 12.5px; font-weight: 600; max-width: 80px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

        .yn-logout-btn {
          display: flex; align-items: center; gap: 6px; cursor: pointer; flex-shrink: 0;
          background: rgba(201,168,76,0.08); border: 1px solid rgba(201,168,76,0.32);
          color: #E8C97A; padding: 7px 14px; border-radius: 9px;
          font-size: 12.5px; font-weight: 600; white-space: nowrap; transition: all 150ms ease;
        }
        .yn-logout-btn:hover { background: rgba(201,168,76,0.2); border-color: rgba(201,168,76,0.55); }

        @media (max-width: 1140px) {
          .yn-navbar-tagline { display: none; }
          .yn-user-name { display: none; }
        }
      `}</style>

      {/* LOGO */}
      <Link
        to="/dashboard"
        style={{
          textDecoration: 'none',
          display: 'flex',
          alignItems: 'center',
          gap: '9px',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: '34px',
            height: '34px',
            background:
              'linear-gradient(135deg,#E8C97A,#C9A84C 55%,#8A6B2E)',
            borderRadius: '9px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '16px',
            fontWeight: '700',
            fontFamily: "'Source Serif 4', serif",
            color: '#0A1628',
            boxShadow: '0 3px 10px rgba(201,168,76,0.35)',
            flexShrink: 0,
          }}
        >
          V
        </div>

        <div>
          <div
            style={{
              color: '#fff',
              fontSize: '15px',
              fontWeight: '700',
              lineHeight: 1,
              whiteSpace: 'nowrap',
              fontFamily: "'Source Serif 4', serif",
            }}
          >
            YN Banking
          </div>

          <div
            className="yn-navbar-tagline"
            style={{
              color: 'rgba(201,168,76,0.85)',
              fontSize: '9px',
              fontWeight: 600,
              letterSpacing: '0.16em',
              marginTop: '2px',
            }}
          >
            SIMULATOR
          </div>
        </div>
      </Link>

      {/* MENU */}
      {user && (
        <>
          <div className="yn-nav-pills" style={{ flex: '1 1 auto', minWidth: 0, justifyContent: 'center', margin: '0 6px' }}>
            {NAV_ITEMS.map(({ to, label }) => (
              <Link
                key={to}
                to={to}
                className={`yn-nav-link${pathname === to ? ' active' : ''}`}
              >
                {label}
              </Link>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
          {/* CHUÔNG THÔNG BÁO */}
          <div ref={panelRef} style={{ position: 'relative' }}>
            <button
              className="yn-notif-bell-btn"
              onClick={handleToggleNotifications}
              aria-label="Thông báo"
              style={{
                position: 'relative',
                background: open ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.06)',
                border: `1px solid ${open ? 'rgba(201,168,76,0.35)' : 'rgba(255,255,255,0.12)'}`,
                borderRadius: '9px',
                width: '34px',
                height: '34px',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                color: open ? '#E8C97A' : '#F3F5F9',
              }}
            >
              <Bell size={17} strokeWidth={2} />
              {unread > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-4px',
                    right: '-4px',
                    background: 'linear-gradient(135deg,#E8543F,#C1362A)',
                    color: '#fff',
                    borderRadius: '999px',
                    minWidth: '17px',
                    height: '17px',
                    fontSize: '10px',
                    fontWeight: 700,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '0 4px',
                    border: '1.5px solid #0A1628',
                    boxShadow: '0 0 0 1px rgba(0,0,0,0.1)',
                  }}
                >
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </button>

            {open && (
              <div
                className="yn-notif-panel"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 12px)',
                  right: 0,
                  width: '360px',
                  maxHeight: '420px',
                  overflowY: 'auto',
                  background: 'linear-gradient(165deg, #10233D 0%, #0A1628 100%)',
                  border: '1px solid rgba(201,168,76,0.22)',
                  borderRadius: '16px',
                  boxShadow: '0 28px 60px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.04)',
                  zIndex: 200,
                  animation: 'yn-notif-panel-in 0.18s ease both',
                }}
              >
                {/* Header */}
                <div
                  style={{
                    padding: '15px 18px',
                    borderBottom: '1px solid rgba(255,255,255,0.08)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                    <span style={{ color: '#F3F5F9', fontSize: '14px', fontWeight: 700 }}>
                      Thông báo
                    </span>
                    {notifications.length > 0 && (
                      <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: '11.5px' }}>
                        {notifications.length} gần đây
                      </span>
                    )}
                  </div>

                  {notifications.length > 0 && (
                    <button
                      className="yn-notif-clear-btn"
                      onClick={handleClearNotifications}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                        background: 'none',
                        border: 'none',
                        color: 'rgba(255,255,255,0.4)',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        padding: '4px 6px',
                      }}
                    >
                      <Trash2 size={12.5} /> Xóa tất cả
                    </button>
                  )}
                </div>

                {/* Danh sách */}
                {notifications.length === 0 ? (
                  <div
                    style={{
                      padding: '38px 20px',
                      textAlign: 'center',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '10px',
                    }}
                  >
                    <div
                      style={{
                        width: '44px',
                        height: '44px',
                        borderRadius: '12px',
                        background: 'rgba(255,255,255,0.05)',
                        border: '1px solid rgba(255,255,255,0.08)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Inbox size={19} color="rgba(255,255,255,0.3)" />
                    </div>
                    <div style={{ color: 'rgba(255,255,255,0.45)', fontSize: '12.5px', lineHeight: 1.5 }}>
                      Chưa có thông báo nào.<br />Giao dịch mới sẽ xuất hiện tại đây.
                    </div>
                  </div>
                ) : (
                  notifications.map((n) => {
                    const { icon: Icon, bg, fg } = getNotifStyle(n.type);
                    return (
                      <div
                        key={n._id || n.id}
                        className="yn-notif-item"
                        style={{
                          padding: '13px 18px',
                          borderBottom: '1px solid rgba(255,255,255,0.05)',
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '12px',
                        }}
                      >
                        <div
                          style={{
                            width: '34px',
                            height: '34px',
                            borderRadius: '10px',
                            background: bg,
                            color: fg,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <Icon size={16} strokeWidth={2.2} />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ color: '#F3F5F9', fontSize: '12.5px', lineHeight: 1.5, fontWeight: 500 }}>
                            {n.message}
                          </div>
                          <div style={{ color: 'rgba(255,255,255,0.38)', fontSize: '10.5px', marginTop: '4px' }}>
                            {formatRelativeTime(n.at || n.createdAt)}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          <div className="yn-nav-divider" />

          {/* ẢNH ĐẠI DIỆN */}
          <Link to="/profile" className="yn-user-chip" aria-label="Hồ sơ tài khoản">
            <span className="yn-user-avatar">
              {navProfile?.avatarUrl ? (
                <img src={navProfile.avatarUrl} alt="Ảnh đại diện" />
              ) : (
                (displayName || 'K').charAt(0).toUpperCase()
              )}
            </span>
            <span className="yn-user-name">{firstName}</span>
          </Link>

          <div className="yn-nav-divider" />

          <button className="yn-logout-btn" onClick={handleLogout}>
            <LogOut size={14.5} strokeWidth={2.2} />
            Đăng xuất
          </button>
          </div>
        </>
      )}

    </nav>
    {/* Đệm chiều cao đúng bằng navbar — vì navbar giờ "fixed" (luôn nổi trên
        cùng khi cuộn trang) nên bị lấy ra khỏi luồng layout, phải chừa chỗ
        trống này để nội dung trang không bị che mất phần đầu. */}
    <div style={{ height: '60px' }} />
    </>
  );
}