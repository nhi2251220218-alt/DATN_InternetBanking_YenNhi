import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import axios from '../api/axios';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Copy, Check, Download, QrCode as QrCodeIcon,
  Wallet, User as UserIcon, RefreshCcw,
} from 'lucide-react';

export default function QRPay() {
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    axios.get('/users/profile')
      .then((r) => setProfile(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  // Sinh lại mã QR mỗi khi thông tin tài khoản / số tiền / nội dung thay đổi.
  // Nội dung QR là 1 chuỗi JSON mô phỏng — trong hệ thống thật đây sẽ theo
  // chuẩn VietQR (EMVCo), nhưng vì đây là ngân hàng giả lập nội bộ nên chỉ
  // cần chứa đủ thông tin để tool quét mã (nếu có) hiểu được giao dịch.
  useEffect(() => {
    if (!profile?.accountNumber) return;

    const payload = JSON.stringify({
      bank: 'YNBANK',
      accountNumber: profile.accountNumber,
      accountName: profile.fullName,
      amount: amount ? Number(amount) : null,
      note: note || '',
    });

    QRCode.toDataURL(payload, {
      width: 260,
      margin: 1,
      color: { dark: '#16233D', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [profile, amount, note]);

  const handleCopyAccount = async () => {
    if (!profile?.accountNumber) return;
    try {
      await navigator.clipboard.writeText(profile.accountNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // trình duyệt không hỗ trợ clipboard API — bỏ qua
    }
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `YNBanking-QR-${profile?.accountNumber || 'account'}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleReset = () => {
    setAmount('');
    setNote('');
  };

  return (
    <div className="qr-root">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,500;8..60,600;8..60,700&family=Inter:wght@400;500;600;700;800&display=swap');

        *, *::before, *::after { box-sizing: border-box; }

        .qr-root {
          --bg: #EEF1F6;
          --surface: #FFFFFF;
          --surface-strong: #F6F7FA;
          --line: #E2E6EC;
          --ink: #16233D;
          --ink-soft: #5B6678;
          --ink-faint: #8A93A3;
          --sapphire: #3E6BD6;
          --gold: #95753C;
          --gold-deep: #7A5F2F;
          --success: #2F6F52;
          min-height: 100vh;
          background: radial-gradient(120% 60% at 10% -10%, rgba(62,107,214,0.07) 0%, transparent 55%),
                      radial-gradient(90% 60% at 100% 0%, rgba(149,117,60,0.09) 0%, transparent 45%),
                      var(--bg);
          color: var(--ink);
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          padding: 40px 24px 60px;
          display: flex;
          justify-content: center;
        }

        .qr-wrap { width: 100%; max-width: 480px; }

        .qr-back-btn {
          display: inline-flex; align-items: center; gap: 8px;
          background: var(--surface); border: 1px solid var(--line);
          border-radius: 12px; color: var(--ink-soft); font-size: 12.5px; font-weight: 600;
          padding: 9px 15px; cursor: pointer; margin-bottom: 22px;
          font-family: 'Inter', sans-serif;
        }
        .qr-back-btn:hover { color: var(--ink); background: var(--surface-strong); }

        .qr-hero {
          background: linear-gradient(155deg, #0F2242 0%, #17335F 48%, #0A1526 100%);
          border-radius: 26px 26px 12px 26px;
          border: 1px solid rgba(149,117,60,0.22);
          padding: 26px 26px 22px;
          box-shadow: 0 20px 50px rgba(15,34,66,0.25);
          margin-bottom: 18px;
        }
        .qr-hero-tag { color: var(--gold); font-size: 11px; font-weight: 700; letter-spacing: 0.1em; margin-bottom: 8px; }
        .qr-hero-title {
          font-family: 'Source Serif 4', serif; font-size: 22px; font-weight: 600; color: #F3F5F9; margin: 0 0 4px;
        }
        .qr-hero-sub { color: rgba(243,245,249,0.5); font-size: 12.5px; }

        .qr-card { background: var(--surface); border: 1px solid var(--line); border-radius: 22px; padding: 26px; box-shadow: 0 1px 3px rgba(22,35,61,0.04); margin-bottom: 16px; }

        .qr-code-box {
          display: flex; justify-content: center; align-items: center;
          padding: 20px; background: var(--surface-strong); border: 1px dashed var(--line);
          border-radius: 18px; margin-bottom: 18px; min-height: 260px;
        }
        .qr-code-box img { width: 220px; height: 220px; border-radius: 8px; }

        .qr-account-row {
          display: flex; align-items: center; gap: 12px; padding: 13px 15px;
          background: var(--surface-strong); border: 1px solid var(--line); border-radius: 14px;
          margin-bottom: 10px;
        }
        .qr-account-ic { width: 36px; height: 36px; border-radius: 11px; background: #EAF0FC; color: var(--sapphire); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .qr-account-label { font-size: 10.5px; color: var(--ink-faint); font-weight: 700; letter-spacing: 0.04em; }
        .qr-account-value { font-size: 14.5px; font-weight: 700; color: var(--ink); letter-spacing: 0.03em; font-family: monospace; }
        .qr-copy-btn {
          margin-left: auto; width: 34px; height: 34px; border-radius: 10px; border: 1px solid var(--line);
          background: var(--surface); color: var(--ink-soft); display: flex; align-items: center; justify-content: center;
          cursor: pointer; flex-shrink: 0;
        }
        .qr-copy-btn.copied { background: #EAF3EE; border-color: rgba(47,111,82,0.3); color: var(--success); }

        .qr-label { display: block; font-size: 11px; font-weight: 700; color: var(--ink-faint); letter-spacing: 0.04em; margin-bottom: 8px; }
        .qr-field { margin-bottom: 16px; }
        .qr-input-wrap { position: relative; }
        .qr-input {
          width: 100%; padding: 13px 15px; background: var(--surface-strong);
          border: 1px solid var(--line); border-radius: 13px; color: var(--ink); font-size: 14px;
          outline: none; font-family: 'Inter', sans-serif; transition: all 0.2s;
        }
        .qr-input:focus { border-color: var(--sapphire); background: #fff; box-shadow: 0 0 0 3px rgba(62,107,214,0.12); }
        .qr-input::placeholder { color: var(--ink-faint); }
        .qr-amount-display { margin-top: 6px; font-size: 12px; color: var(--gold-deep); font-weight: 600; min-height: 16px; }

        .qr-actions { display: flex; gap: 10px; }
        .qr-btn-primary {
          flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px;
          padding: 13px; border: none; border-radius: 13px;
          background: linear-gradient(135deg, var(--sapphire), #6E93E8);
          color: #fff; font-size: 13px; font-weight: 700; cursor: pointer;
          box-shadow: 0 10px 24px rgba(62,107,214,0.3);
        }
        .qr-btn-ghost {
          display: flex; align-items: center; justify-content: center; gap: 8px;
          padding: 13px 16px; border: 1px solid var(--line); border-radius: 13px;
          background: var(--surface-strong); color: var(--ink-soft); font-size: 13px; font-weight: 700; cursor: pointer;
        }
        .qr-btn-ghost:hover { background: #EAECF1; color: var(--ink); }

        .qr-hint { display: flex; align-items: center; gap: 8px; font-size: 11.5px; color: var(--ink-faint); margin-top: 14px; }

        .qr-loading { text-align: center; color: var(--ink-faint); font-size: 13px; padding: 60px 0; }
      `}</style>

      <div className="qr-wrap">
        <button className="qr-back-btn" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={14} /> Quay lại
        </button>

        <div className="qr-hero">
          <div className="qr-hero-tag">YN BANK · NHẬN TIỀN QUA QR</div>
          <h1 className="qr-hero-title">Mã QR của tôi</h1>
          <p className="qr-hero-sub">Đưa mã này cho người khác quét để chuyển tiền vào tài khoản của bạn</p>
        </div>

        {loading ? (
          <div className="qr-card">
            <div className="qr-loading">Đang tải thông tin tài khoản...</div>
          </div>
        ) : (
          <>
            <div className="qr-card">
              <div className="qr-code-box">
                {qrDataUrl ? (
                  <img src={qrDataUrl} alt="Mã QR nhận tiền" />
                ) : (
                  <QrCodeIcon size={48} color="var(--ink-faint)" />
                )}
              </div>

              <div className="qr-account-row">
                <div className="qr-account-ic"><UserIcon size={16} /></div>
                <div>
                  <div className="qr-account-label">CHỦ TÀI KHOẢN</div>
                  <div className="qr-account-value" style={{ fontFamily: "'Source Serif 4', serif", letterSpacing: 0 }}>
                    {profile?.fullName || '—'}
                  </div>
                </div>
              </div>

              <div className="qr-account-row">
                <div className="qr-account-ic"><Wallet size={16} /></div>
                <div>
                  <div className="qr-account-label">SỐ TÀI KHOẢN</div>
                  <div className="qr-account-value">{profile?.accountNumber || '—'}</div>
                </div>
                <button
                  className={`qr-copy-btn${copied ? ' copied' : ''}`}
                  onClick={handleCopyAccount}
                  aria-label="Sao chép số tài khoản"
                  type="button"
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                </button>
              </div>
            </div>

            <div className="qr-card">
              <div className="qr-field">
                <label className="qr-label">Số tiền muốn nhận (tùy chọn)</label>
                <div className="qr-input-wrap">
                  <input
                    type="number"
                    min="0"
                    className="qr-input"
                    placeholder="Để trống nếu không cố định số tiền"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </div>
                <div className="qr-amount-display">
                  {amount ? `≈ ${Number(amount).toLocaleString('vi-VN')} đồng` : ''}
                </div>
              </div>

              <div className="qr-field" style={{ marginBottom: 6 }}>
                <label className="qr-label">Nội dung chuyển khoản (tùy chọn)</label>
                <div className="qr-input-wrap">
                  <input
                    type="text"
                    className="qr-input"
                    placeholder="Ví dụ: Thanh toán đơn hàng #123"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    maxLength={100}
                  />
                </div>
              </div>
            </div>

            <div className="qr-actions">
              <button className="qr-btn-primary" onClick={handleDownload} disabled={!qrDataUrl}>
                <Download size={16} /> Tải mã QR
              </button>
              <button className="qr-btn-ghost" onClick={handleReset}>
                <RefreshCcw size={15} /> Đặt lại
              </button>
            </div>

            <div className="qr-hint">
              <QrCodeIcon size={14} />
              Mã QR tự động cập nhật theo số tiền và nội dung bạn nhập ở trên.
            </div>
          </>
        )}
      </div>
    </div>
  );
}