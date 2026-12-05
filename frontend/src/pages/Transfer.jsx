import { useEffect, useRef, useState } from 'react';
import axios from '../api/axios';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import {
  SendHorizonal, CreditCard, CircleDollarSign,
  BadgeCheck, ArrowRight, ArrowLeft,
  ShieldCheck, Lock, AlertCircle, CheckCircle2,
  KeyRound, ExternalLink, Camera, X, Upload, Loader2,
} from 'lucide-react';

// ID cố định cho vùng chứa camera — thư viện html5-qrcode cần 1 id DOM có thật
const QR_READER_ELEMENT_ID = 'tf-qr-reader';
// ID vùng ẩn dùng riêng khi giải mã QR từ ảnh tải lên (tách biệt với camera)
const QR_FILE_READER_ELEMENT_ID = 'tf-qr-file-reader';

const QUICK_AMOUNTS = [500000, 1000000, 2000000, 5000000];

export default function Transfer() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Cho phép tự điền sẵn số tài khoản người nhận khi được điều hướng tới từ
  // nơi khác kèm query (?to=...) — ví dụ mục "Chuyển khoản nhanh" trên
  // Dashboard. Effect tra cứu tên người nhận bên dưới sẽ tự chạy ngay vì nó
  // phụ thuộc vào form.toAccount và chạy cả ở lần render đầu tiên.
  const [form, setForm] = useState({
    toAccount: searchParams.get('to') || '', amount: '', description: '', transferPassword: '',
  });
  const [msg, setMsg] = useState('');
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [recipientName, setRecipientName] = useState('');
  const [recipientLoading, setRecipientLoading] = useState(false);
  const [recipientError, setRecipientError] = useState('');
  const [step, setStep] = useState(1); // 1 = form, 'otp' = xác thực OTP, 2 = success

  // ─── Người nhận yêu thích (đã lưu) ───
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [showSaveBeneficiary, setShowSaveBeneficiary] = useState(false);
  const [beneficiaryNickname, setBeneficiaryNickname] = useState('');
  const [savingBeneficiary, setSavingBeneficiary] = useState(false);
  const [beneficiaryMsg, setBeneficiaryMsg] = useState('');
  const [editingBeneficiaryId, setEditingBeneficiaryId] = useState(null);
  const [editingBeneficiaryNickname, setEditingBeneficiaryNickname] = useState('');

  // ─── Xác thực OTP cho giao dịch lớn ───
  const [pendingId, setPendingId] = useState(null);
  const [otp, setOtp] = useState('');
  const [otpMsg, setOtpMsg] = useState('');
  const [otpError, setOtpError] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpPreviewUrl, setOtpPreviewUrl] = useState('');

  // ─── Quét mã QR bằng camera để tự động điền form ───
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanError, setScanError] = useState('');
  const scannerRef = useRef(null); // instance Html5Qrcode
  const scanLockRef = useRef(false); // chặn xử lý trùng lặp khi camera bắt được QR nhiều frame liên tiếp

  // ─── Tải ảnh mã QR có sẵn lên để giải mã (thay vì quét trực tiếp bằng camera) ───
  const fileInputRef = useRef(null);
  const [uploadLoading, setUploadLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMsg('');
    try {
      const res = await axios.post('/transaction/transfer', {
        ...form, amount: Number(form.amount),
      });

      if (res.data.requireOtp) {
        // Giao dịch giá trị lớn — chuyển sang bước nhập OTP thay vì hoàn tất ngay
        setPendingId(res.data.pendingId);
        setOtpPreviewUrl(res.data.previewUrl || '');
        setOtpMsg('');
        setOtpError(false);
        setOtp('');
        setStep('otp');
        return;
      }

      setMsg(`Số dư còn lại: ${res.data.balance.toLocaleString('vi-VN')} VND`);
      setIsError(false);
      setStep(2);
    } catch (err) {
      setMsg(err.response?.data?.msg || 'Giao dịch thất bại');
      setIsError(true);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmOtp = async (e) => {
    e.preventDefault();
    if (!otp.trim()) {
      setOtpMsg('Vui lòng nhập mã OTP');
      setOtpError(true);
      return;
    }
    setOtpLoading(true);
    setOtpMsg('');
    try {
      const res = await axios.post('/transaction/transfer/confirm-otp', {
        pendingId,
        otp: otp.trim(),
      });
      setMsg(`Số dư còn lại: ${res.data.balance.toLocaleString('vi-VN')} VND`);
      setIsError(false);
      setStep(2);
    } catch (err) {
      setOtpMsg(err.response?.data?.msg || 'Xác thực OTP thất bại');
      setOtpError(true);
    } finally {
      setOtpLoading(false);
    }
  };

  const handleReset = () => {
    setForm({ toAccount: '', amount: '', description: '', transferPassword: '' });
    setRecipientName('');
    setRecipientError('');
    setMsg('');
    setPendingId(null);
    setOtp('');
    setOtpMsg('');
    setOtpError(false);
    setOtpPreviewUrl('');
    setShowSaveBeneficiary(false);
    setBeneficiaryMsg('');
    setStep(1);
  };

  // ─── Camera quét mã QR ───
  const openScanner = () => {
    setScanError('');
    scanLockRef.current = false;
    setScannerOpen(true);
  };

  const closeScanner = async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    setScannerOpen(false);
    if (instance) {
      try {
        await instance.stop();
        await instance.clear();
      } catch {
        // camera có thể đã dừng sẵn — bỏ qua
      }
    }
  };

  const handleScanSuccess = (decodedText) => {
    if (scanLockRef.current) return; // đã xử lý 1 lần, bỏ qua các frame quét thêm
    scanLockRef.current = true;

    try {
      const data = JSON.parse(decodedText);

      if (!data.accountNumber) {
        throw new Error('invalid');
      }

      setForm((prev) => ({
        ...prev,
        toAccount: String(data.accountNumber),
        amount: data.amount ? String(data.amount) : prev.amount,
        description: data.note ? String(data.note) : prev.description,
      }));

      closeScanner();
    } catch {
      setScanError('Mã QR không hợp lệ hoặc không phải mã của YN Banking. Vui lòng thử lại.');
      scanLockRef.current = false; // cho phép quét lại
    }
  };

  // ─── Tải ảnh QR có sẵn lên để giải mã ───
  const handleUploadButtonClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // cho phép chọn lại đúng file đó lần nữa nếu cần
    if (!file) return;

    setScanError('');
    setUploadLoading(true);
    scanLockRef.current = false;

    const html5QrCode = new Html5Qrcode(QR_FILE_READER_ELEMENT_ID);
    try {
      const decodedText = await html5QrCode.scanFile(file, false);
      handleScanSuccess(decodedText);
    } catch (err) {
      setScanError('Không đọc được mã QR từ ảnh này. Vui lòng chọn ảnh rõ nét hơn.');
      console.error(err);
    } finally {
      try {
        await html5QrCode.clear();
      } catch {
        // bỏ qua nếu đã dọn sẵn
      }
      setUploadLoading(false);
    }
  };

  // Khởi động / dừng camera theo trạng thái scannerOpen
  useEffect(() => {
    if (!scannerOpen) return;

    let cancelled = false;
    const html5QrCode = new Html5Qrcode(QR_READER_ELEMENT_ID);
    scannerRef.current = html5QrCode;

    html5QrCode
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        (decodedText) => {
          if (!cancelled) handleScanSuccess(decodedText);
        },
        () => {
          // lỗi quét ở từng khung hình (chưa thấy mã) — bỏ qua, không phải lỗi thật
        }
      )
      .catch((err) => {
        if (!cancelled) {
          setScanError('Không thể mở camera. Vui lòng cấp quyền truy cập camera cho trình duyệt.');
          console.error(err);
        }
      });

    return () => {
      cancelled = true;
      const instance = scannerRef.current;
      scannerRef.current = null;
      if (instance) {
        instance.stop().then(() => instance.clear()).catch(() => {});
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scannerOpen]);

  useEffect(() => {
    if (!form.toAccount.trim()) {
      setRecipientName(''); setRecipientError(''); return;
    }
    const timer = setTimeout(async () => {
      try {
        setRecipientLoading(true);
        const res = await axios.get('/transaction/recipient-name', {
          params: { accountNumber: form.toAccount.trim() },
        });
        setRecipientName(res.data.name);
        setRecipientError('');
      } catch (err) {
        setRecipientName('');
        setRecipientError(err.response?.data?.msg || 'Không tìm thấy tài khoản');
      } finally {
        setRecipientLoading(false);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [form.toAccount]);

  // Tải danh sách người nhận đã lưu 1 lần khi vào trang
  useEffect(() => {
    let cancelled = false;
    axios
      .get('/beneficiaries')
      .then((res) => { if (!cancelled) setBeneficiaries(res.data); })
      .catch(() => {}); // không critical — trang vẫn dùng được bình thường nếu lỗi
    return () => { cancelled = true; };
  }, []);

  const trimmedToAccount = form.toAccount.trim();
  const isBeneficiarySaved = beneficiaries.some((b) => b.accountNumber === trimmedToAccount);

  const selectBeneficiary = (b) => {
    setForm((prev) => ({ ...prev, toAccount: b.accountNumber }));
    setShowSaveBeneficiary(false);
  };

  const openSaveBeneficiaryForm = () => {
    setBeneficiaryNickname('');
    setBeneficiaryMsg('');
    setShowSaveBeneficiary(true);
  };

  const submitSaveBeneficiary = async () => {
    if (!trimmedToAccount || savingBeneficiary) return;
    setSavingBeneficiary(true);
    setBeneficiaryMsg('');
    try {
      const res = await axios.post('/beneficiaries', {
        accountNumber: trimmedToAccount,
        nickname: beneficiaryNickname.trim(),
      });
      setBeneficiaries((prev) => [res.data, ...prev]);
      setShowSaveBeneficiary(false);
    } catch (err) {
      setBeneficiaryMsg(err.response?.data?.msg || 'Không thể lưu người nhận này');
    } finally {
      setSavingBeneficiary(false);
    }
  };

  const removeBeneficiary = async (id, e) => {
    e.stopPropagation(); // tránh chọn nhầm chip khi chỉ muốn bấm nút xóa nằm bên trong nó
    const prev = beneficiaries;
    setBeneficiaries((list) => list.filter((b) => b._id !== id)); // xóa lạc quan, mượt hơn
    try {
      await axios.delete(`/beneficiaries/${id}`);
    } catch (err) {
      setBeneficiaries(prev); // thất bại thì khôi phục lại
    }
  };

  const startRenameBeneficiary = (b, e) => {
    e.stopPropagation();
    setEditingBeneficiaryId(b._id);
    setEditingBeneficiaryNickname(b.nickname || '');
  };

  const submitRenameBeneficiary = async (id) => {
    try {
      const res = await axios.put(`/beneficiaries/${id}`, {
        nickname: editingBeneficiaryNickname.trim(),
      });
      setBeneficiaries((prev) => prev.map((b) => (b._id === id ? res.data : b)));
    } catch (err) {
      // đổi biệt danh không phải thao tác quan trọng — lỗi thì bỏ qua, giữ nguyên tên cũ
    } finally {
      setEditingBeneficiaryId(null);
    }
  };

  const progress = [
    !!form.toAccount && !!recipientName,
    !!form.amount,
    !!form.description,
    !!form.transferPassword,
  ].filter(Boolean).length;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,500;8..60,600;8..60,700&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600&display=swap');

        *, *::before, *::after { box-sizing: border-box; }

        .tf-root {
          --bg: #EEF1F6;
          --surface: #FFFFFF;
          --surface-strong: #F6F7FA;
          --line: #E2E6EC;
          --ink: #16233D;
          --ink-soft: #5B6678;
          --ink-faint: #8A93A3;
          --sapphire: #3E6BD6;
          --sapphire-light: #6E93E8;
          --gold: #95753C;
          --gold-deep: #7A5F2F;
          --success: #2F6F52;
          --danger: #A8462E;
          min-height: 100vh;
          background: radial-gradient(120% 60% at 10% -10%, rgba(62,107,214,0.07) 0%, transparent 55%),
                      radial-gradient(90% 60% at 100% 0%, rgba(149,117,60,0.09) 0%, transparent 45%),
                      var(--bg);
          color: var(--ink);
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          display: flex;
          align-items: stretch;
        }

        /* ── LEFT PANEL — kept as the one bold, dark accent, mirroring the dashboard hero card ── */
        .tf-left {
          width: 380px;
          min-height: 100vh;
          background: linear-gradient(155deg, #0F2242 0%, #17335F 48%, #0A1526 100%);
          border-right: 1px solid rgba(149,117,60,0.22);
          padding: 40px 32px;
          display: flex;
          flex-direction: column;
          position: relative;
          overflow: hidden;
          flex-shrink: 0;
        }
        .tf-left-bg {
          position: absolute; inset: 0;
          background:
            radial-gradient(ellipse 60% 40% at 10% 20%, rgba(62,107,214,0.18) 0%, transparent 60%),
            radial-gradient(ellipse 50% 60% at 90% 80%, rgba(149,117,60,0.12) 0%, transparent 55%);
          pointer-events: none;
        }
        .tf-left::before {
          content: ''; position: absolute; top: 0; right: 0; width: 62%; height: 2px;
          background: linear-gradient(90deg, transparent, rgba(149,117,60,0.55));
        }
        .tf-back-btn {
          display: inline-flex; align-items: center; gap: 8px;
          background: rgba(255,255,255,0.07); border: 1px solid rgba(255,255,255,0.12);
          border-radius: 12px; color: rgba(243,245,249,0.7); font-size: 12.5px; font-weight: 600;
          padding: 9px 15px; cursor: pointer; transition: all .2s;
          font-family: 'Inter', sans-serif; width: fit-content; margin-bottom: 40px;
          position: relative; z-index: 1;
        }
        .tf-back-btn:hover { color: #F3F5F9; background: rgba(255,255,255,0.12); }

        .tf-brand { position: relative; z-index: 1; margin-bottom: 44px; }
        .tf-brand-tag { font-size: 11px; font-weight: 700; letter-spacing: 0.1em; color: var(--gold); margin-bottom: 12px; }
        .tf-brand-title {
          font-family: 'Source Serif 4', serif; font-size: 30px; font-weight: 600; line-height: 1.2;
          letter-spacing: -0.01em; color: #F3F5F9; margin-bottom: 12px;
        }
        .tf-brand-title span { color: var(--gold); }
        .tf-brand-sub { font-size: 13px; color: rgba(243,245,249,0.5); line-height: 1.65; }

        .tf-steps { position: relative; z-index: 1; margin-bottom: 36px; }
        .tf-steps-label { font-size: 10.5px; font-weight: 700; letter-spacing: 0.1em; color: rgba(243,245,249,0.4); margin-bottom: 14px; text-transform: uppercase; }
        .tf-progress-bar-bg { height: 5px; background: rgba(255,255,255,0.1); border-radius: 4px; margin-bottom: 9px; overflow: hidden; }
        .tf-progress-bar-fill {
          height: 100%; border-radius: 4px; background: linear-gradient(90deg, var(--gold-deep), var(--gold));
          transition: width 0.4s cubic-bezier(.4,0,.2,1);
        }
        .tf-progress-text { font-size: 11.5px; color: rgba(243,245,249,0.5); font-family: 'JetBrains Mono', monospace; }
        .tf-progress-text span { color: var(--gold); font-weight: 700; }

        .tf-info-cards { position: relative; z-index: 1; display: flex; flex-direction: column; gap: 10px; }
        .tf-info-card {
          background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.09);
          border-radius: 14px; padding: 15px; display: flex; align-items: flex-start; gap: 12px;
        }
        .tf-info-icon { width: 34px; height: 34px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .tf-info-title { font-size: 12.5px; font-weight: 700; color: rgba(243,245,249,0.9); margin-bottom: 3px; }
        .tf-info-desc { font-size: 11.5px; color: rgba(243,245,249,0.45); line-height: 1.5; }

        .tf-left-footer {
          position: relative; z-index: 1; margin-top: auto; padding-top: 22px;
          border-top: 1px solid rgba(255,255,255,0.09); font-size: 10.5px;
          color: rgba(243,245,249,0.3); line-height: 1.6; font-family: 'JetBrains Mono', monospace;
        }

        /* ── RIGHT PANEL — light, matching the dashboard body ── */
        .tf-right { flex: 1; padding: 40px; display: flex; align-items: flex-start; justify-content: center; overflow-y: auto; }
        .tf-form-wrap { width: 100%; max-width: 520px; padding-top: 4px; }

        .tf-card { background: var(--surface); border: 1px solid var(--line); border-radius: 22px; overflow: hidden; box-shadow: 0 1px 3px rgba(22,35,61,0.04); }
        .tf-card-head {
          padding: 16px 22px; border-bottom: 1px solid var(--line); display: flex; align-items: center; gap: 10px;
          background: var(--surface-strong);
        }
        .tf-card-head-icon { width: 32px; height: 32px; border-radius: 10px; display: flex; align-items: center; justify-content: center; }
        .tf-card-head-title { font-size: 12.5px; font-weight: 700; color: var(--ink-soft); letter-spacing: 0.03em; }
        .tf-card-body { padding: 20px 22px; }

        .tf-scan-btn {
          margin-left: auto; display: flex; align-items: center; gap: 6px;
          padding: 7px 12px; border-radius: 999px; border: 1px solid rgba(62,107,214,0.3);
          background: #EAF0FC; color: var(--sapphire); font-size: 11.5px; font-weight: 700;
          cursor: pointer; font-family: 'Inter', sans-serif; transition: all 0.15s;
        }
        .tf-scan-btn:hover { background: #DCE6FA; }

        /* ── Modal camera quét QR ── */
        .tf-scan-overlay {
          position: fixed; inset: 0; background: rgba(10,22,40,0.72); backdrop-filter: blur(6px);
          display: flex; align-items: center; justify-content: center; z-index: 500; padding: 20px;
        }
        .tf-scan-modal {
          width: 100%; max-width: 380px; background: var(--surface); border-radius: 22px;
          padding: 22px; box-shadow: 0 30px 70px rgba(0,0,0,0.4);
        }
        .tf-scan-modal-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
        .tf-scan-modal-title { font-family: 'Source Serif 4', serif; font-size: 17px; font-weight: 600; color: var(--ink); }
        .tf-scan-close-btn {
          width: 32px; height: 32px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface-strong);
          color: var(--ink-soft); display: flex; align-items: center; justify-content: center; cursor: pointer;
        }
        .tf-scan-viewport {
          width: 100%; aspect-ratio: 1 / 1; border-radius: 16px; overflow: hidden;
          background: #0A1628; border: 1px solid var(--line); margin-bottom: 14px;
        }
        .tf-scan-hint { font-size: 12px; color: var(--ink-faint); text-align: center; line-height: 1.5; }

        .tf-scan-divider {
          display: flex; align-items: center; gap: 10px; margin: 16px 0 14px;
          font-size: 11px; font-weight: 700; color: var(--ink-faint); letter-spacing: 0.04em;
          text-transform: uppercase;
        }
        .tf-scan-divider::before, .tf-scan-divider::after {
          content: ''; flex: 1; height: 1px; background: var(--line);
        }

        .tf-upload-btn {
          width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px;
          padding: 12px; border-radius: 13px; border: 1px dashed rgba(62,107,214,0.35);
          background: #EAF0FC; color: var(--sapphire); font-size: 13px; font-weight: 700;
          cursor: pointer; font-family: 'Inter', sans-serif; transition: all 0.15s;
        }
        .tf-upload-btn:hover:not(:disabled) { background: #DCE6FA; border-color: rgba(62,107,214,0.5); }
        .tf-upload-btn:disabled { opacity: 0.7; cursor: not-allowed; }
        .tf-spin { animation: tf-spin-anim 0.9s linear infinite; }
        @keyframes tf-spin-anim { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }

        .tf-label { display: block; font-size: 11px; font-weight: 700; color: var(--ink-faint); letter-spacing: 0.04em; margin-bottom: 8px; }
        .tf-input-wrap { position: relative; }
        .tf-input {
          width: 100%; padding: 13px 42px 13px 15px; background: var(--surface-strong);
          border: 1px solid var(--line); border-radius: 13px; color: var(--ink); font-size: 14px;
          outline: none; font-family: 'Inter', sans-serif; transition: all 0.2s;
        }
        .tf-input::placeholder { color: var(--ink-faint); }
        .tf-input:focus { border-color: var(--sapphire); background: #fff; box-shadow: 0 0 0 3px rgba(62,107,214,0.12); }
        .tf-input.error { border-color: rgba(168,70,46,0.45); background: #FBECE8; }
        .tf-input-icon { position: absolute; right: 14px; top: 50%; transform: translateY(-50%); pointer-events: none; color: var(--ink-faint); }

        .tf-amount-input {
          width: 100%; padding: 16px 16px 6px 16px; background: var(--surface-strong); border: 1px solid var(--line);
          border-radius: 13px; color: var(--ink); font-size: 26px; font-weight: 700;
          font-family: 'Source Serif 4', serif; outline: none; transition: all 0.2s; letter-spacing: -0.01em;
        }
        .tf-amount-input::placeholder { color: #C6CCD8; }
        .tf-amount-input:focus { border-color: var(--sapphire); background: #fff; box-shadow: 0 0 0 3px rgba(62,107,214,0.12); }
        .tf-amount-currency { position: absolute; right: 16px; bottom: 12px; font-size: 11px; font-weight: 700; color: var(--ink-faint); letter-spacing: 0.08em; }
        .tf-amount-display { margin-top: 8px; font-size: 12px; font-family: 'JetBrains Mono', monospace; color: var(--gold-deep); font-weight: 600; min-height: 18px; }

        .tf-quick-amounts { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-top: 12px; }
        .tf-quick-btn {
          background: var(--surface-strong); border: 1px solid var(--line); border-radius: 10px;
          color: var(--ink-soft); font-size: 12px; font-weight: 700; padding: 9px 6px; cursor: pointer;
          text-align: center; transition: all 0.15s; font-family: 'Inter', sans-serif;
        }
        .tf-quick-btn:hover { background: #EAF0FC; border-color: rgba(62,107,214,0.3); color: var(--sapphire); }
        .tf-quick-btn.selected { background: #EAF0FC; border-color: var(--sapphire); color: var(--sapphire); }

        .tf-recipient-box {
          margin-top: 12px; border-radius: 13px; padding: 13px 15px; display: flex; align-items: center;
          gap: 12px; transition: all 0.25s; min-height: 50px;
        }
        .tf-recipient-box.found { background: #EAF3EE; border: 1px solid rgba(47,111,82,0.22); }
        .tf-recipient-box.error { background: #FBECE8; border: 1px solid rgba(168,70,46,0.22); }
        .tf-recipient-box.loading { background: #EAF0FC; border: 1px solid rgba(62,107,214,0.2); }
        .tf-recipient-avatar {
          width: 36px; height: 36px; border-radius: 10px; background: linear-gradient(135deg, var(--success), #4FA97C);
          display: flex; align-items: center; justify-content: center; flex-shrink: 0; color: #fff;
          font-size: 14px; font-weight: 700; font-family: 'Source Serif 4', serif;
        }
        .tf-recipient-sublabel { font-size: 10.5px; color: var(--success); font-weight: 700; margin-bottom: 2px; }
        .tf-recipient-name { font-size: 13.5px; font-weight: 700; color: var(--ink); }

        /* ── Người nhận yêu thích (đã lưu) ── */
        .tf-benef-row { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 4px; }
        .tf-benef-chip {
          display: flex; align-items: center; gap: 7px; flex-shrink: 0; cursor: pointer;
          background: var(--surface-strong); border: 1px solid var(--line); border-radius: 999px;
          padding: 6px 8px 6px 6px; transition: all 0.15s; max-width: 190px;
        }
        .tf-benef-chip:hover { border-color: rgba(62,107,214,0.35); background: #EAF0FC; }
        .tf-benef-chip.selected { border-color: var(--sapphire); background: #EAF0FC; box-shadow: 0 0 0 2px rgba(62,107,214,0.12); }
        .tf-benef-avatar {
          width: 26px; height: 26px; border-radius: 50%; background: linear-gradient(135deg, var(--sapphire), var(--sapphire-light));
          color: #fff; display: flex; align-items: center; justify-content: center; flex-shrink: 0;
          font-size: 12px; font-weight: 700; font-family: 'Source Serif 4', serif;
        }
        .tf-benef-name { font-size: 12.5px; font-weight: 700; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 90px; }
        .tf-benef-rename-input {
          font-size: 12.5px; font-weight: 700; color: var(--ink); border: 1px solid var(--sapphire); border-radius: 6px;
          padding: 2px 5px; width: 90px; outline: none; font-family: 'Inter', sans-serif;
        }
        .tf-benef-actions { display: flex; align-items: center; gap: 2px; margin-left: 2px; }
        .tf-benef-action-btn {
          width: 20px; height: 20px; border-radius: 50%; border: none; background: transparent; color: var(--ink-faint);
          cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 11px; flex-shrink: 0;
        }
        .tf-benef-action-btn:hover { background: rgba(22,35,61,0.08); color: var(--ink); }

        .tf-benef-saved-tag { font-size: 11px; font-weight: 700; color: var(--gold-deep); white-space: nowrap; flex-shrink: 0; }
        .tf-benef-save-link {
          background: none; border: none; color: var(--sapphire); font-size: 12px; font-weight: 700; cursor: pointer;
          white-space: nowrap; flex-shrink: 0; font-family: 'Inter', sans-serif; padding: 4px 2px;
        }
        .tf-benef-save-link:hover { text-decoration: underline; }
        .tf-benef-save-form { display: flex; gap: 6px; margin-top: 8px; align-items: center; }
        .tf-benef-save-input {
          flex: 1; height: 34px; border-radius: 9px; border: 1px solid var(--line); background: var(--surface-strong);
          padding: 0 11px; font-size: 12.5px; outline: none; font-family: 'Inter', sans-serif; color: var(--ink);
        }
        .tf-benef-save-input:focus { border-color: var(--sapphire); background: #fff; }
        .tf-benef-save-confirm, .tf-benef-save-cancel {
          height: 34px; border-radius: 9px; border: none; font-size: 12px; font-weight: 700; cursor: pointer;
          padding: 0 13px; font-family: 'Inter', sans-serif; flex-shrink: 0;
        }
        .tf-benef-save-confirm { background: var(--sapphire); color: #fff; }
        .tf-benef-save-confirm:disabled { background: #D6DAE2; color: #9AA3B2; cursor: not-allowed; }
        .tf-benef-save-cancel { background: var(--surface-strong); color: var(--ink-faint); border: 1px solid var(--line); }

        .tf-submit-btn {
          width: 100%; padding: 16px; border: none; border-radius: 15px;
          background: linear-gradient(135deg, var(--sapphire), var(--sapphire-light));
          color: #fff; font-size: 13.5px; font-weight: 700; letter-spacing: 0.04em; cursor: pointer;
          display: flex; align-items: center; justify-content: center; gap: 10px; transition: all 0.2s;
          font-family: 'Inter', sans-serif; box-shadow: 0 10px 28px rgba(62,107,214,0.32);
          position: relative; overflow: hidden;
        }
        .tf-submit-btn:hover:not(:disabled) { box-shadow: 0 14px 34px rgba(62,107,214,0.42); transform: translateY(-1px); }
        .tf-submit-btn:disabled { background: #D6DAE2; box-shadow: none; cursor: not-allowed; color: #9AA3B2; }
        .tf-submit-shimmer {
          position: absolute; top: 0; left: -100%; width: 60%; height: 100%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.35), transparent);
          animation: shimmer 2.5s infinite;
        }
        @keyframes shimmer { to { left: 200%; } }

        .tf-error-msg {
          background: #FBECE8; border: 1px solid rgba(168,70,46,0.25); border-radius: 14px; padding: 14px 16px;
          display: flex; align-items: flex-start; gap: 10px; margin-bottom: 16px; font-size: 13.5px;
          color: var(--danger); font-weight: 600; animation: fadeIn 0.2s ease;
        }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: none; } }

        /* success */
        .tf-success { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 56px 24px 36px; animation: fadeIn 0.4s ease; }
        .tf-success-ring {
          width: 84px; height: 84px; border-radius: 50%; background: #EAF3EE; border: 2px solid rgba(47,111,82,0.25);
          display: flex; align-items: center; justify-content: center; margin-bottom: 22px;
          animation: scaleIn 0.4s cubic-bezier(.34,1.56,.64,1);
        }
        @keyframes scaleIn { from { transform: scale(0.5); opacity: 0; } to { transform: scale(1); opacity: 1; } }
        .tf-success-title { font-family: 'Source Serif 4', serif; font-size: 24px; font-weight: 600; color: var(--ink); margin-bottom: 8px; }
        .tf-success-sub { font-size: 13px; color: var(--ink-faint); margin-bottom: 28px; }
        .tf-success-balance { background: #EAF3EE; border: 1px solid rgba(47,111,82,0.2); border-radius: 16px; padding: 18px 28px; margin-bottom: 28px; width: 100%; }
        .tf-success-balance-label { font-size: 10.5px; color: var(--success); font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; margin-bottom: 6px; }
        .tf-success-balance-value { font-size: 24px; font-weight: 700; color: var(--success); font-family: 'Source Serif 4', serif; }
        .tf-success-actions { display: flex; gap: 10px; width: 100%; }
        .tf-success-btn-primary {
          flex: 1; padding: 13px; border: none; border-radius: 13px;
          background: linear-gradient(135deg, var(--sapphire), var(--sapphire-light));
          color: #fff; font-size: 13px; font-weight: 700; cursor: pointer; font-family: 'Inter', sans-serif;
          transition: all 0.2s; box-shadow: 0 8px 20px rgba(62,107,214,0.28);
        }
        .tf-success-btn-primary:hover { box-shadow: 0 10px 26px rgba(62,107,214,0.38); transform: translateY(-1px); }
        .tf-success-btn-ghost {
          flex: 1; padding: 13px; border: 1px solid var(--line); border-radius: 13px; background: var(--surface-strong);
          color: var(--ink-soft); font-size: 13px; font-weight: 700; cursor: pointer; font-family: 'Inter', sans-serif;
          transition: all 0.2s;
        }
        .tf-success-btn-ghost:hover { background: #EAECF1; color: var(--ink); }

        .tf-security-note {
          display: flex; align-items: center; gap: 8px; background: var(--surface-strong);
          border: 1px solid var(--line); border-radius: 12px; padding: 11px 14px; font-size: 11.5px;
          color: var(--ink-faint); margin-top: 14px;
        }

        /* ── OTP step ── */
        .tf-otp-wrap { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 44px 24px 36px; animation: fadeIn 0.4s ease; }
        .tf-otp-ring {
          width: 72px; height: 72px; border-radius: 50%; background: #EAF0FC; border: 2px solid rgba(62,107,214,0.25);
          display: flex; align-items: center; justify-content: center; margin-bottom: 20px;
        }
        .tf-otp-title { font-family: 'Source Serif 4', serif; font-size: 21px; font-weight: 600; color: var(--ink); margin-bottom: 8px; }
        .tf-otp-sub { font-size: 13px; color: var(--ink-faint); margin-bottom: 22px; line-height: 1.6; max-width: 380px; }
        .tf-otp-input {
          width: 200px; text-align: center; letter-spacing: 10px; font-weight: 700; font-size: 22px;
          padding: 14px 10px; background: var(--surface-strong); border: 1px solid var(--line);
          border-radius: 13px; color: var(--ink); outline: none; font-family: 'JetBrains Mono', monospace;
          margin-bottom: 16px;
        }
        .tf-otp-input:focus { border-color: var(--sapphire); background: #fff; box-shadow: 0 0 0 3px rgba(62,107,214,0.12); }
        .tf-otp-input.error { border-color: rgba(168,70,46,0.45); background: #FBECE8; }
        .tf-otp-preview-btn {
          display: inline-flex; align-items: center; gap: 7px; padding: 10px 16px; border-radius: 12px;
          background: #EAF0FC; border: 1px solid rgba(62,107,214,0.3); color: var(--sapphire);
          font-size: 12.5px; font-weight: 700; text-decoration: none; margin-bottom: 18px;
        }
        .tf-otp-hint { font-size: 11px; color: var(--ink-faint); line-height: 1.6; margin-bottom: 20px; max-width: 380px; }

        @media (max-width: 900px) {
          .tf-left { display: none; }
          .tf-right { padding: 24px 16px; }
        }
      `}</style>

      <div className="tf-root">

        {/* LEFT PANEL */}
        <div className="tf-left">
          <div className="tf-left-bg" />

          <button className="tf-back-btn" onClick={() => navigate('/dashboard')}>
            <ArrowLeft size={14} /> Quay lại
          </button>

          <div className="tf-brand">
            <div className="tf-brand-tag">YN Bank · Chuyển khoản</div>
            <h1 className="tf-brand-title">
              Gửi tiền<br /><span>nhanh & an toàn</span>
            </h1>
            <p className="tf-brand-sub">
              Chuyển khoản 24/7 trong vòng vài giây.<br />
              Bảo mật đa lớp, xác thực mật khẩu riêng.
            </p>
          </div>

          <div className="tf-steps">
            <div className="tf-steps-label">Tiến trình điền form</div>
            <div className="tf-progress-bar-bg">
              <div className="tf-progress-bar-fill" style={{ width: `${(progress / 4) * 100}%` }} />
            </div>
            <div className="tf-progress-text">
              <span>{progress}</span>/4 thông tin đã điền
            </div>
          </div>

          <div className="tf-info-cards">
            <div className="tf-info-card">
              <div className="tf-info-icon" style={{ background: 'rgba(62,107,214,0.18)', color: '#8FB0F5' }}><ShieldCheck size={16} /></div>
              <div>
                <div className="tf-info-title">Bảo mật tuyệt đối</div>
                <div className="tf-info-desc">Mã hóa TLS 1.3 · Xác thực 2 lớp qua OTP</div>
              </div>
            </div>
            <div className="tf-info-card">
              <div className="tf-info-icon" style={{ background: 'rgba(47,111,82,0.2)', color: '#6FCF97' }}><BadgeCheck size={16} /></div>
              <div>
                <div className="tf-info-title">Xác nhận tên người nhận</div>
                <div className="tf-info-desc">Hệ thống tự tra cứu tên trước khi gửi</div>
              </div>
            </div>
            <div className="tf-info-card">
              <div className="tf-info-icon" style={{ background: 'rgba(149,117,60,0.22)', color: '#E0BD7C' }}><CircleDollarSign size={16} /></div>
              <div>
                <div className="tf-info-title">Hạn mức 500 triệu/ngày</div>
                <div className="tf-info-desc">Giao dịch từ 20 triệu cần xác thực OTP</div>
              </div>
            </div>
          </div>

          <div className="tf-left-footer">
            © 2025 YN Banking Corp.<br />
            Giấy phép NHNN · BIC: YNBKVNVX
          </div>
        </div>

        {/* RIGHT PANEL */}
        <div className="tf-right">
          <div className="tf-form-wrap">

            {step === 2 ? (
              <div className="tf-card">
                <div className="tf-success">
                  <div className="tf-success-ring">
                    <CheckCircle2 size={38} color="#2F6F52" />
                  </div>
                  <div className="tf-success-title">Giao dịch thành công!</div>
                  <div className="tf-success-sub">
                    Tiền đã được chuyển tới tài khoản người nhận
                  </div>
                  <div className="tf-success-balance">
                    <div className="tf-success-balance-label">Số dư còn lại</div>
                    <div className="tf-success-balance-value">{msg}</div>
                  </div>
                  <div className="tf-success-actions">
                    <button className="tf-success-btn-primary" onClick={handleReset}>
                      Chuyển tiền tiếp
                    </button>
                    <button className="tf-success-btn-ghost" onClick={() => navigate('/dashboard')}>
                      Về tổng quan
                    </button>
                  </div>
                </div>
              </div>
            ) : step === 'otp' ? (
              <div className="tf-card">
                <div className="tf-otp-wrap">
                  <div className="tf-otp-ring">
                    <KeyRound size={32} color="#3E6BD6" />
                  </div>
                  <div className="tf-otp-title">Xác thực giao dịch</div>
                  <div className="tf-otp-sub">
                    Đây là giao dịch giá trị lớn, chúng tôi đã gửi mã xác thực (OTP)
                    gồm 6 số về email của bạn. Vui lòng nhập mã để hoàn tất chuyển khoản.
                  </div>

                  {otpPreviewUrl && (
                    <a href={otpPreviewUrl} target="_blank" rel="noreferrer" className="tf-otp-preview-btn">
                      <ExternalLink size={14} /> Xem email vừa gửi (môi trường thử nghiệm)
                    </a>
                  )}

                  <form onSubmit={handleConfirmOtp} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      className={`tf-otp-input${otpError ? ' error' : ''}`}
                      placeholder="••••••"
                      value={otp}
                      onChange={(e) => {
                        setOtp(e.target.value.replace(/[^0-9]/g, ''));
                        if (otpError) setOtpError(false);
                      }}
                      autoFocus
                    />

                    {otpMsg && (
                      <div className="tf-error-msg" style={{ width: '100%', maxWidth: '320px' }}>
                        <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                        {otpMsg}
                      </div>
                    )}

                    <button
                      type="submit"
                      className="tf-submit-btn"
                      disabled={otpLoading || otp.trim().length !== 6}
                      style={{ maxWidth: '320px' }}
                    >
                      {otpLoading ? 'Đang xác thực...' : (
                        <>
                          <ShieldCheck size={16} />
                          XÁC NHẬN OTP
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      className="tf-success-btn-ghost"
                      style={{ marginTop: '10px', maxWidth: '320px', width: '100%' }}
                      onClick={handleReset}
                    >
                      Hủy giao dịch
                    </button>
                  </form>

                  <div className="tf-otp-hint" style={{ marginTop: '18px' }}>
                    * Vì đây là môi trường đồ án/thử nghiệm, email được gửi qua hộp thư
                    giả lập Ethereal — bấm nút "Xem email vừa gửi" phía trên để lấy mã OTP.
                  </div>
                </div>
              </div>
            ) : (
              <>
                {isError && msg && (
                  <div className="tf-error-msg">
                    <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                    {msg}
                  </div>
                )}

                <form onSubmit={handleSubmit} autoComplete="off">

                  {/* CARD 1 - TÀI KHOẢN NHẬN */}
                  <div className="tf-card" style={{ marginBottom: '14px' }}>
                    <div className="tf-card-head">
                      <div className="tf-card-head-icon" style={{ background: '#EAF0FC', color: 'var(--sapphire)' }}>
                        <CreditCard size={15} />
                      </div>
                      <span className="tf-card-head-title">Tài khoản người nhận</span>
                      <button
                        type="button"
                        className="tf-scan-btn"
                        onClick={openScanner}
                      >
                        <Camera size={14} /> Quét mã QR
                      </button>
                    </div>
                    <div className="tf-card-body">
                      {beneficiaries.length > 0 && (
                        <div className="tf-field" style={{ marginBottom: '14px' }}>
                          <label className="tf-label">Người nhận đã lưu</label>
                          <div className="tf-benef-row">
                            {beneficiaries.map((b) => (
                              <div
                                key={b._id}
                                className={`tf-benef-chip${b.accountNumber === trimmedToAccount ? ' selected' : ''}`}
                                onClick={() => selectBeneficiary(b)}
                                role="button"
                                tabIndex={0}
                              >
                                <div className="tf-benef-avatar">
                                  {(b.nickname || b.cachedName)[0]?.toUpperCase()}
                                </div>
                                {editingBeneficiaryId === b._id ? (
                                  <input
                                    className="tf-benef-rename-input"
                                    autoFocus
                                    value={editingBeneficiaryNickname}
                                    placeholder={b.cachedName}
                                    onClick={(e) => e.stopPropagation()}
                                    onChange={(e) => setEditingBeneficiaryNickname(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') { e.preventDefault(); submitRenameBeneficiary(b._id); }
                                      if (e.key === 'Escape') setEditingBeneficiaryId(null);
                                    }}
                                    onBlur={() => submitRenameBeneficiary(b._id)}
                                  />
                                ) : (
                                  <div className="tf-benef-name">{b.nickname || b.cachedName}</div>
                                )}
                                <div className="tf-benef-actions">
                                  <button
                                    type="button"
                                    className="tf-benef-action-btn"
                                    title="Đổi biệt danh"
                                    onClick={(e) => startRenameBeneficiary(b, e)}
                                  >
                                    ✎
                                  </button>
                                  <button
                                    type="button"
                                    className="tf-benef-action-btn"
                                    title="Xóa khỏi danh sách"
                                    onClick={(e) => removeBeneficiary(b._id, e)}
                                  >
                                    <X size={11} />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="tf-field">
                        <label className="tf-label">Số tài khoản</label>
                        <div className="tf-input-wrap">
                          <input
                            className={`tf-input${recipientError ? ' error' : ''}`}
                            name="tf_account"
                            autoComplete="off"
                            placeholder="Nhập số tài khoản hoặc quét mã QR..."
                            value={form.toAccount}
                            onChange={(e) => {
                              setForm({ ...form, toAccount: e.target.value });
                              setShowSaveBeneficiary(false);
                              setBeneficiaryMsg('');
                            }}
                            required
                          />
                          <span className="tf-input-icon"><CreditCard size={16} /></span>
                        </div>

                        {recipientLoading && (
                          <div className="tf-recipient-box loading">
                            <div style={{ fontSize: '13px', color: 'var(--sapphire)', fontWeight: 600 }}>
                              Đang tra cứu thông tin...
                            </div>
                          </div>
                        )}
                        {recipientName && !recipientLoading && (
                          <>
                            <div className="tf-recipient-box found">
                              <div className="tf-recipient-avatar">
                                {recipientName[0]?.toUpperCase()}
                              </div>
                              <div style={{ flex: 1 }}>
                                <div className="tf-recipient-sublabel">Người nhận xác nhận</div>
                                <div className="tf-recipient-name">{recipientName}</div>
                              </div>
                              {isBeneficiarySaved ? (
                                <span className="tf-benef-saved-tag" title="Đã có trong danh sách người nhận đã lưu">
                                  ★ Đã lưu
                                </span>
                              ) : !showSaveBeneficiary ? (
                                <button type="button" className="tf-benef-save-link" onClick={openSaveBeneficiaryForm}>
                                  + Lưu người nhận
                                </button>
                              ) : (
                                <BadgeCheck size={19} color="var(--success)" />
                              )}
                            </div>

                            {showSaveBeneficiary && !isBeneficiarySaved && (
                              <div className="tf-benef-save-form">
                                <input
                                  className="tf-benef-save-input"
                                  autoFocus
                                  placeholder={`Biệt danh (mặc định: ${recipientName})`}
                                  value={beneficiaryNickname}
                                  maxLength={50}
                                  onChange={(e) => setBeneficiaryNickname(e.target.value)}
                                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submitSaveBeneficiary(); } }}
                                />
                                <button
                                  type="button"
                                  className="tf-benef-save-confirm"
                                  disabled={savingBeneficiary}
                                  onClick={submitSaveBeneficiary}
                                >
                                  {savingBeneficiary ? 'Đang lưu...' : 'Lưu'}
                                </button>
                                <button
                                  type="button"
                                  className="tf-benef-save-cancel"
                                  onClick={() => setShowSaveBeneficiary(false)}
                                >
                                  Hủy
                                </button>
                              </div>
                            )}
                            {beneficiaryMsg && (
                              <div style={{ marginTop: '6px', fontSize: '12px', color: 'var(--danger)', fontWeight: 600 }}>
                                {beneficiaryMsg}
                              </div>
                            )}
                          </>
                        )}
                        {recipientError && !recipientLoading && (
                          <div className="tf-recipient-box error">
                            <AlertCircle size={16} color="var(--danger)" style={{ flexShrink: 0 }} />
                            <span style={{ fontSize: '13px', color: 'var(--danger)', fontWeight: 600 }}>{recipientError}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* CARD 2 - SỐ TIỀN */}
                  <div className="tf-card" style={{ marginBottom: '14px' }}>
                    <div className="tf-card-head">
                      <div className="tf-card-head-icon" style={{ background: '#FAF6EC', color: 'var(--gold-deep)' }}>
                        <CircleDollarSign size={15} />
                      </div>
                      <span className="tf-card-head-title">Số tiền giao dịch</span>
                    </div>
                    <div className="tf-card-body">
                      <label className="tf-label">Nhập số tiền</label>
                      <div className="tf-input-wrap">
                        <input
                          type="number"
                          className="tf-amount-input"
                          name="tf_amount"
                          autoComplete="off"
                          min="1000"
                          placeholder="0"
                          value={form.amount}
                          onChange={(e) => setForm({ ...form, amount: e.target.value })}
                          required
                        />
                        <span className="tf-amount-currency">VND</span>
                      </div>
                      <div className="tf-amount-display">
                        {form.amount
                          ? `≈ ${Number(form.amount).toLocaleString('vi-VN')} đồng`
                          : ''}
                      </div>
                      <div className="tf-quick-amounts">
                        {QUICK_AMOUNTS.map((q) => (
                          <button
                            key={q}
                            type="button"
                            className={`tf-quick-btn${Number(form.amount) === q ? ' selected' : ''}`}
                            onClick={() => setForm({ ...form, amount: String(q) })}
                          >
                            {q >= 1e6 ? `${q / 1e6}M` : `${q / 1e3}K`}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* CARD 3 - NỘI DUNG & MẬT KHẨU */}
                  <div className="tf-card" style={{ marginBottom: '16px' }}>
                    <div className="tf-card-head">
                      <div className="tf-card-head-icon" style={{ background: '#EAF3EE', color: 'var(--success)' }}>
                        <Lock size={15} />
                      </div>
                      <span className="tf-card-head-title">Nội dung & Xác thực</span>
                    </div>
                    <div className="tf-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div className="tf-field">
                        <label className="tf-label">Nội dung chuyển khoản</label>
                        <div className="tf-input-wrap">
                          <input
                            className="tf-input"
                            name="tf_desc"
                            autoComplete="off"
                            placeholder="Ví dụ: Thanh toán hóa đơn tháng 6..."
                            value={form.description}
                            onChange={(e) => setForm({ ...form, description: e.target.value })}
                          />
                        </div>
                      </div>
                      <div className="tf-field">
                        <label className="tf-label">Mật khẩu chuyển tiền</label>
                        <div className="tf-input-wrap">
                          <input
                            type="password"
                            className="tf-input"
                            name="tf_pass"
                            autoComplete="new-password"
                            placeholder="Nhập mật khẩu xác thực"
                            value={form.transferPassword}
                            onChange={(e) => setForm({ ...form, transferPassword: e.target.value })}
                            required
                          />
                          <span className="tf-input-icon"><Lock size={16} /></span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* SUBMIT */}
                  <button
                    type="submit"
                    className="tf-submit-btn"
                    disabled={loading || !!recipientError || (form.toAccount && !recipientName)}
                  >
                    {!loading && <div className="tf-submit-shimmer" />}
                    {loading ? (
                      <>Đang xử lý giao dịch...</>
                    ) : (
                      <>
                        <SendHorizonal size={16} />
                        XÁC NHẬN CHUYỂN TIỀN
                        <ArrowRight size={15} />
                      </>
                    )}
                  </button>

                  <div className="tf-security-note">
                    <ShieldCheck size={14} color="var(--ink-faint)" />
                    Giao dịch được mã hóa SSL · Không chia sẻ mật khẩu với bất kỳ ai
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      </div>

      {/* MODAL CAMERA QUÉT MÃ QR */}
      {scannerOpen && (
        <div className="tf-scan-overlay">
          <div className="tf-scan-modal">
            <div className="tf-scan-modal-head">
              <span className="tf-scan-modal-title">Quét mã QR nhận tiền</span>
              <button type="button" className="tf-scan-close-btn" onClick={closeScanner} aria-label="Đóng">
                <X size={16} />
              </button>
            </div>

            <div className="tf-scan-viewport" id={QR_READER_ELEMENT_ID} />

            {scanError && (
              <div className="tf-error-msg" style={{ marginBottom: '12px' }}>
                <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '2px' }} />
                {scanError}
              </div>
            )}

            <div className="tf-scan-hint">
              Đưa mã QR (tạo từ trang "Mã QR của tôi" của người nhận) vào giữa khung hình camera.
            </div>

            <div className="tf-scan-divider">
              <span>hoặc</span>
            </div>

            <button
              type="button"
              className="tf-upload-btn"
              onClick={handleUploadButtonClick}
              disabled={uploadLoading}
            >
              {uploadLoading ? (
                <>
                  <Loader2 size={16} className="tf-spin" /> Đang giải mã ảnh...
                </>
              ) : (
                <>
                  <Upload size={16} /> Tải ảnh mã QR lên
                </>
              )}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleFileSelected}
            />

            {/* Vùng ẩn dành riêng cho html5-qrcode khi giải mã ảnh tải lên */}
            <div id={QR_FILE_READER_ELEMENT_ID} style={{ display: 'none' }} />
          </div>
        </div>
      )}
    </>
  );
}