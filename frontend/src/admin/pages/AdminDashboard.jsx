import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from '../../api/axios';
import {
  Users, Wallet, History, ShieldBan,
  Lock, Unlock, Search, LogOut,
  LayoutDashboard, TrendingUp, ChevronRight,
  FileSpreadsheet, X, Phone, Mail,
  CreditCard, AlertCircle, AlertTriangle, Flame,
  MessageCircle, Send, Trophy, Activity, UserPlus, CheckCircle2,
  ArrowUpCircle, ArrowDownCircle, ShieldCheck, Pin, PinOff,
} from 'lucide-react';
import { getSocket, disconnectSocket } from '../../utils/socket';

/* Ngưỡng để gắn cờ "giao dịch giá trị lớn" cần admin để mắt tới */
const LARGE_TX_THRESHOLD = 20_000_000;

const MONEY_PRESETS = [100000, 500000, 1000000, 5000000, 10000000, 50000000];

// Danh sách hành động dùng cho bộ lọc ở tab "Nhật ký hoạt động" — khớp với
// enum thật trong models/AuditLog.js ở backend.
const AUDIT_ACTION_OPTIONS = [
  { value: 'LOGIN_SUCCESS', label: 'Đăng nhập thành công' },
  { value: 'LOGIN_FAILED', label: 'Đăng nhập thất bại' },
  { value: 'ACCOUNT_LOCKED_BRUTE_FORCE', label: 'Tự động khóa (đăng nhập sai nhiều lần)' },
  { value: 'ADMIN_LOGIN_SUCCESS', label: 'Admin đăng nhập thành công' },
  { value: 'ADMIN_LOGIN_FAILED', label: 'Admin đăng nhập thất bại' },
  { value: 'REGISTER', label: 'Đăng ký tài khoản' },
  { value: 'FORGOT_PASSWORD_REQUEST', label: 'Yêu cầu quên mật khẩu' },
  { value: 'RESET_PASSWORD_SUCCESS', label: 'Đặt lại mật khẩu thành công' },
  { value: 'RESET_PASSWORD_FAILED', label: 'Đặt lại mật khẩu thất bại' },
  { value: 'TRANSFER_SUCCESS', label: 'Chuyển tiền thành công' },
  { value: 'TRANSFER_FAILED', label: 'Chuyển tiền thất bại' },
  { value: 'TRANSFER_OTP_REQUESTED', label: 'Yêu cầu OTP chuyển tiền' },
  { value: 'ADMIN_BLOCK_USER', label: 'Admin khóa tài khoản' },
  { value: 'ADMIN_UNBLOCK_USER', label: 'Admin mở khóa tài khoản' },
  { value: 'ADMIN_DELETE_USER', label: 'Admin xóa tài khoản' },
  { value: 'ADMIN_ADD_MONEY', label: 'Admin nạp tiền' },
  { value: 'ADMIN_SUBTRACT_MONEY', label: 'Admin rút tiền' },
  { value: 'ADMIN_REVIEW_TRANSACTION', label: 'Rà soát giao dịch (bình thường)' },
  { value: 'ADMIN_FLAG_TRANSACTION_SUSPICIOUS', label: 'Đánh dấu giao dịch nghi ngờ' },
  { value: 'ADMIN_VIEW_USERS', label: 'Admin xem danh sách người dùng' },
  { value: 'ADMIN_VIEW_TRANSACTIONS', label: 'Admin xem danh sách giao dịch' },
];

// "1000000" -> "1.000.000" (chỉ hiển thị, giá trị lưu vẫn là số nguyên)
const formatMoneyInput = (raw) => {
  if (!raw) return '';
  return Number(raw).toLocaleString('vi-VN');
};

const fmtCompact = (n) => {
  const v = Number(n) || 0;
  if (v >= 1e9) return (v / 1e9).toFixed(2) + ' tỷ';
  if (v >= 1e6) return (v / 1e6).toFixed(1) + ' tr';
  return v.toLocaleString('vi-VN');
};

const isAdminMessage = (message, userName) => {
  const sender = message?.sender;
  const senderType = sender && typeof sender === 'object'
    ? sender.role || sender.type
    : sender;
  if (senderType) {
    return ['admin', 'ai', 'assistant'].includes(String(senderType).toLowerCase());
  }
  const role = message?.senderRole || message?.role || message?.senderType;
  return ['admin', 'ai', 'assistant'].includes(String(role || '').toLowerCase());
};

const getMessageLabel = (message) => {
  const sender = String(message?.sender || '').toLowerCase();
  if (sender === 'ai' || sender === 'assistant') return 'Trợ lý AI';
  if (sender === 'admin') return message.senderName || 'Admin';
  if (sender === 'user') return message.senderName || 'Người dùng';
  return 'Người dùng';
};

let toastSeq = 0;

export default function AdminDashboard() {
  const navigate = useNavigate();
  const admin = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem('admin'));
    } catch {
      return null;
    }
  }, []);

  const [users, setUsers] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [totalMoney, setTotalMoney] = useState(0);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [loadingTx, setLoadingTx] = useState(true);
  const [search, setSearch] = useState('');
  const [txSearch, setTxSearch] = useState('');
  const [onlyLargeTx, setOnlyLargeTx] = useState(false);
  const [txDateFrom, setTxDateFrom] = useState(''); // yyyy-mm-dd, rỗng = không giới hạn
  const [txDateTo, setTxDateTo] = useState('');
  const [activeTab, setActiveTab] = useState('dashboard');
  // Ghim sidebar mở rộng luôn thay vì chỉ hiện khi hover — nhớ lựa chọn của
  // admin giữa các lần vào lại trang.
  const [sidebarPinned, setSidebarPinned] = useState(() => {
    try {
      return localStorage.getItem('adminSidebarPinned') === '1';
    } catch {
      return false;
    }
  });
  const toggleSidebarPinned = () => {
    setSidebarPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('adminSidebarPinned', next ? '1' : '0');
      } catch {
        // bỏ qua nếu trình duyệt chặn localStorage
      }
      return next;
    });
  };
  const [selectedUser, setSelectedUser] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null); // { type: 'block'|'unblock', user }
  const [actionLoading, setActionLoading] = useState(false);
  const [moneyAction, setMoneyAction] = useState(null); // { type: 'add'|'subtract', user }
  const [moneyAmount, setMoneyAmount] = useState('');
  const [moneyLoading, setMoneyLoading] = useState(false);
  const [moneyError, setMoneyError] = useState('');
  const [toasts, setToasts] = useState([]);
  const [auditLog, setAuditLog] = useState([]);

  // ─── Nhật ký hoạt động THẬT (lấy từ DB qua /admin/audit-logs) — khác với
  // `auditLog` ở trên vốn chỉ là danh sách tạm trong bộ nhớ, mất khi F5 lại
  // trang và không thấy được hành động của các phiên đăng nhập khác. ───
  const [auditLogsFull, setAuditLogsFull] = useState([]);
  const [auditLogsTotal, setAuditLogsTotal] = useState(0);
  const [auditLogsPage, setAuditLogsPage] = useState(1);
  const [auditLogsLoading, setAuditLogsLoading] = useState(false);
  const [auditFilterAction, setAuditFilterAction] = useState('');
  const [auditFilterStatus, setAuditFilterStatus] = useState('');
  const AUDIT_LOGS_PER_PAGE = 20;

  // ─── Phân trang phía client cho các bảng dài ───
  const TABLE_PAGE_SIZE = 15;
  const [usersPage, setUsersPage] = useState(1);
  const [depositPage, setDepositPage] = useState(1);
  const [txPage, setTxPage] = useState(1);
  const [conversations, setConversations] = useState([]);
  const [selectedConv, setSelectedConv] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const [enablingAI, setEnablingAI] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const selectedConvRef = useRef(null);
  const chatBottomRef = useRef(null);

  // Security: chỉ hiện 4 số cuối STK — admin không xem được full
  const maskAccount = (acct) => {
    if (!acct || acct.length < 4) return '******';
    const last4 = acct.slice(-4);
    return `******${last4}`;
  };

  // Trạng thái tài khoản: khóa tay (isBlocked) > tạm khóa tự động (lockedUntil
  // còn hạn, do đăng nhập sai nhiều lần) > đang hoạt động.
  const isTempLocked = (u) => !!u.lockedUntil && new Date(u.lockedUntil).getTime() > Date.now();

  const renderStatusBadge = (u) => {
    if (u.isBlocked) {
      return <span className="badge badge-blocked"><span className="badge-dot" />Đã khóa</span>;
    }
    if (isTempLocked(u)) {
      const remainingMin = Math.ceil((new Date(u.lockedUntil).getTime() - Date.now()) / 60000);
      return (
        <span className="badge badge-large" title={`Tự động khóa do đăng nhập sai ${5} lần liên tiếp — còn khoảng ${remainingMin} phút`}>
          <Lock size={11} /> Tạm khóa ({remainingMin}p)
        </span>
      );
    }
    return <span className="badge badge-active"><span className="badge-dot" />Hoạt động</span>;
  };

  const pushToast = (type, text) => {
    const id = ++toastSeq;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3200);
  };

  const pushAudit = (text) => {
    setAuditLog((prev) => [
      { id: Date.now() + Math.random(), text, time: new Date() },
      ...prev,
    ].slice(0, 20));
  };

  const exportUsersToExcel = () => {
    const data = users.map((u) => ({
      "Họ tên": u.fullName,
      "Email": u.email,
      "Số dư": u.balance,
      "Số tài khoản": u.accountNumber,
      "SĐT": u.phone,
      "Role": u.role,
      "Trạng thái": u.isBlocked ? "Đã khóa" : "Hoạt động"
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Users");
    const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    saveAs(new Blob([buffer]), "DanhSachNguoiDung.xlsx");
    pushToast('success', 'Đã xuất danh sách người dùng ra Excel');
    pushAudit(`Xuất Excel danh sách ${users.length} người dùng`);
  };

  const exportTransactionsToExcel = () => {
    // Xuất đúng tập giao dịch đang hiển thị (đã áp bộ lọc tìm kiếm/khoảng thời
    // gian/giao dịch lớn ở tab Giao dịch), thay vì luôn xuất toàn bộ — để bản
    // Excel khớp với những gì admin đang xem trên màn hình.
    const source = filteredTransactions;
    const hasFilter = Boolean(txSearch || onlyLargeTx || txDateFrom || txDateTo);
    const data = source.map((t) => ({
      "Người gửi": t.fromName || '-',
      "STK gửi": t.fromAccount,
      "Người nhận": t.toName || '-',
      "STK nhận": t.toAccount,
      "Số tiền": Number(t.amount).toLocaleString('vi-VN'),
      "Nội dung": t.description || '-',
      "Thời gian": new Date(t.createdAt).toLocaleString('vi-VN')
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Transactions");
    const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    saveAs(new Blob([buffer]), "SaoKeGiaoDich.xlsx");
    pushToast('success', hasFilter ? `Đã xuất ${source.length} giao dịch theo bộ lọc hiện tại` : 'Đã xuất sao kê giao dịch ra Excel');
    pushAudit(hasFilter
      ? `Xuất sao kê ${source.length} giao dịch (đã áp bộ lọc)`
      : `Xuất sao kê toàn hệ thống (${transactions.length} giao dịch)`);
  };

  const exportUserTransactions = (user) => {
    const userTrans = transactions.filter(
      (t) => t.fromAccount === user.accountNumber || t.toAccount === user.accountNumber
    );
    if (userTrans.length === 0) {
      pushToast('error', `${user.fullName} chưa có giao dịch nào để xuất`);
      return;
    }
    const data = userTrans.map((t) => ({
      "Người gửi": t.fromName || '-',
      "STK gửi": t.fromAccount,
      "Người nhận": t.toName || '-',
      "STK nhận": t.toAccount,
      "Số tiền": Number(t.amount).toLocaleString('vi-VN'),
      "Nội dung": t.description || '-',
      "Thời gian": new Date(t.createdAt).toLocaleString('vi-VN')
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "UserTransactions");
    const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    saveAs(new Blob([buffer]), `SaoKe_${user.fullName}.xlsx`);
    pushToast('success', `Đã xuất sao kê giao dịch của ${user.fullName}`);
    pushAudit(`Xuất sao kê giao dịch của ${user.fullName}`);
  };

  // Xuất báo cáo riêng cho các giao dịch bị đánh dấu NGHI NGỜ trong quá trình
  // rà soát — phục vụ lưu trữ/báo cáo kiểu SAR (Suspicious Activity Report),
  // để admin có bằng chứng tách biệt khỏi sao kê thông thường.
  const exportSuspiciousTransactionsToExcel = () => {
    const suspicious = transactions.filter((t) => t.reviewStatus === 'suspicious');
    if (suspicious.length === 0) {
      pushToast('error', 'Chưa có giao dịch nào bị đánh dấu nghi ngờ để xuất');
      return;
    }
    const data = suspicious.map((t) => ({
      "Người gửi": t.fromName || '-',
      "STK gửi": t.fromAccount,
      "Người nhận": t.toName || '-',
      "STK nhận": t.toAccount,
      "Số tiền": Number(t.amount).toLocaleString('vi-VN'),
      "Nội dung": t.description || '-',
      "Thời gian giao dịch": new Date(t.createdAt).toLocaleString('vi-VN'),
      "Người rà soát": t.reviewedByName || '-',
      "Thời gian rà soát": t.reviewedAt ? new Date(t.reviewedAt).toLocaleString('vi-VN') : '-',
      "Ghi chú rà soát": t.reviewNote || '-'
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "GiaoDichNghiNgo");
    const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const stamp = new Date().toISOString().slice(0, 10);
    saveAs(new Blob([buffer]), `BaoCaoGiaoDichNghiNgo_${stamp}.xlsx`);
    pushToast('success', `Đã xuất báo cáo ${suspicious.length} giao dịch nghi ngờ`);
    pushAudit(`Xuất báo cáo giao dịch nghi ngờ (${suspicious.length} giao dịch)`);
  };

     useEffect(() => {
     fetchUsers();
     fetchTransactions();
     fetchConversations();
     // eslint-disable-next-line react-hooks/exhaustive-deps
   }, []);
  // Kết nối socket 1 lần khi vào trang admin, nhận cập nhật realtime
  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;
    const socket = getSocket(token);
    socket.connect();

    // Xem giải thích chi tiết ở ChatWidget.jsx (frontend người dùng): do
    // React.StrictMode chạy effect này 2 lần ở môi trường dev, sự kiện
    // 'connect' có thể đã bắn xong ở lần mount nháp đầu tiên trước khi
    // listener thật này kịp gắn vào -> đọc thẳng socket.connected để đồng bộ
    // lại đúng trạng thái, tránh bị kẹt mãi ở "Mất kết nối" dù thực ra đã kết nối.
    setSocketConnected(socket.connected);
    socket.on('connect', () => setSocketConnected(true));
    socket.on('disconnect', () => setSocketConnected(false));

    const upsertConversation = (conv) => {
      // Đang mở đúng hội thoại này thì coi như admin đã đọc -> không hiện badge chưa đọc
      const isOpen = selectedConvRef.current && selectedConvRef.current._id === conv._id;
      const next = isOpen ? { ...conv, unreadByAdmin: 0 } : conv;
      if (isOpen) {
        selectedConvRef.current = next;
        setSelectedConv(next); // cập nhật badge "Cần xử lý" / nút "Bật lại AI" theo thời gian thực
      }
      setConversations((prev) => {
        const others = prev.filter((c) => c._id !== conv._id);
        return [next, ...others].sort(
          (a, b) => Number(Boolean(b.needsHuman)) - Number(Boolean(a.needsHuman)) ||
            new Date(b.lastMessageAt) - new Date(a.lastMessageAt)
        );
      });
    };

    socket.on('conversation_updated', upsertConversation);

    socket.on('conversation_needs_human', (conv) => {
      upsertConversation(conv);
      pushToast('error', `Khách hàng ${conv.userName} cần nhân viên hỗ trợ`);
    });

    socket.on('new_message', (msg) => {
      if (!selectedConvRef.current || msg.conversation !== selectedConvRef.current._id) return;
      // Bỏ qua nếu tin đã có (tránh hiện trùng khi vừa tải lịch sử vừa nhận realtime)
      setChatMessages((prev) => (prev.some((m) => m._id === msg._id) ? prev : [...prev, msg]));
      if (msg.sender === 'user') socket.emit('mark_read', { conversationId: msg.conversation });
    });

    // Sau khi mất kết nối và kết nối lại, server đã xoá socket khỏi các phòng -> vào lại
    socket.on('connect', () => {
      if (selectedConvRef.current) socket.emit('join_conversation', selectedConvRef.current._id);
    });

    return () => {
      socket.off('connect');
      socket.off('disconnect');
      socket.off('conversation_updated');
      socket.off('conversation_needs_human');
      socket.off('new_message');
    };
  }, []);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // Tải nhật ký hoạt động thật khi vào tab, đổi trang, hoặc đổi bộ lọc
  useEffect(() => {
    if (activeTab === 'auditlog') fetchAuditLogsFull(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, auditFilterAction, auditFilterStatus]);

  // Quay về trang 1 mỗi khi đổi từ khóa tìm kiếm / bộ lọc — tránh trường hợp
  // đang ở trang 5 rồi lọc còn 2 dòng, hiện trang trống vô lý.
  useEffect(() => { setUsersPage(1); setDepositPage(1); }, [search]);
  useEffect(() => { setTxPage(1); }, [txSearch, onlyLargeTx, txDateFrom, txDateTo]);

  const fetchConversations = async () => {
    try {
      const res = await axios.get('/admin/chat/conversations');
      setConversations(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const openConversation = async (conv) => {
    setSelectedConv(conv);
    selectedConvRef.current = conv;
    try {
      const res = await axios.get(`/admin/chat/conversations/${conv._id}/messages`);
      setChatMessages(res.data);

      const socket = getSocket();
      socket.emit('join_conversation', conv._id);

      await axios.patch(`/admin/chat/conversations/${conv._id}/read`);
      setConversations((prev) =>
        prev.map((c) => (c._id === conv._id ? { ...c, unreadByAdmin: 0 } : c))
      );
    } catch (err) {
      console.error(err);
      pushToast('error', 'Không thể tải hội thoại này');
    }
  };

  const sendAdminMessage = () => {
    const content = chatText.trim();
    if (!content || !selectedConv || sendingChat) return;
    setSendingChat(true);
    const socket = getSocket();
    socket.emit('send_message', { conversationId: selectedConv._id, content }, (ack) => {
      setSendingChat(false);
      // Trước đây xóa ô nhập ngay bất kể kết quả — nếu gửi thất bại (mất kết
      // nối, tin nhắn quá dài...), admin mất trắng nội dung vừa gõ chỉ với 1
      // dòng toast thoáng qua. Giờ khôi phục lại nội dung vào ô nhập khi thất bại.
      if (!ack?.ok) {
        setChatText(content);
        pushToast('error', ack?.error || 'Gửi tin nhắn thất bại');
      }
    });
    setChatText('');
  };

  const enableAI = async () => {
    if (!selectedConv || enablingAI) return;
    setEnablingAI(true);
    try {
      const res = await axios.patch(`/admin/chat/conversations/${selectedConv._id}/enable-ai`);
      setSelectedConv(res.data);
      selectedConvRef.current = res.data;
      setConversations((prev) => prev.map((c) => (c._id === res.data._id ? res.data : c)));
      pushToast('success', 'Đã trả hội thoại về cho trợ lý AI');
    } catch (err) {
      console.error(err);
      pushToast('error', 'Không thể bật lại AI cho hội thoại này');
    } finally {
      setEnablingAI(false);
    }
  };

  const fetchUsers = async () => {
    setLoadingUsers(true);
    try {
      const res = await axios.get('/admin/users');
      setUsers(res.data);
      let total = 0;
      res.data.forEach((u) => { total += u.balance || 0; });
      setTotalMoney(total);
    } catch (err) {
      console.error(err);
      pushToast('error', 'Không thể tải danh sách người dùng');
    } finally {
      setLoadingUsers(false);
    }
  };

  const fetchTransactions = async () => {
    setLoadingTx(true);
    try {
      const res = await axios.get('/admin/transactions');
      setTransactions(res.data);
    } catch (err) {
      console.error(err);
      pushToast('error', 'Không thể tải lịch sử giao dịch');
    } finally {
      setLoadingTx(false);
    }
  };

  const fetchAuditLogsFull = async (page = 1) => {
    setAuditLogsLoading(true);
    try {
      const params = { page, limit: AUDIT_LOGS_PER_PAGE };
      if (auditFilterAction) params.action = auditFilterAction;
      if (auditFilterStatus) params.status = auditFilterStatus;

      const res = await axios.get('/admin/audit-logs', { params });
      setAuditLogsFull(res.data.logs);
      setAuditLogsTotal(res.data.total);
      setAuditLogsPage(res.data.page);
    } catch (err) {
      console.error(err);
      pushToast('error', 'Không thể tải nhật ký hoạt động');
    } finally {
      setAuditLogsLoading(false);
    }
  };

  const requestBlock = (user) => setConfirmAction({ type: 'block', user });
  const requestUnblock = (user) => setConfirmAction({ type: 'unblock', user });

  const runConfirmedAction = async () => {
    if (!confirmAction) return;
    const { type, user } = confirmAction;
    setActionLoading(true);
    try {
      if (type === 'block') {
        await axios.put(`/admin/block/${user._id}`);
        pushToast('success', `Đã khóa tài khoản của ${user.fullName}`);
        pushAudit(`Khóa tài khoản của ${user.fullName}`);
      } else {
        await axios.put(`/admin/unblock/${user._id}`);
        pushToast('success', `Đã mở khóa tài khoản của ${user.fullName}`);
        pushAudit(`Mở khóa tài khoản của ${user.fullName}`);
      }
      await fetchUsers();
      setShowModal(false);
    } catch (err) {
      console.error(err);
      pushToast('error', 'Thao tác thất bại, vui lòng thử lại');
    } finally {
      setActionLoading(false);
      setConfirmAction(null);
    }
  };

  const requestAddMoney = (user) => { setMoneyAction({ type: 'add', user }); setMoneyAmount(''); setMoneyError(''); };
  const requestSubtractMoney = (user) => { setMoneyAction({ type: 'subtract', user }); setMoneyAmount(''); setMoneyError(''); };

  const handleMoneyAmountChange = (e) => {
    const digitsOnly = e.target.value.replace(/\D/g, '');
    setMoneyAmount(digitsOnly.slice(0, 9)); // tối đa 999.999.999 ₫
    if (moneyError) setMoneyError('');
  };

  const moneyNumericAmount = moneyAmount ? parseInt(moneyAmount, 10) : 0;
  const moneyIsAdd = moneyAction?.type === 'add';
  const moneyCurrentBalance = moneyAction ? Number(moneyAction.user.balance || 0) : 0;
  const moneyIsValid =
    moneyNumericAmount > 0 &&
    (moneyIsAdd || moneyNumericAmount <= moneyCurrentBalance) &&
    moneyNumericAmount <= 500000000;
  const moneyProjectedBalance = moneyIsAdd
    ? moneyCurrentBalance + moneyNumericAmount
    : moneyCurrentBalance - moneyNumericAmount;

  const runMoneyAction = async () => {
    if (!moneyAction) return;
    const { type, user } = moneyAction;
    const amount = moneyNumericAmount;

    if (!amount || amount <= 0) {
      setMoneyError('Vui lòng nhập số tiền hợp lệ');
      return;
    }
    if (amount > 500000000) {
      setMoneyError('Tối đa 500.000.000 ₫ mỗi lần');
      return;
    }
    if (type === 'subtract' && amount > moneyCurrentBalance) {
      setMoneyError('Số dư tài khoản không đủ để rút số tiền này');
      return;
    }

    setMoneyLoading(true);
    setMoneyError('');
    try {
      const url = type === 'add'
        ? `/admin/add-money/${user._id}`
        : `/admin/subtract-money/${user._id}`;

      const res = await axios.put(url, { amount });

      pushToast('success', type === 'add'
        ? `Đã nạp ${amount.toLocaleString('vi-VN')} ₫ vào tài khoản ${user.fullName}`
        : `Đã rút ${amount.toLocaleString('vi-VN')} ₫ khỏi tài khoản ${user.fullName}`);
      pushAudit(type === 'add'
        ? `Nạp ${amount.toLocaleString('vi-VN')} ₫ vào tài khoản của ${user.fullName}`
        : `Rút ${amount.toLocaleString('vi-VN')} ₫ khỏi tài khoản của ${user.fullName}`);

      // Cập nhật lại số dư hiển thị ngay trong modal chi tiết (nếu đang mở đúng user này)
      setSelectedUser((prev) => (prev && prev._id === user._id ? { ...prev, balance: res.data.balance } : prev));

      await fetchUsers();
      await fetchTransactions();
      setMoneyAction(null);
    } catch (err) {
      setMoneyError(err.response?.data?.msg || 'Thao tác thất bại, vui lòng thử lại');
    } finally {
      setMoneyLoading(false);
    }
  };

  const [reviewingTxId, setReviewingTxId] = useState(null);
  const [reviewNoteTx, setReviewNoteTx] = useState(null); // giao dịch đang xem chi tiết / xác nhận rà soát
  const [reviewNoteText, setReviewNoteText] = useState('');

  const openReviewModal = (tx) => {
    setReviewNoteTx(tx);
    setReviewNoteText(tx.reviewNote || '');
  };

  // status: 'normal' (bình thường) hoặc 'suspicious' (nghi ngờ gian lận/rửa tiền)
  const markTransactionReviewed = async (tx, status) => {
    setReviewingTxId(tx._id);
    try {
      const res = await axios.put(`/admin/transactions/${tx._id}/review`, {
        status,
        note: reviewNoteText,
      });
      setTransactions((prev) => prev.map((t) => (
        t._id === tx._id
          ? {
              ...t,
              reviewedByAdmin: res.data.reviewedByAdmin,
              reviewedAt: res.data.reviewedAt,
              reviewedByName: res.data.reviewedByName,
              reviewStatus: res.data.reviewStatus,
              reviewNote: res.data.reviewNote,
            }
          : t
      )));
      pushToast(
        status === 'suspicious' ? 'error' : 'success',
        status === 'suspicious'
          ? `Đã đánh dấu NGHI NGỜ giao dịch ${Number(tx.amount).toLocaleString('vi-VN')} ₫`
          : `Đã xác nhận giao dịch ${Number(tx.amount).toLocaleString('vi-VN')} ₫ bình thường`
      );
      pushAudit(
        status === 'suspicious'
          ? `Đánh dấu NGHI NGỜ giao dịch ${Number(tx.amount).toLocaleString('vi-VN')} ₫ (${tx.fromName || '—'} → ${tx.toName || '—'})`
          : `Rà soát giao dịch ${Number(tx.amount).toLocaleString('vi-VN')} ₫ (${tx.fromName || '—'} → ${tx.toName || '—'})`
      );
      // Nếu đánh dấu nghi ngờ, giữ modal mở để admin thấy ngay nút khóa tài
      // khoản người gửi; nếu bình thường thì đóng lại luôn.
      if (status !== 'suspicious') setReviewNoteTx(null);
      else setReviewNoteTx((prev) => (prev ? { ...prev, reviewedByAdmin: true, reviewStatus: 'suspicious', reviewNote: reviewNoteText } : prev));
    } catch (err) {
      pushToast('error', 'Không thể lưu kết quả rà soát, vui lòng thử lại');
    } finally {
      setReviewingTxId(null);
    }
  };

  // Khóa nhanh tài khoản người gửi ngay từ modal rà soát, không cần qua tab Người dùng
  const blockSenderFromReview = (tx) => {
    if (!tx.fromUserId) {
      pushToast('error', 'Giao dịch này không có tài khoản người gửi trong hệ thống để khóa (VD: SYSTEM)');
      return;
    }
    setReviewNoteTx(null);
    requestBlock({ _id: tx.fromUserId, fullName: tx.fromName, isBlocked: false });
  };

  const logoutAdmin = () => {
    disconnectSocket(); // ngắt hẳn socket hiện tại, tránh phiên đăng nhập tiếp theo (dù là ai) bị dính danh tính cũ
    localStorage.removeItem('admin');
    localStorage.removeItem('token');
    navigate('/admin/login');
  };

  const filteredUsers = users.filter((u) =>
    u.fullName?.toLowerCase().includes(search.toLowerCase()) ||
    u.email?.toLowerCase().includes(search.toLowerCase())
  );

  const blockedCount = users.filter(u => u.isBlocked).length;
  const needsHumanCount = useMemo(
    () => conversations.filter((c) => c.needsHuman).length,
    [conversations]
  );

  // Chỉ tính các giao dịch lớn CHƯA được admin rà soát — để banner cảnh báo
  // giảm dần và biến mất khi admin đã xử lý hết, thay vì đứng yên mãi mãi.
  const largeTransactions = useMemo(
    () => transactions.filter((t) => Number(t.amount) >= LARGE_TX_THRESHOLD && !t.reviewedByAdmin),
    [transactions]
  );

  // Giao dịch đã bị đánh dấu NGHI NGỜ — khác với "cần rà soát": mục này KHÔNG
  // tự biến mất sau khi rà soát, vì bản thân kết luận rà soát chính là "nghi
  // ngờ", cần admin tiếp tục theo dõi/xử lý (khóa tài khoản, xác minh thêm...).
  const suspiciousTransactions = useMemo(
    () => transactions.filter((t) => t.reviewStatus === 'suspicious'),
    [transactions]
  );

  const filteredTransactions = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    // Mốc "đến ngày" được tính đến hết 23:59:59 của ngày đó để người dùng
    // không bị mất giao dịch xảy ra trong chính ngày kết thúc.
    const fromTs = txDateFrom ? new Date(`${txDateFrom}T00:00:00`).getTime() : null;
    const toTs = txDateTo ? new Date(`${txDateTo}T23:59:59.999`).getTime() : null;
    return transactions.filter((t) => {
      if (onlyLargeTx && Number(t.amount) < LARGE_TX_THRESHOLD) return false;
      const ts = new Date(t.createdAt).getTime();
      if (fromTs !== null && ts < fromTs) return false;
      if (toTs !== null && ts > toTs) return false;
      if (!q) return true;
      return (
        t.fromName?.toLowerCase().includes(q) ||
        t.toName?.toLowerCase().includes(q) ||
        t.fromAccount?.toLowerCase().includes(q) ||
        t.toAccount?.toLowerCase().includes(q)
      );
    });
  }, [transactions, txSearch, onlyLargeTx, txDateFrom, txDateTo]);

  // Danh sách người dùng (không tính admin) dùng cho tab Nạp/rút tiền
  const depositTabUsers = useMemo(
    () => filteredUsers.filter((u) => u.role !== 'admin'),
    [filteredUsers]
  );

  // Cắt trang cho các bảng dài — tránh render hàng nghìn dòng cùng lúc
  const pagedUsers = useMemo(
    () => filteredUsers.slice((usersPage - 1) * TABLE_PAGE_SIZE, usersPage * TABLE_PAGE_SIZE),
    [filteredUsers, usersPage]
  );
  const pagedDepositUsers = useMemo(
    () => depositTabUsers.slice((depositPage - 1) * TABLE_PAGE_SIZE, depositPage * TABLE_PAGE_SIZE),
    [depositTabUsers, depositPage]
  );
  const pagedTransactions = useMemo(
    () => filteredTransactions.slice((txPage - 1) * TABLE_PAGE_SIZE, txPage * TABLE_PAGE_SIZE),
    [filteredTransactions, txPage]
  );

  // Khối lượng giao dịch 7 ngày gần nhất — cho admin thấy nhịp hoạt động của hệ thống
  const last7DaysVolume = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      days.push(d);
    }
    return days.map((day) => {
      const next = new Date(day);
      next.setDate(next.getDate() + 1);
      const dayTx = transactions.filter((t) => {
        const c = new Date(t.createdAt);
        return c >= day && c < next;
      });
      return {
        label: day.toLocaleDateString('vi-VN', { weekday: 'short' }),
        count: dayTx.length,
        volume: dayTx.reduce((s, t) => s + Number(t.amount || 0), 0),
      };
    });
  }, [transactions]);

  // Người dùng mới đăng ký mỗi ngày trong 7 ngày gần nhất
  const last7DaysNewUsers = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      days.push(d);
    }
    return days.map((day) => {
      const next = new Date(day);
      next.setDate(next.getDate() + 1);
      const count = users.filter((u) => {
        if (!u.createdAt) return false;
        const c = new Date(u.createdAt);
        return c >= day && c < next;
      }).length;
      return { label: day.toLocaleDateString('vi-VN', { weekday: 'short' }), count };
    });
  }, [users]);

  // Số liệu bổ sung cho các thẻ thống kê
  const txToday = useMemo(() => {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    return transactions.filter((t) => new Date(t.createdAt) >= start).length;
  }, [transactions]);

  const newUsersThisWeek = useMemo(() => last7DaysNewUsers.reduce((s, d) => s + d.count, 0), [last7DaysNewUsers]);

  const avgBalance = users.length ? Math.round(totalMoney / users.length) : 0;
  const activeRatio = users.length ? Math.round(((users.length - blockedCount) / users.length) * 100) : 100;

  const avgTxAmount = useMemo(() => {
    if (!transactions.length) return 0;
    const sum = transactions.reduce((s, t) => s + Number(t.amount || 0), 0);
    return Math.round(sum / transactions.length);
  }, [transactions]);

  // Top 5 người dùng có số dư cao nhất
  const topBalanceUsers = useMemo(
    () => [...users].filter(u => u.role !== 'admin').sort((a, b) => (b.balance || 0) - (a.balance || 0)).slice(0, 5),
    [users]
  );

  // Top 5 người dùng giao dịch nhiều nhất (theo số lượng giao dịch)
  const mostActiveUsers = useMemo(() => {
    const countByAccount = {};
    transactions.forEach((t) => {
      if (t.fromAccount) countByAccount[t.fromAccount] = (countByAccount[t.fromAccount] || 0) + 1;
      if (t.toAccount) countByAccount[t.toAccount] = (countByAccount[t.toAccount] || 0) + 1;
    });
    return users
      .map((u) => ({ ...u, txCount: countByAccount[u.accountNumber] || 0 }))
      .filter((u) => u.txCount > 0)
      .sort((a, b) => b.txCount - a.txCount)
      .slice(0, 5);
  }, [users, transactions]);

  const now = new Date();
  const timeStr = now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString('vi-VN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,500;8..60,600;8..60,700&family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap');

        * { box-sizing: border-box; margin: 0; padding: 0; }

        /* Biến màu được khai báo ở :root (toàn cục) thay vì chỉ trong .admin-root,
           vì các modal (chi tiết tài khoản, xác nhận khóa, nạp/rút tiền...) được
           render ra NGOÀI thẻ div.admin-root trong cây DOM — nếu biến chỉ khai
           báo trong .admin-root thì modal sẽ không "thấy" được var(--success),
           var(--danger)... khiến nút bị mất màu nền / chữ trắng trên nền trắng
           (nhìn như nút bị trống, không rõ chữ). */
        :root {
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
        }

        .admin-root {
          min-height: 100vh;
          background: var(--bg);
          color: var(--ink);
          display: flex;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          overflow: hidden;
        }
        .mono-admin { font-family: 'JetBrains Mono', monospace; }
        .serif-admin { font-family: 'Source Serif 4', serif; }

        .sidebar-pin-btn {
          position: absolute; top: 20px; right: 10px; width: 26px; height: 26px; border-radius: 8px;
          display: flex; align-items: center; justify-content: center; border: none; cursor: pointer;
          background: rgba(255,255,255,0.06); color: rgba(243,245,249,0.5); opacity: 0; transition: all 0.2s;
        }
        .sidebar:hover .sidebar-pin-btn, .sidebar.pinned .sidebar-pin-btn { opacity: 1; }
        .sidebar-pin-btn:hover { background: rgba(255,255,255,0.14); color: rgba(243,245,249,0.9); }
        .sidebar.pinned .sidebar-pin-btn { color: var(--gold); background: rgba(149,117,60,0.22); }

        /* ── SIDEBAR — kept as the one bold, dark accent ── */
        .sidebar {
          width: 72px;
          background: linear-gradient(165deg, #0F2242 0%, #17335F 55%, #0A1526 100%);
          border-right: 1px solid rgba(149,117,60,0.22);
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 24px 0;
          gap: 8px;
          transition: width 0.3s cubic-bezier(.4,0,.2,1);
          overflow: hidden;
          position: relative;
          z-index: 10;
        }
        .sidebar:hover, .sidebar.pinned { width: 240px; }
        .sidebar-logo {
          width: 44px; height: 44px; min-width: 44px; border-radius: 12px;
          background: linear-gradient(135deg, var(--gold), var(--gold-deep));
          display: flex; align-items: center; justify-content: center;
          font-weight: 800; font-size: 16px; letter-spacing: 1px; color: #fff;
          margin-bottom: 24px; box-shadow: 0 4px 20px rgba(122,95,47,0.35); flex-shrink: 0;
        }
        .logo-text {
          white-space: nowrap; overflow: hidden; width: 0; opacity: 0; transition: all 0.25s;
          font-size: 13px; font-weight: 700; color: var(--gold); letter-spacing: 2px;
        }
        .sidebar:hover .logo-text, .sidebar.pinned .logo-text { width: 120px; opacity: 1; margin-left: 10px; }

        .nav-item {
          width: 44px; height: 44px; border-radius: 12px; display: flex; align-items: center;
          cursor: pointer; transition: all 0.2s; padding: 0 12px; white-space: nowrap;
          overflow: hidden; position: relative; flex-shrink: 0; border: none; background: transparent;
          font-family: inherit; color: inherit; text-align: left;
        }
        .sidebar:hover .nav-item, .sidebar.pinned .nav-item { width: 208px; padding: 0 14px; }
        .nav-item:hover { background: rgba(255,255,255,0.08); }
        .nav-item.active { background: rgba(149,117,60,0.22); box-shadow: inset 3px 0 0 var(--gold); }
        .nav-item.active svg { color: var(--gold); }
        .nav-item svg { flex-shrink: 0; color: rgba(243,245,249,0.4); transition: color 0.2s; }
        .nav-item:hover svg { color: rgba(243,245,249,0.75); }
        .nav-label {
          font-size: 13.5px; font-weight: 500; color: rgba(243,245,249,0.6); width: 0; opacity: 0;
          overflow: hidden; transition: all 0.25s; display: inline-flex; align-items: center;
        }
        .nav-item.active .nav-label { color: var(--gold); font-weight: 700; }
        .sidebar:hover .nav-label, .sidebar.pinned .nav-label { width: auto; opacity: 1; margin-left: 12px; }

        .sidebar-bottom { margin-top: auto; width: 100%; display: flex; flex-direction: column; align-items: center; padding: 0 14px; gap: 8px; }
        .logout-item {
          width: 44px; height: 44px; border-radius: 12px; display: flex; align-items: center; cursor: pointer;
          padding: 0 12px; transition: all 0.2s; white-space: nowrap; overflow: hidden; border: none;
          background: transparent; color: #E8927C; flex-shrink: 0; font-family: inherit;
        }
        .logout-item:hover { background: rgba(232,146,124,0.15); }
        .sidebar:hover .logout-item, .sidebar.pinned .logout-item { width: 208px; padding: 0 14px; }
        .logout-label {
          font-size: 13.5px; font-weight: 500; color: #E8927C; width: 0; opacity: 0; overflow: hidden;
          transition: all 0.25s; margin-left: 12px;
        }
        .sidebar:hover .logout-label, .sidebar.pinned .logout-label { width: auto; opacity: 1; }

        /* ── MAIN ── */
        .main-content { flex: 1; overflow-y: auto; overflow-x: hidden; display: flex; flex-direction: column; }

        /* ── TOP BAR ── */
        .topbar {
          height: 68px; min-height: 68px; background: var(--surface); border-bottom: 1px solid var(--line);
          display: flex; align-items: center; justify-content: space-between; padding: 0 32px;
          position: sticky; top: 0; z-index: 5;
        }
        .topbar-left h1 { font-family: 'Source Serif 4', serif; font-size: 19px; font-weight: 600; color: var(--ink); letter-spacing: -0.01em; }
        .topbar-left p { font-size: 11.5px; color: var(--ink-faint); margin-top: 2px; font-family: 'JetBrains Mono', monospace; }
        .topbar-right { display: flex; align-items: center; gap: 20px; }
        .live-badge { display: flex; align-items: center; gap: 7px; font-size: 11px; color: var(--success); font-weight: 700; letter-spacing: 0.05em; font-family: 'JetBrains Mono', monospace; }
        .live-dot { width: 7px; height: 7px; border-radius: 50%; background: var(--success); animation: pulse-green 2s infinite; }
        @keyframes pulse-green { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.5; transform: scale(0.85); } }
        .admin-chip { display: flex; align-items: center; gap: 10px; background: var(--surface-strong); border: 1px solid var(--line); border-radius: 12px; padding: 6px 12px 6px 8px; }
        .admin-avatar {
          width: 30px; height: 30px; border-radius: 9px; background: linear-gradient(135deg, var(--gold), var(--gold-deep));
          display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; color: #fff;
        }
        .admin-info-name { font-size: 12.5px; font-weight: 700; color: var(--ink); }
        .admin-info-role { font-size: 10.5px; color: var(--gold-deep); font-weight: 600; }

        /* ── PAGE BODY ── */
        .page-body { padding: 28px 32px; flex: 1; }

        /* ── STAT CARDS ── */
        .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 22px; }
        @media (max-width: 1200px) { .stats-grid { grid-template-columns: repeat(2, 1fr); } }
        .stat-card {
          background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 22px 24px;
          position: relative; overflow: hidden; transition: border-color 0.2s, transform 0.2s; cursor: default;
          box-shadow: 0 1px 3px rgba(22,35,61,0.04);
        }
        .stat-card:hover { border-color: rgba(62,107,214,0.25); transform: translateY(-2px); }
        .stat-card::before { content: ''; position: absolute; top: 0; left: 0; right: 0; height: 3px; border-radius: 18px 18px 0 0; }
        .stat-card.blue::before { background: linear-gradient(90deg, var(--sapphire), var(--sapphire-light)); }
        .stat-card.green::before { background: linear-gradient(90deg, var(--success), #4FA97C); }
        .stat-card.amber::before { background: linear-gradient(90deg, var(--gold-deep), var(--gold)); }
        .stat-card.red::before { background: linear-gradient(90deg, var(--danger), #C97A5C); }

        .stat-icon-wrap { width: 40px; height: 40px; border-radius: 12px; display: flex; align-items: center; justify-content: center; margin-bottom: 14px; }
        .stat-icon-wrap.blue { background: #EAF0FC; color: var(--sapphire); }
        .stat-icon-wrap.green { background: #EAF3EE; color: var(--success); }
        .stat-icon-wrap.amber { background: #FAF6EC; color: var(--gold-deep); }
        .stat-icon-wrap.red { background: #FBECE8; color: var(--danger); }

        .stat-value { font-family: 'Source Serif 4', serif; font-size: 25px; font-weight: 700; color: var(--ink); line-height: 1; margin-bottom: 6px; letter-spacing: -0.01em; }
        .stat-label { font-size: 12px; color: var(--ink-faint); font-weight: 600; letter-spacing: 0.02em; }
        .stat-sub { font-size: 11px; color: var(--ink-faint); margin-top: 6px; font-weight: 600; }
        .stat-card-watermark { position: absolute; right: -8px; bottom: -10px; opacity: 0.06; pointer-events: none; }
        .stat-card.ring-card { display: flex; align-items: center; gap: 16px; }
        .stat-card.ring-card .stat-icon-wrap { margin-bottom: 0; }

        /* ── CHARTS ROW ── */
        .charts-row { display: grid; grid-template-columns: 1.4fr 1fr; gap: 16px; margin-bottom: 20px; }
        @media (max-width: 1100px) { .charts-row { grid-template-columns: 1fr; } }
        .donut-legend { display: flex; flex-direction: column; gap: 10px; margin-top: 6px; }
        .donut-legend-row { display: flex; align-items: center; gap: 8px; font-size: 12.5px; color: var(--ink-soft); }
        .donut-legend-dot { width: 9px; height: 9px; border-radius: 3px; flex-shrink: 0; }
        .donut-legend-row b { color: var(--ink); margin-left: auto; font-family: 'JetBrains Mono', monospace; }

        /* ── LEADERBOARDS ── */
        .leaderboard-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 20px; }
        @media (max-width: 1000px) { .leaderboard-grid { grid-template-columns: 1fr; } }
        .lb-row { display: flex; align-items: center; gap: 12px; padding: 12px 20px; border-bottom: 1px solid var(--line); }
        .lb-row:last-child { border-bottom: none; }
        .lb-rank { width: 26px; height: 26px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800; flex-shrink: 0; font-family: 'JetBrains Mono', monospace; background: var(--surface-strong); color: var(--ink-faint); }
        .lb-rank.gold { background: #FAF6EC; color: var(--gold-deep); }
        .lb-rank.silver { background: #F0F2F6; color: #6B7688; }
        .lb-rank.bronze { background: #FBECE8; color: #B0724F; }
        .lb-name { font-size: 13px; font-weight: 700; color: var(--ink); }
        .lb-sub { font-size: 11px; color: var(--ink-faint); margin-top: 1px; font-family: 'JetBrains Mono', monospace; }
        .lb-value { margin-left: auto; text-align: right; font-size: 13px; font-weight: 700; }

        /* ── AUDIT LOG ── */
        .audit-row { display: flex; align-items: flex-start; gap: 10px; padding: 11px 20px; border-bottom: 1px solid var(--line); }
        .audit-row:last-child { border-bottom: none; }
        .audit-icon { width: 26px; height: 26px; border-radius: 8px; background: #EAF0FC; color: var(--sapphire); display: flex; align-items: center; justify-content: center; flex-shrink: 0; margin-top: 1px; }
        .audit-text { font-size: 12.5px; color: var(--ink); line-height: 1.4; }
        .audit-time { font-size: 10.5px; color: var(--ink-faint); margin-top: 2px; font-family: 'JetBrains Mono', monospace; }

        /* ── SECTION HEADER ── */
        .section-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; flex-wrap: wrap; gap: 10px; }
        .section-title { font-size: 15px; font-weight: 700; color: var(--ink); display: flex; align-items: center; gap: 10px; }
        .section-title-bar { width: 3px; height: 16px; background: var(--sapphire); border-radius: 2px; }
        .section-count { font-size: 11px; background: #EAF0FC; color: var(--sapphire); border: 1px solid rgba(62,107,214,0.25); border-radius: 20px; padding: 2px 8px; font-weight: 700; font-family: 'JetBrains Mono', monospace; }

        /* ── SEARCH BAR ── */
        .search-wrap {
          background: var(--surface-strong); border: 1px solid var(--line); border-radius: 12px; padding: 0 8px 0 16px;
          display: flex; align-items: center; gap: 10px; height: 42px; min-width: 240px; transition: border-color 0.2s;
        }
        .search-wrap:focus-within { border-color: var(--sapphire); background: #fff; box-shadow: 0 0 0 3px rgba(62,107,214,0.1); }
        .search-wrap input { background: transparent; border: none; outline: none; color: var(--ink); font-size: 13.5px; font-family: 'Inter', sans-serif; width: 190px; }
        .search-wrap input::placeholder { color: var(--ink-faint); }
        .search-wrap svg { color: var(--ink-faint); flex-shrink: 0; }
        .search-clear { border: none; background: rgba(22,35,61,0.06); color: var(--ink-faint); width: 20px; height: 20px; border-radius: 50%; display: flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; }
        .search-clear:hover { background: rgba(22,35,61,0.12); color: var(--ink); }

        .toggle-chip {
          display: inline-flex; align-items: center; gap: 7px; height: 42px; padding: 0 14px; border-radius: 12px;
          font-size: 12.5px; font-weight: 700; cursor: pointer; user-select: none; transition: all 0.15s;
          background: var(--surface-strong); border: 1px solid var(--line); color: var(--ink-soft);
        }
        .toggle-chip.on { background: #FAF6EC; border-color: rgba(149,117,60,0.35); color: var(--gold-deep); }

        .date-input {
          height: 38px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--line);
          background: var(--surface-strong); color: var(--ink); font-size: 12.5px; font-weight: 600;
          font-family: inherit; cursor: pointer;
        }
        .date-input:focus { outline: none; border-color: var(--sapphire-light); }

        /* ── TABLE BOX ── */
        .table-card { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; overflow: hidden; margin-bottom: 24px; box-shadow: 0 1px 3px rgba(22,35,61,0.04); }
        .table-card-header { padding: 18px 24px; border-bottom: 1px solid var(--line); display: flex; align-items: center; justify-content: space-between; }
        /* max-height cố định + overflow: auto để phần thân bảng tự cuộn riêng,
           trong khi tiêu đề cột (thead th) luôn dính ở đầu vùng cuộn đó —
           hữu ích khi 1 trang có nhiều dòng (đến 15-20 dòng/trang). */
        .table-scroll { overflow: auto; max-height: 560px; }
        table { width: 100%; border-collapse: collapse; }
        thead tr { background: var(--surface-strong); }
        thead th { position: sticky; top: 0; z-index: 3; background: var(--surface-strong); box-shadow: 0 1px 0 var(--line); }
        th { text-align: left; padding: 12px 20px; font-size: 11px; font-weight: 700; color: var(--ink-faint); letter-spacing: 0.06em; text-transform: uppercase; white-space: nowrap; border-bottom: 1px solid var(--line); }
        td { padding: 14px 20px; font-size: 13.5px; color: var(--ink-soft); border-bottom: 1px solid var(--line); white-space: nowrap; }
        tbody tr:last-child td { border-bottom: none; }
        tbody tr { transition: background 0.15s; cursor: default; }
        tbody tr:hover { background: #F7F9FD; }
        tbody tr.flag-row { background: #FDF8EE; }
        tbody tr.flag-row:hover { background: #FBF1DC; }
        .mono { font-family: 'JetBrains Mono', monospace; font-size: 12.5px; }

        /* ── EMPTY / LOADING STATES ── */
        .empty-state { padding: 56px 24px; display: flex; flex-direction: column; align-items: center; gap: 10px; color: var(--ink-faint); }
        .empty-state-icon { width: 48px; height: 48px; border-radius: 14px; background: var(--surface-strong); display: flex; align-items: center; justify-content: center; color: var(--ink-faint); }
        .empty-state-title { font-size: 13.5px; font-weight: 700; color: var(--ink-soft); }
        .empty-state-desc { font-size: 12px; text-align: center; max-width: 280px; }
        .skeleton-row td { }
        .skeleton-bar { height: 12px; border-radius: 6px; background: linear-gradient(90deg, rgba(22,35,61,0.06) 25%, rgba(22,35,61,0.12) 37%, rgba(22,35,61,0.06) 63%); background-size: 400% 100%; animation: skeleton-shimmer 1.4s ease infinite; }
        @keyframes skeleton-shimmer { 0% { background-position: 100% 50%; } 100% { background-position: 0 50%; } }

        /* ── BADGES ── */
        .badge { display: inline-flex; align-items: center; gap: 5px; padding: 3px 9px; border-radius: 7px; font-size: 11.5px; font-weight: 700; }
        .badge-dot { width: 5px; height: 5px; border-radius: 50%; }
        .badge-active { background: #EAF3EE; color: var(--success); border: 1px solid rgba(47,111,82,0.2); }
        .badge-active .badge-dot { background: var(--success); }
        .badge-blocked { background: #FBECE8; color: var(--danger); border: 1px solid rgba(168,70,46,0.2); }
        .badge-blocked .badge-dot { background: var(--danger); }
        .badge-admin { background: #EAF0FC; color: var(--sapphire); border: 1px solid rgba(62,107,214,0.2); font-size: 10.5px; letter-spacing: 0.05em; }
        .badge-large { background: #FAF6EC; color: var(--gold-deep); border: 1px solid rgba(149,117,60,0.3); font-size: 10.5px; }

        /* ── ACTION BUTTONS ── */
        .btn { border: none; cursor: pointer; font-family: 'Inter', sans-serif; font-weight: 700; border-radius: 9px; display: inline-flex; align-items: center; justify-content: center; gap: 5px; transition: all 0.18s; white-space: nowrap; }
        .btn:disabled { opacity: 0.55; cursor: not-allowed; }
        .btn-sm { padding: 6px 11px; font-size: 12px; }
        .btn-md { padding: 9px 16px; font-size: 13px; }
        .btn-blue { background: #EAF0FC; color: var(--sapphire); border: 1px solid rgba(62,107,214,0.25); }
        .btn-blue:hover:not(:disabled) { background: #DCE7FA; border-color: rgba(62,107,214,0.4); }
        .btn-green { background: #EAF3EE; color: var(--success); border: 1px solid rgba(47,111,82,0.22); }
        .btn-green:hover:not(:disabled) { background: #DCEEE3; }
        .btn-red { background: #FBECE8; color: var(--danger); border: 1px solid rgba(168,70,46,0.22); }
        .btn-red:hover:not(:disabled) { background: #F7DED7; }
        .btn-ghost { background: var(--surface-strong); color: var(--ink-soft); border: 1px solid var(--line); }
        .btn-ghost:hover:not(:disabled) { background: #EAECF1; color: var(--ink); }
        .btn-export { background: linear-gradient(135deg, var(--success), #4FA97C); color: #fff; border: none; box-shadow: 0 6px 16px rgba(47,111,82,0.28); }
        .btn-export:hover:not(:disabled) { box-shadow: 0 8px 22px rgba(47,111,82,0.38); transform: translateY(-1px); }
        .btn-danger-solid { background: linear-gradient(135deg, var(--danger), #C97A5C); color: #fff; box-shadow: 0 6px 16px rgba(168,70,46,0.28); }
        .btn-danger-solid:hover:not(:disabled) { box-shadow: 0 8px 22px rgba(168,70,46,0.38); }
        .btn-success-solid { background: linear-gradient(135deg, var(--success), #4FA97C); color: #fff; box-shadow: 0 6px 16px rgba(47,111,82,0.28); }
        .btn-success-solid:hover:not(:disabled) { box-shadow: 0 8px 22px rgba(47,111,82,0.38); }

        .action-group { display: flex; align-items: center; gap: 6px; }

        /* ── AMOUNT ── */
        .amount-positive { color: var(--success); font-family: 'JetBrains Mono', monospace; font-size: 13px; font-weight: 700; }
        .amount-large { color: var(--gold-deep); }

        /* ── MODAL ── */
        .modal-overlay { position: fixed; inset: 0; background: rgba(15,34,66,0.45); backdrop-filter: blur(6px); display: flex; justify-content: center; align-items: center; z-index: 9999; animation: fadeIn 0.2s ease; padding: 20px; }
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .modal-box { background: var(--surface); border: 1px solid var(--line); border-radius: 22px; width: 480px; max-width: 95vw; overflow: hidden; box-shadow: 0 25px 80px rgba(15,34,66,0.25); animation: slideUp 0.25s cubic-bezier(.34,1.56,.64,1); }
        .modal-box.modal-sm { width: 400px; }
        @keyframes slideUp { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
        .modal-header { background: linear-gradient(155deg, #0F2242 0%, #17335F 100%); padding: 24px 28px; display: flex; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(149,117,60,0.22); }
        .modal-title { font-family: 'Source Serif 4', serif; font-size: 16px; font-weight: 600; color: #F3F5F9; }
        .modal-subtitle { font-size: 11.5px; color: var(--gold); margin-top: 2px; }
        .modal-close { background: rgba(255,255,255,0.1); border: none; color: rgba(243,245,249,0.7); border-radius: 9px; width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.15s; }
        .modal-close:hover { background: rgba(232,146,124,0.25); color: #F3F5F9; }
        .modal-body { padding: 24px 28px; }
        .modal-avatar { width: 56px; height: 56px; border-radius: 16px; background: linear-gradient(135deg, var(--gold), var(--gold-deep)); display: flex; align-items: center; justify-content: center; font-family: 'Source Serif 4', serif; font-size: 22px; font-weight: 700; color: #fff; margin-bottom: 20px; box-shadow: 0 8px 22px rgba(122,95,47,0.3); }
        .modal-user-name { font-family: 'Source Serif 4', serif; font-size: 20px; font-weight: 600; color: var(--ink); margin-bottom: 4px; }
        .modal-user-role { font-size: 12px; color: var(--gold-deep); font-weight: 700; margin-bottom: 20px; }
        .modal-field { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 14px; }
        .modal-field-icon { width: 32px; height: 32px; border-radius: 9px; background: #EAF0FC; display: flex; align-items: center; justify-content: center; flex-shrink: 0; color: var(--sapphire); }
        .modal-field-label { font-size: 11px; color: var(--ink-faint); font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 2px; }
        .modal-field-value { font-size: 14px; color: var(--ink); font-weight: 600; }
        .modal-field-value.mono { font-family: 'JetBrains Mono', monospace; font-size: 13px; letter-spacing: 0.03em; }
        .modal-balance { background: #EAF3EE; border: 1px solid rgba(47,111,82,0.18); border-radius: 14px; padding: 14px 16px; display: flex; align-items: center; justify-content: space-between; margin-top: 16px; }
        .modal-balance-label { font-size: 11.5px; color: var(--success); font-weight: 700; }
        .modal-balance-value { font-family: 'Source Serif 4', serif; font-size: 20px; font-weight: 700; color: var(--success); }
        .modal-footer { padding: 16px 28px 24px; display: flex; justify-content: flex-end; gap: 10px; flex-wrap: wrap; }

        /* ── CONFIRM DIALOG ── */
        .confirm-icon-wrap { width: 48px; height: 48px; border-radius: 14px; display: flex; align-items: center; justify-content: center; margin-bottom: 16px; }
        .confirm-icon-wrap.danger { background: #FBECE8; color: var(--danger); }
        .confirm-icon-wrap.success { background: #EAF3EE; color: var(--success); }
        .confirm-title { font-family: 'Source Serif 4', serif; font-size: 17px; font-weight: 600; color: var(--ink); margin-bottom: 8px; }
        .confirm-desc { font-size: 13px; color: var(--ink-soft); line-height: 1.55; }
        .confirm-desc b { color: var(--ink); }

        /* ── MONEY MODAL (nạp / rút tiền) ── */
        .money-modal-head { display: flex; align-items: center; gap: 14px; padding: 24px 28px 4px; }
        .money-modal-icon { width: 46px; height: 46px; border-radius: 14px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .money-modal-icon.add { background: #EAF3EE; color: var(--success); }
        .money-modal-icon.subtract { background: #FBECE8; color: var(--danger); }
        .money-modal-title { font-family: 'Source Serif 4', serif; font-size: 17px; font-weight: 600; color: var(--ink); }
        .money-modal-subtitle { font-size: 12px; color: var(--ink-faint); margin-top: 2px; }
        .money-balance-row { display: flex; align-items: center; justify-content: space-between; background: var(--surface-strong); border: 1px solid var(--line); border-radius: 12px; padding: 12px 16px; margin: 18px 0 20px; }
        .money-balance-row .label { font-size: 12px; color: var(--ink-faint); font-weight: 600; }
        .money-balance-row .value { font-family: 'JetBrains Mono', monospace; font-size: 14.5px; font-weight: 700; color: var(--ink); }
        .money-section-label { font-size: 11.5px; color: var(--ink-faint); font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 9px; }
        .money-preset-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-bottom: 20px; }
        .money-preset-btn { padding: 9px 6px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--ink-soft); font-size: 12.5px; font-weight: 600; cursor: pointer; transition: all 0.15s ease; font-family: 'JetBrains Mono', monospace; }
        .money-preset-btn:hover { border-color: var(--gold); }
        .money-preset-btn.active.add { background: #EAF3EE; border-color: var(--success); color: var(--success); }
        .money-preset-btn.active.subtract { background: #FBECE8; border-color: var(--danger); color: var(--danger); }
        .money-input-wrap { position: relative; margin-bottom: 8px; }
        .money-input-currency { position: absolute; left: 15px; top: 50%; transform: translateY(-50%); color: var(--ink-faint); font-size: 15px; font-weight: 600; pointer-events: none; }
        .money-input { width: 100%; padding: 13px 16px 13px 34px; border-radius: 11px; border: 1.5px solid var(--line); font-size: 16px; font-weight: 600; font-family: 'JetBrains Mono', monospace; color: var(--ink); box-sizing: border-box; outline: none; transition: border-color 0.15s ease, box-shadow 0.15s ease; }
        .money-input:focus.add { border-color: var(--success); box-shadow: 0 0 0 3px rgba(47,111,82,0.13); }
        .money-input:focus.subtract { border-color: var(--danger); box-shadow: 0 0 0 3px rgba(168,70,46,0.13); }
        .money-hint { font-size: 11.5px; color: var(--ink-faint); margin-bottom: 18px; }
        .money-preview { display: flex; flex-direction: column; gap: 7px; background: var(--surface-strong); border: 1px solid var(--line); border-radius: 12px; padding: 13px 16px; margin-bottom: 18px; }
        .money-preview-row { display: flex; justify-content: space-between; font-size: 12.5px; }
        .money-preview-row .k { color: var(--ink-faint); }
        .money-preview-row .v { font-weight: 700; font-family: 'JetBrains Mono', monospace; color: var(--ink); }
        .money-preview-row.total { padding-top: 7px; border-top: 1px dashed var(--line); font-size: 13.5px; }
        .money-preview-row.total .v.add { color: var(--success); }
        .money-preview-row.total .v.subtract { color: var(--danger); }
        .money-error-box { display: flex; align-items: flex-start; gap: 9px; background: #FBECE8; border-left: 3px solid var(--danger); border-radius: 8px; padding: 10px 13px; margin-bottom: 18px; font-size: 12.5px; color: var(--danger); line-height: 1.5; }

        /* ── RECENT TRANSACTIONS quick view ── */
        .tx-row { display: flex; align-items: center; padding: 12px 0; border-bottom: 1px solid var(--line); gap: 12px; }
        .tx-row:last-child { border-bottom: none; }
        .tx-icon { width: 36px; height: 36px; border-radius: 11px; background: #EAF0FC; display: flex; align-items: center; justify-content: center; color: var(--sapphire); flex-shrink: 0; }
        .tx-icon.flag { background: #FAF6EC; color: var(--gold-deep); }
        .tx-name { font-size: 13.5px; font-weight: 700; color: var(--ink); }
        .tx-acct { font-size: 11px; color: var(--ink-faint); font-family: 'JetBrains Mono', monospace; margin-top: 2px; }
        .tx-amount { font-size: 14px; font-weight: 700; color: var(--success); font-family: 'JetBrains Mono', monospace; }
        .tx-time { font-size: 11px; color: var(--ink-faint); margin-top: 2px; text-align: right; }

        /* ── OVERVIEW SECTION ── */
        .overview-grid { display: grid; grid-template-columns: 1.5fr 1fr; gap: 20px; margin-bottom: 24px; }
        @media (max-width: 1000px) { .overview-grid { grid-template-columns: 1fr; } }

        /* ── ALERT BANNER for large transactions ── */
        .alert-banner {
          display: flex; align-items: center; gap: 14px; background: #FDF8EE; border: 1px solid rgba(149,117,60,0.3);
          border-radius: 18px; padding: 16px 22px; margin-bottom: 22px;
        }
        .alert-banner-icon { width: 42px; height: 42px; border-radius: 13px; background: #FAF6EC; color: var(--gold-deep); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .alert-banner-title { font-size: 13.5px; font-weight: 700; color: var(--ink); margin-bottom: 2px; }
        .alert-banner-desc { font-size: 12px; color: var(--ink-faint); }
        .alert-banner-cta { margin-left: auto; }
        .alert-banner.danger { background: #FBECE8; border-color: rgba(168,70,46,0.3); }
        .alert-banner.danger .alert-banner-icon { background: #F7DED7; color: var(--danger); }

        /* ── MASKED ACCOUNT ── */
        .acct-mask { font-family: 'JetBrains Mono', monospace; font-size: 12.5px; color: var(--ink-soft); letter-spacing: 0.05em; }

        /* ── TOASTS ── */
        .toast-stack { position: fixed; top: 20px; right: 20px; z-index: 10000; display: flex; flex-direction: column; gap: 10px; max-width: 340px; }
        .toast { display: flex; align-items: flex-start; gap: 10px; background: var(--surface); border: 1px solid var(--line); border-radius: 14px; padding: 13px 16px; box-shadow: 0 12px 30px rgba(15,34,66,0.16); animation: toastIn 0.25s cubic-bezier(.34,1.56,.64,1); font-size: 13px; color: var(--ink); }
        .toast.success { border-left: 3px solid var(--success); }
        .toast.error { border-left: 3px solid var(--danger); }
        .toast-icon { flex-shrink: 0; margin-top: 1px; }
        .toast.success .toast-icon { color: var(--success); }
        .toast.error .toast-icon { color: var(--danger); }
        @keyframes toastIn { from { opacity: 0; transform: translateX(16px); } to { opacity: 1; transform: translateX(0); } }

        /* ── CHAT (Hỗ trợ khách hàng) ── */
        .chat-nav-badge { background: var(--danger); color: #fff; font-size: 10px; font-weight: 700; border-radius: 999px; padding: 1px 6px; margin-left: 8px; }
        .chat-layout { display: grid; grid-template-columns: 300px 1fr; gap: 16px; height: calc(100vh - 68px - 56px); }
        .chat-list-card, .chat-panel-card { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; display: flex; flex-direction: column; overflow: hidden; box-shadow: 0 1px 3px rgba(22,35,61,0.04); }
        .chat-list-scroll { flex: 1; overflow-y: auto; }
        .chat-list-item { display: flex; align-items: flex-start; gap: 10px; padding: 14px 18px; cursor: pointer; border-bottom: 1px solid var(--line); transition: background 0.15s; width: 100%; background: transparent; border-left: none; border-right: none; border-top: none; text-align: left; font-family: inherit; }
        .chat-list-item:hover { background: #F7F9FD; }
        .chat-list-item.active { background: #EAF0FC; }
        .chat-list-name { font-size: 13.5px; font-weight: 700; color: var(--ink); }
        .chat-list-preview { font-size: 12px; color: var(--ink-faint); margin-top: 2px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 170px; }
        .chat-unread-dot { background: var(--sapphire); color: #fff; font-size: 10px; font-weight: 700; border-radius: 999px; min-width: 18px; height: 18px; display: flex; align-items: center; justify-content: center; padding: 0 4px; }
        .chat-panel-header { padding: 16px 20px; border-bottom: 1px solid var(--line); display: flex; align-items: center; justify-content: space-between; }
        .chat-messages { flex: 1; overflow-y: auto; padding: 18px 20px; display: flex; flex-direction: column; gap: 10px; }
        .chat-bubble-row { display: flex; flex-direction: column; max-width: 72%; align-self: flex-start; }
        .chat-bubble-row.me { align-self: flex-end; align-items: flex-end; }
        .chat-bubble-sender { font-size: 10.5px; color: var(--ink-faint); margin-bottom: 3px; font-weight: 600; }
        .chat-bubble { padding: 9px 13px; border-radius: 14px 14px 14px 4px; font-size: 13.5px; line-height: 1.45; color: var(--ink); word-break: break-word; }
        .chat-bubble-user { background: var(--surface-strong); border: 1px solid var(--line); }
        .chat-bubble-ai { background: #EAF0FC; border: 1px solid rgba(62,107,214,0.2); }
        .chat-bubble-admin { background: linear-gradient(135deg, var(--sapphire), var(--sapphire-light)); color: #fff; border-radius: 14px 14px 4px 14px; }
        .chat-input-row { display: flex; gap: 8px; padding: 14px 16px; border-top: 1px solid var(--line); }
        .chat-input-row input { flex: 1; height: 42px; border-radius: 12px; border: 1px solid var(--line); background: var(--surface-strong); padding: 0 14px; font-size: 13.5px; outline: none; font-family: 'Inter', sans-serif; color: var(--ink); }
        .chat-input-row input:focus { border-color: var(--sapphire); background: #fff; }

        /* Scrollbar */
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: rgba(22,35,61,0.15); border-radius: 4px; }
        ::-webkit-scrollbar-thumb:hover { background: rgba(22,35,61,0.25); }
      `}</style>

      {/* TOASTS */}
      <div className="toast-stack">
        {toasts.map((t) => (
          <div className={`toast ${t.type}`} key={t.id} role="status">
            <span className="toast-icon">
              {t.type === 'success' ? <AlertCircle size={16} /> : <AlertTriangle size={16} />}
            </span>
            {t.text}
          </div>
        ))}
      </div>

      <div className="admin-root">
        {/* SIDEBAR */}
        <div className={`sidebar${sidebarPinned ? ' pinned' : ''}`}>
          <button
            type="button"
            className="sidebar-pin-btn"
            onClick={toggleSidebarPinned}
            title={sidebarPinned ? 'Bỏ ghim sidebar (thu gọn khi rời chuột)' : 'Ghim sidebar luôn mở rộng'}
            aria-label={sidebarPinned ? 'Bỏ ghim sidebar' : 'Ghim sidebar'}
          >
            {sidebarPinned ? <Pin size={14} /> : <PinOff size={14} />}
          </button>

          <div className="sidebar-logo" style={{ display: 'flex', alignItems: 'center' }}>
            YN
            <span className="logo-text">YN BANK</span>
          </div>

          <button
            type="button"
            className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            <LayoutDashboard size={18} />
            <span className="nav-label">Dashboard</span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            <Users size={18} />
            <span className="nav-label">Người dùng</span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeTab === 'transactions' ? 'active' : ''}`}
            onClick={() => setActiveTab('transactions')}
          >
            <History size={18} />
            <span className="nav-label">Giao dịch</span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeTab === 'deposit' ? 'active' : ''}`}
            onClick={() => setActiveTab('deposit')}
          >
            <Wallet size={18} />
            <span className="nav-label">Nạp / rút tiền</span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeTab === 'chat' ? 'active' : ''}`}
            onClick={() => setActiveTab('chat')}
          >
            <MessageCircle size={18} />
            <span className="nav-label">
              Hỗ trợ khách hàng
              {needsHumanCount > 0 && <span className="chat-nav-badge">{needsHumanCount}</span>}
            </span>
          </button>

          <button
            type="button"
            className={`nav-item ${activeTab === 'auditlog' ? 'active' : ''}`}
            onClick={() => setActiveTab('auditlog')}
          >
            <ShieldCheck size={18} />
            <span className="nav-label">Nhật ký hoạt động</span>
          </button>

          <div className="sidebar-bottom">
            <button type="button" className="logout-item" onClick={logoutAdmin}>
              <LogOut size={18} />
              <span className="logout-label">Đăng xuất</span>
            </button>
          </div>
        </div>

        {/* MAIN */}
        <div className="main-content">
          {/* TOP BAR */}
          <div className="topbar">
            <div className="topbar-left">
              <h1>
                {activeTab === 'dashboard' && 'Tổng quan hệ thống'}
                {activeTab === 'users' && 'Quản lý người dùng'}
                {activeTab === 'transactions' && 'Lịch sử giao dịch'}
                {activeTab === 'deposit' && 'Nạp / rút tiền cho người dùng'}
                {activeTab === 'chat' && 'Hỗ trợ khách hàng'}
                {activeTab === 'auditlog' && 'Nhật ký hoạt động'}
              </h1>
              <p>{dateStr} · {timeStr}</p>
            </div>
            <div className="topbar-right">
              <div className="live-badge">
                <div className="live-dot" />
                LIVE
              </div>
              <div className="admin-chip">
                <div className="admin-avatar">
                  {admin?.fullName?.[0] || 'A'}
                </div>
                <div>
                  <div className="admin-info-name">{admin?.fullName || 'Admin'}</div>
                  <div className="admin-info-role">Quản trị viên</div>
                </div>
              </div>
            </div>
          </div>

          {/* PAGE BODY */}
          <div className="page-body">

            {/* ──────── DASHBOARD ──────── */}
            {activeTab === 'dashboard' && (
              <>
                {/* STAT CARDS */}
                <div className="stats-grid">
                  <div className="stat-card blue">
                    <div className="stat-icon-wrap blue"><Users size={18} /></div>
                    <div className="stat-value">{users.length}</div>
                    <div className="stat-label">Tổng người dùng</div>
                    <div className="stat-sub">Quản lý toàn hệ thống</div>
                  </div>
                  <div className="stat-card green">
                    <div className="stat-icon-wrap green"><TrendingUp size={18} /></div>
                    <div className="stat-value">{transactions.length}</div>
                    <div className="stat-label">Tổng giao dịch</div>
                    <div className="stat-sub">Đã xử lý thành công</div>
                  </div>
                  <div className="stat-card amber">
                    <div className="stat-icon-wrap amber"><Wallet size={18} /></div>
                    <div className="stat-value" style={{ fontSize: '19px' }}>
                      {fmtCompact(totalMoney)}
                    </div>
                    <div className="stat-label">Tổng tiền hệ thống</div>
                    <div className="stat-sub" style={{ color: 'var(--gold-deep)' }}>₫ VND</div>
                  </div>
                  <div className="stat-card red">
                    <div className="stat-icon-wrap red"><ShieldBan size={18} /></div>
                    <div className="stat-value">{blockedCount}</div>
                    <div className="stat-label">Tài khoản bị khóa</div>
                    <div className="stat-sub" style={{ color: blockedCount > 0 ? 'var(--danger)' : 'var(--success)' }}>
                      {blockedCount > 0 ? '⚠ Cần xem xét' : '✓ Bình thường'}
                    </div>
                  </div>
                </div>

                {/* STAT CARDS — row 2, thêm số liệu chi tiết hơn */}
                <div className="stats-grid">
                  <div className="stat-card blue">
                    <Activity size={72} strokeWidth={1.2} className="stat-card-watermark" style={{ color: 'var(--sapphire)' }} />
                    <div className="stat-icon-wrap blue"><Activity size={18} /></div>
                    <div className="stat-value">{txToday}</div>
                    <div className="stat-label">Giao dịch hôm nay</div>
                    <div className="stat-sub">Tính từ 00:00</div>
                  </div>
                  <div className="stat-card green">
                    <UserPlus size={72} strokeWidth={1.2} className="stat-card-watermark" style={{ color: 'var(--success)' }} />
                    <div className="stat-icon-wrap green"><UserPlus size={18} /></div>
                    <div className="stat-value">+{newUsersThisWeek}</div>
                    <div className="stat-label">Người dùng mới</div>
                    <div className="stat-sub">Trong 7 ngày qua</div>
                  </div>
                  <div className="stat-card amber">
                    <Wallet size={72} strokeWidth={1.2} className="stat-card-watermark" style={{ color: 'var(--gold-deep)' }} />
                    <div className="stat-icon-wrap amber"><Wallet size={18} /></div>
                    <div className="stat-value" style={{ fontSize: '19px' }}>{fmtCompact(avgBalance)}</div>
                    <div className="stat-label">Số dư trung bình</div>
                    <div className="stat-sub" style={{ color: 'var(--gold-deep)' }}>Mỗi người dùng</div>
                  </div>
                  <div className="stat-card blue ring-card">
                    <RingGauge pct={activeRatio} color="var(--success)" />
                    <div>
                      <div className="stat-label" style={{ marginBottom: '4px' }}>Tỷ lệ hoạt động</div>
                      <div className="stat-sub" style={{ marginTop: 0 }}>{users.length - blockedCount}/{users.length} tài khoản</div>
                    </div>
                  </div>
                </div>

                {/* ALERT: large transactions needing review */}
                {largeTransactions.length > 0 && (
                  <div className="alert-banner">
                    <div className="alert-banner-icon"><AlertTriangle size={20} /></div>
                    <div>
                      <div className="alert-banner-title">
                        {largeTransactions.length} giao dịch giá trị lớn (≥ {LARGE_TX_THRESHOLD.toLocaleString('vi-VN')} ₫) cần rà soát
                      </div>
                      <div className="alert-banner-desc">Giúp phát hiện sớm dấu hiệu gian lận hoặc rửa tiền</div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-md btn-ghost alert-banner-cta"
                      onClick={() => { setActiveTab('transactions'); setOnlyLargeTx(true); }}
                    >
                      Xem chi tiết <ChevronRight size={14} />
                    </button>
                  </div>
                )}

                {/* ALERT: transactions flagged as suspicious — cần theo dõi/xử lý tiếp */}
                {suspiciousTransactions.length > 0 && (
                  <div className="alert-banner danger">
                    <div className="alert-banner-icon"><Lock size={20} /></div>
                    <div>
                      <div className="alert-banner-title">
                        {suspiciousTransactions.length} giao dịch đang bị đánh dấu nghi ngờ gian lận
                      </div>
                      <div className="alert-banner-desc">Cần xác minh thêm hoặc khóa tài khoản liên quan nếu xác định có gian lận</div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                      <button
                        type="button"
                        className="btn btn-md btn-ghost"
                        onClick={exportSuspiciousTransactionsToExcel}
                        title="Xuất báo cáo Excel các giao dịch nghi ngờ"
                      >
                        <FileSpreadsheet size={14} />
                        Xuất báo cáo
                      </button>
                      <button
                        type="button"
                        className="btn btn-md btn-danger-solid alert-banner-cta"
                        onClick={() => openReviewModal(suspiciousTransactions[0])}
                      >
                        Xử lý ngay <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                )}

                {/* CHARTS ROW — nhịp giao dịch + trạng thái người dùng */}
                <div className="charts-row">
                  <div className="table-card" style={{ marginBottom: 0 }}>
                    <div className="table-card-header">
                      <div className="section-title">
                        <div className="section-title-bar" style={{ background: 'var(--gold-deep)' }} />
                        Nhịp giao dịch 7 ngày qua
                      </div>
                    </div>
                    <div style={{ padding: '20px 24px' }}>
                      <WeeklyActivityChart data={last7DaysVolume} />
                    </div>
                  </div>

                  <div className="table-card" style={{ marginBottom: 0 }}>
                    <div className="table-card-header">
                      <div className="section-title">
                        <div className="section-title-bar" style={{ background: 'var(--sapphire)' }} />
                        Trạng thái người dùng
                      </div>
                    </div>
                    <div style={{ padding: '20px 24px', display: 'flex', alignItems: 'center', gap: '18px' }}>
                      <MiniDonut
                        segments={[
                          { label: 'Hoạt động', value: users.length - blockedCount, color: '#2F6F52' },
                          { label: 'Đã khóa', value: blockedCount, color: '#A8462E' },
                        ]}
                      />
                      <div className="donut-legend">
                        <div className="donut-legend-row">
                          <span className="donut-legend-dot" style={{ background: '#2F6F52' }} />
                          Đang hoạt động <b>{users.length - blockedCount}</b>
                        </div>
                        <div className="donut-legend-row">
                          <span className="donut-legend-dot" style={{ background: '#A8462E' }} />
                          Đã khóa <b>{blockedCount}</b>
                        </div>
                        <div className="donut-legend-row">
                          <span className="donut-legend-dot" style={{ background: 'var(--sapphire)' }} />
                          GD trung bình <b>{fmtCompact(avgTxAmount)}₫</b>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* NEW USERS CHART */}
                <div className="table-card" style={{ marginBottom: '20px' }}>
                  <div className="table-card-header">
                    <div className="section-title">
                      <div className="section-title-bar" style={{ background: 'var(--success)' }} />
                      Người dùng mới đăng ký — 7 ngày qua
                    </div>
                  </div>
                  <div style={{ padding: '20px 24px' }}>
                    <WeeklyActivityChart data={last7DaysNewUsers} gradId="adminUserGrad" colorFrom="#2F6F52" colorTo="#4FA97C" />
                  </div>
                </div>

                {/* OVERVIEW GRID */}
                <div className="overview-grid">
                  {/* Recent users */}
                  <div className="table-card">
                    <div className="table-card-header">
                      <div className="section-title">
                        <div className="section-title-bar" />
                        Người dùng mới nhất
                        <span className="section-count">{users.length}</span>
                      </div>
                      <button type="button" className="btn btn-sm btn-ghost" onClick={() => setActiveTab('users')}>
                        Xem tất cả <ChevronRight size={13} />
                      </button>
                    </div>
                    <div className="table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Họ tên</th>
                            <th>Email</th>
                            <th>Số dư</th>
                            <th>Trạng thái</th>
                          </tr>
                        </thead>
                        <tbody>
                          {loadingUsers ? (
                            <SkeletonRows cols={4} rows={4} />
                          ) : users.length === 0 ? (
                            <tr><td colSpan={4}><EmptyState icon={<Users size={20} />} title="Chưa có người dùng nào" /></td></tr>
                          ) : (
                            users.slice(0, 6).map((u) => (
                              <tr key={u._id}>
                                <td style={{ fontWeight: 700, color: 'var(--ink)' }}>{u.fullName}</td>
                                <td style={{ color: 'var(--ink-faint)', fontSize: '12.5px' }}>{u.email}</td>
                                <td className="amount-positive">{u.balance?.toLocaleString('vi-VN')} ₫</td>
                                <td>
                                  {u.role === 'admin'
                                    ? <span className="badge badge-admin">ADMIN</span>
                                    : renderStatusBadge(u)
                                  }
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Recent transactions */}
                  <div className="table-card">
                    <div className="table-card-header">
                      <div className="section-title">
                        <div className="section-title-bar" style={{ background: 'var(--success)' }} />
                        Giao dịch gần đây
                      </div>
                      <button type="button" className="btn btn-sm btn-ghost" onClick={() => setActiveTab('transactions')}>
                        Xem tất cả <ChevronRight size={13} />
                      </button>
                    </div>
                    <div style={{ padding: '8px 20px' }}>
                      {loadingTx ? (
                        <div style={{ display: 'grid', gap: '10px', padding: '12px 0' }}>
                          {Array.from({ length: 4 }).map((_, i) => (
                            <div key={i} className="skeleton-bar" style={{ height: '40px' }} />
                          ))}
                        </div>
                      ) : transactions.length === 0 ? (
                        <EmptyState icon={<History size={20} />} title="Chưa có giao dịch nào" />
                      ) : (
                        transactions.slice(0, 6).map((t) => {
                          const isLarge = Number(t.amount) >= LARGE_TX_THRESHOLD;
                          return (
                            <div className="tx-row" key={t._id}>
                              <div className={`tx-icon${isLarge ? ' flag' : ''}`}>
                                {isLarge ? <Flame size={16} /> : <History size={16} />}
                              </div>
                              <div style={{ flex: 1 }}>
                                <div className="tx-name">{t.fromName || maskAccount(t.fromAccount)}</div>
                                <div className="tx-acct">→ {t.toName || maskAccount(t.toAccount)}</div>
                              </div>
                              <div style={{ textAlign: 'right' }}>
                                <div className="tx-amount" style={isLarge ? { color: 'var(--gold-deep)' } : undefined}>
                                  +{Number(t.amount).toLocaleString('vi-VN')} ₫
                                </div>
                                <div className="tx-time">
                                  {new Date(t.createdAt).toLocaleDateString('vi-VN')}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>

                {/* LEADERBOARDS */}
                <div className="leaderboard-grid">
                  <div className="table-card" style={{ marginBottom: 0 }}>
                    <div className="table-card-header">
                      <div className="section-title">
                        <div className="section-title-bar" style={{ background: 'var(--gold-deep)' }} />
                        Top số dư cao nhất
                      </div>
                    </div>
                    {topBalanceUsers.length === 0 ? (
                      <EmptyState icon={<Trophy size={18} />} title="Chưa có dữ liệu" />
                    ) : (
                      topBalanceUsers.map((u, i) => (
                        <div className="lb-row" key={u._id}>
                          <div className={`lb-rank${i === 0 ? ' gold' : i === 1 ? ' silver' : i === 2 ? ' bronze' : ''}`}>
                            {i < 3 ? <Trophy size={13} /> : i + 1}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="lb-name">{u.fullName}</div>
                            <div className="lb-sub">{maskAccount(u.accountNumber)}</div>
                          </div>
                          <div className="lb-value amount-positive">{(u.balance || 0).toLocaleString('vi-VN')} ₫</div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="table-card" style={{ marginBottom: 0 }}>
                    <div className="table-card-header">
                      <div className="section-title">
                        <div className="section-title-bar" style={{ background: 'var(--sapphire)' }} />
                        Giao dịch nhiều nhất
                      </div>
                    </div>
                    {mostActiveUsers.length === 0 ? (
                      <EmptyState icon={<Activity size={18} />} title="Chưa có dữ liệu" />
                    ) : (
                      mostActiveUsers.map((u, i) => (
                        <div className="lb-row" key={u._id}>
                          <div className={`lb-rank${i === 0 ? ' gold' : i === 1 ? ' silver' : i === 2 ? ' bronze' : ''}`}>
                            {i < 3 ? <Trophy size={13} /> : i + 1}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="lb-name">{u.fullName}</div>
                            <div className="lb-sub">{maskAccount(u.accountNumber)}</div>
                          </div>
                          <div className="lb-value" style={{ color: 'var(--sapphire)' }}>{u.txCount} GD</div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* AUDIT LOG — nhật ký thao tác của phiên làm việc hiện tại */}
                <div className="table-card" style={{ marginBottom: 0 }}>
                  <div className="table-card-header">
                    <div className="section-title">
                      <div className="section-title-bar" style={{ background: 'var(--ink-faint)' }} />
                      Nhật ký thao tác phiên này
                      <span className="section-count">{auditLog.length}</span>
                    </div>
                  </div>
                  {auditLog.length === 0 ? (
                    <EmptyState icon={<CheckCircle2 size={18} />} title="Chưa có thao tác nào trong phiên này" desc="Các hành động khóa tài khoản, xuất báo cáo... sẽ hiện tại đây" />
                  ) : (
                    auditLog.map((a) => (
                      <div className="audit-row" key={a.id}>
                        <div className="audit-icon"><Activity size={13} /></div>
                        <div>
                          <div className="audit-text">{a.text}</div>
                          <div className="audit-time">{a.time.toLocaleTimeString('vi-VN')}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}

            {/* ──────── USERS ──────── */}
            {activeTab === 'users' && (
              <div>
                <div className="section-header">
                  <div className="section-title">
                    <div className="section-title-bar" />
                    Danh sách người dùng
                    <span className="section-count">{filteredUsers.length}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div className="search-wrap">
                      <Search size={15} />
                      <input
                        type="text"
                        placeholder="Tìm tên, email..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                      {search && (
                        <button type="button" className="search-clear" onClick={() => setSearch('')} aria-label="Xóa tìm kiếm">
                          <X size={12} />
                        </button>
                      )}
                    </div>
                    <button type="button" className="btn btn-md btn-export" onClick={exportUsersToExcel} disabled={users.length === 0}>
                      <FileSpreadsheet size={15} />
                      Xuất Excel
                    </button>
                  </div>
                </div>

                <div className="table-card">
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Họ tên</th>
                          <th>Email</th>
                          <th>Số tài khoản</th>
                          <th>Số dư</th>
                          <th>Vai trò</th>
                          <th>Trạng thái</th>
                          <th>Hành động</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loadingUsers ? (
                          <SkeletonRows cols={8} rows={6} />
                        ) : filteredUsers.length === 0 ? (
                          <tr>
                            <td colSpan={8}>
                              <EmptyState
                                icon={<Search size={20} />}
                                title={search ? 'Không tìm thấy người dùng phù hợp' : 'Chưa có người dùng nào'}
                                desc={search ? `Không có kết quả cho "${search}"` : undefined}
                              />
                            </td>
                          </tr>
                        ) : (
                          pagedUsers.map((u, idx) => (
                            <tr key={u._id}>
                              <td className="mono" style={{ color: 'var(--ink-faint)' }}>{String((usersPage - 1) * TABLE_PAGE_SIZE + idx + 1).padStart(2, '0')}</td>
                              <td style={{ fontWeight: 700, color: 'var(--ink)' }}>{u.fullName}</td>
                              <td style={{ color: 'var(--ink-faint)' }}>{u.email}</td>
                              <td>
                                <span className="acct-mask mono">
                                  {maskAccount(u.accountNumber)}
                                </span>
                              </td>
                              <td className="amount-positive">{u.balance?.toLocaleString('vi-VN')} ₫</td>
                              <td>
                                {u.role === 'admin'
                                  ? <span className="badge badge-admin">ADMIN</span>
                                  : <span style={{ color: 'var(--ink-faint)', fontSize: '13px' }}>Khách hàng</span>
                                }
                              </td>
                              <td>
                                {renderStatusBadge(u)}
                              </td>
                              <td>
                                <div className="action-group">
                                  <button type="button" className="btn btn-sm btn-blue" onClick={() => { setSelectedUser(u); setShowModal(true); }}>
                                    Chi tiết
                                  </button>
                                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => exportUserTransactions(u)}>
                                    <FileSpreadsheet size={13} />
                                    Sao kê
                                  </button>
                                  {u.role !== 'admin' && (
                                    u.isBlocked
                                      ? <button type="button" className="btn btn-sm btn-green" onClick={() => requestUnblock(u)}>
                                          <Unlock size={13} /> Mở khóa
                                        </button>
                                      : <button type="button" className="btn btn-sm btn-red" onClick={() => requestBlock(u)}>
                                          <Lock size={13} /> Khóa
                                        </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  <TablePagination page={usersPage} setPage={setUsersPage} totalItems={filteredUsers.length} pageSize={TABLE_PAGE_SIZE} />
                </div>
              </div>
            )}

            {/* ──────── NẠP / RÚT TIỀN ──────── */}
            {activeTab === 'deposit' && (
              <div>
                <div className="section-header">
                  <div className="section-title">
                    <div className="section-title-bar" style={{ background: 'var(--success)' }} />
                    Nạp / rút tiền cho người dùng
                    <span className="section-count">{depositTabUsers.length}</span>
                  </div>
                  <div className="search-wrap">
                    <Search size={15} />
                    <input
                      type="text"
                      placeholder="Tìm tên, email..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                    {search && (
                      <button type="button" className="search-clear" onClick={() => setSearch('')} aria-label="Xóa tìm kiếm">
                        <X size={12} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="table-card">
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Họ tên</th>
                          <th>Email</th>
                          <th>Số tài khoản</th>
                          <th>Số dư hiện tại</th>
                          <th>Trạng thái</th>
                          <th>Thao tác</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loadingUsers ? (
                          <SkeletonRows cols={7} rows={6} />
                        ) : depositTabUsers.length === 0 ? (
                          <tr>
                            <td colSpan={7}>
                              <EmptyState
                                icon={<Search size={20} />}
                                title={search ? 'Không tìm thấy người dùng phù hợp' : 'Chưa có người dùng nào'}
                                desc={search ? `Không có kết quả cho "${search}"` : undefined}
                              />
                            </td>
                          </tr>
                        ) : (
                          pagedDepositUsers.map((u, idx) => (
                            <tr key={u._id}>
                              <td className="mono" style={{ color: 'var(--ink-faint)' }}>{String((depositPage - 1) * TABLE_PAGE_SIZE + idx + 1).padStart(2, '0')}</td>
                              <td style={{ fontWeight: 700, color: 'var(--ink)' }}>{u.fullName}</td>
                              <td style={{ color: 'var(--ink-faint)' }}>{u.email}</td>
                              <td>
                                <span className="acct-mask mono">
                                  {maskAccount(u.accountNumber)}
                                </span>
                              </td>
                              <td className="amount-positive">{u.balance?.toLocaleString('vi-VN')} ₫</td>
                              <td>
                                {renderStatusBadge(u)}
                              </td>
                              <td>
                                <div className="action-group">
                                  <button type="button" className="btn btn-sm btn-green" onClick={() => requestAddMoney(u)}>
                                    <ArrowUpCircle size={13} /> Nạp tiền
                                  </button>
                                  <button type="button" className="btn btn-sm btn-red" onClick={() => requestSubtractMoney(u)}>
                                    <ArrowDownCircle size={13} /> Rút tiền
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                  <TablePagination page={depositPage} setPage={setDepositPage} totalItems={depositTabUsers.length} pageSize={TABLE_PAGE_SIZE} />
                </div>
              </div>
            )}

            {/* ──────── TRANSACTIONS ──────── */}
            {activeTab === 'transactions' && (
              <div>
                <div className="section-header">
                  <div className="section-title">
                    <div className="section-title-bar" style={{ background: 'var(--success)' }} />
                    Lịch sử giao dịch
                    <span className="section-count">{filteredTransactions.length}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <div className="search-wrap">
                      <Search size={15} />
                      <input
                        type="text"
                        placeholder="Tìm theo tên, STK..."
                        value={txSearch}
                        onChange={(e) => setTxSearch(e.target.value)}
                      />
                      {txSearch && (
                        <button type="button" className="search-clear" onClick={() => setTxSearch('')} aria-label="Xóa tìm kiếm">
                          <X size={12} />
                        </button>
                      )}
                    </div>
                    <div
                      role="button"
                      tabIndex={0}
                      className={`toggle-chip${onlyLargeTx ? ' on' : ''}`}
                      onClick={() => setOnlyLargeTx((v) => !v)}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setOnlyLargeTx((v) => !v); }}
                    >
                      <AlertTriangle size={14} />
                      Chỉ giao dịch lớn
                    </div>
                    <button type="button" className="btn btn-md btn-export" onClick={exportTransactionsToExcel} disabled={filteredTransactions.length === 0}>
                      <FileSpreadsheet size={15} />
                      Xuất sao kê
                    </button>
                    <button
                      type="button"
                      className="btn btn-md btn-red"
                      onClick={exportSuspiciousTransactionsToExcel}
                      disabled={suspiciousTransactions.length === 0}
                      title={suspiciousTransactions.length === 0 ? 'Chưa có giao dịch nào bị đánh dấu nghi ngờ' : 'Xuất báo cáo các giao dịch bị đánh dấu nghi ngờ'}
                    >
                      <AlertTriangle size={15} />
                      Báo cáo nghi ngờ ({suspiciousTransactions.length})
                    </button>
                  </div>
                </div>

                {/* Bộ lọc theo khoảng thời gian — hỗ trợ tra soát/đối chiếu theo ngày */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', padding: '0 0 16px' }}>
                  <span style={{ fontSize: '12px', color: 'var(--ink-faint)', fontWeight: 600 }}>Khoảng thời gian:</span>
                  <input
                    type="date"
                    className="date-input"
                    value={txDateFrom}
                    max={txDateTo || undefined}
                    onChange={(e) => setTxDateFrom(e.target.value)}
                    aria-label="Từ ngày"
                  />
                  <span style={{ fontSize: '12px', color: 'var(--ink-faint)' }}>đến</span>
                  <input
                    type="date"
                    className="date-input"
                    value={txDateTo}
                    min={txDateFrom || undefined}
                    onChange={(e) => setTxDateTo(e.target.value)}
                    aria-label="Đến ngày"
                  />
                  {(txDateFrom || txDateTo) && (
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => { setTxDateFrom(''); setTxDateTo(''); }}
                    >
                      <X size={12} /> Xóa lọc ngày
                    </button>
                  )}
                </div>

                <div className="table-card">
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>#</th>
                          <th>Người gửi</th>
                          <th>STK gửi</th>
                          <th>Người nhận</th>
                          <th>STK nhận</th>
                          <th>Số tiền</th>
                          <th>Nội dung</th>
                          <th>Thời gian</th>
                          <th>Rà soát</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loadingTx ? (
                          <SkeletonRows cols={9} rows={6} />
                        ) : filteredTransactions.length === 0 ? (
                          <tr>
                            <td colSpan={9}>
                              <EmptyState
                                icon={<Search size={20} />}
                                title={txSearch || onlyLargeTx || txDateFrom || txDateTo ? 'Không tìm thấy giao dịch phù hợp' : 'Chưa có giao dịch nào'}
                                desc={txDateFrom || txDateTo ? 'Không có giao dịch nào trong khoảng thời gian đã chọn' : onlyLargeTx ? 'Không có giao dịch giá trị lớn nào phù hợp bộ lọc' : undefined}
                              />
                            </td>
                          </tr>
                        ) : (
                          pagedTransactions.map((t, idx) => {
                            const isLarge = Number(t.amount) >= LARGE_TX_THRESHOLD;
                            return (
                              <tr key={t._id} className={isLarge ? 'flag-row' : ''}>
                                <td className="mono" style={{ color: 'var(--ink-faint)' }}>{String((txPage - 1) * TABLE_PAGE_SIZE + idx + 1).padStart(3, '0')}</td>
                                <td style={{ fontWeight: 700, color: 'var(--ink)' }}>{t.fromName || '—'}</td>
                                <td className="mono">{maskAccount(t.fromAccount)}</td>
                                <td style={{ fontWeight: 700, color: 'var(--ink)' }}>{t.toName || '—'}</td>
                                <td className="mono">{maskAccount(t.toAccount)}</td>
                                <td>
                                  <span className={`amount-positive${isLarge ? ' amount-large' : ''}`}>
                                    {Number(t.amount).toLocaleString('vi-VN')} ₫
                                  </span>
                                  {isLarge && <span className="badge badge-large" style={{ marginLeft: '8px' }}>Lớn</span>}
                                </td>
                                <td style={{ color: 'var(--ink-faint)', maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {t.description || '—'}
                                </td>
                                <td className="mono" style={{ color: 'var(--ink-faint)', fontSize: '12px' }}>
                                  {new Date(t.createdAt).toLocaleString('vi-VN')}
                                </td>
                                <td>
                                  {!isLarge ? (
                                    <span style={{ color: 'var(--ink-faint)', fontSize: '12px' }}>—</span>
                                  ) : !t.reviewedByAdmin ? (
                                    <button type="button" className="btn btn-sm btn-red" onClick={() => openReviewModal(t)}>
                                      <AlertTriangle size={13} /> Cần rà soát
                                    </button>
                                  ) : t.reviewStatus === 'suspicious' ? (
                                    <button
                                      type="button"
                                      className="badge badge-blocked"
                                      style={{ border: 'none', cursor: 'pointer' }}
                                      title={`${t.reviewedByName || 'Admin'} · ${t.reviewedAt ? new Date(t.reviewedAt).toLocaleString('vi-VN') : ''}${t.reviewNote ? ` · ${t.reviewNote}` : ''}`}
                                      onClick={() => openReviewModal(t)}
                                    >
                                      <AlertTriangle size={11} /> Nghi ngờ
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      className="badge badge-active"
                                      style={{ border: 'none', cursor: 'pointer' }}
                                      title={`${t.reviewedByName || 'Admin'} · ${t.reviewedAt ? new Date(t.reviewedAt).toLocaleString('vi-VN') : ''}`}
                                      onClick={() => openReviewModal(t)}
                                    >
                                      <span className="badge-dot" />Đã rà soát
                                    </button>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                  <TablePagination page={txPage} setPage={setTxPage} totalItems={filteredTransactions.length} pageSize={TABLE_PAGE_SIZE} />
                </div>
              </div>
            )}

            {activeTab === 'chat' && (
              <div className="chat-layout">
                <div className="chat-list-card">
                  <div className="table-card-header">
                    <div className="section-title">
                      <div className="section-title-bar" style={{ background: 'var(--gold-deep)' }} />
                      Hội thoại
                      <span className="section-count">{conversations.length}</span>
                    </div>
                  </div>
                  <div className="chat-list-scroll">
                    {conversations.length === 0 && (
                      <EmptyState icon={<MessageCircle size={20} />} title="Chưa có hội thoại nào" />
                    )}
                    {conversations.map((c) => (
                      <button
                        type="button"
                        key={c._id}
                        className={`chat-list-item${selectedConv?._id === c._id ? ' active' : ''}`}
                        onClick={() => openConversation(c)}
                      >
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="chat-list-name">{c.userName}</div>
                          <div className="chat-list-preview">{c.lastMessage || '—'}</div>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                          {c.needsHuman && <span className="badge badge-blocked">Cần xử lý</span>}
                          {c.unreadByAdmin > 0 && <span className="chat-unread-dot">{c.unreadByAdmin}</span>}
                          {!c.aiEnabled && (
                            <span className="badge badge-admin" style={{ fontSize: '9.5px' }}>Admin đang xử lý</span>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="chat-panel-card">
                  {!selectedConv ? (
                    <EmptyState icon={<MessageCircle size={22} />} title="Chọn một hội thoại để xem và trả lời" style={{ flex: 1, justifyContent: 'center' }} />
                  ) : (
                    <>
                      <div className="chat-panel-header">
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--ink)' }}>{selectedConv.userName}</div>
                          <div style={{ fontSize: '11.5px', color: socketConnected ? 'var(--success)' : 'var(--ink-faint)' }}>
                            {socketConnected ? '● Đang kết nối' : '○ Mất kết nối'}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {selectedConv.needsHuman && <span className="badge badge-blocked">Cần xử lý</span>}
                          {(selectedConv.aiEnabled === false || selectedConv.needsHuman) && (
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              onClick={enableAI}
                              disabled={enablingAI}
                              title="Trả hội thoại này về cho trợ lý AI tự động trả lời"
                            >
                              <Activity size={13} /> {enablingAI ? 'Đang bật...' : 'Bật lại AI'}
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="chat-messages">
                        {chatMessages.map((m) => {
                          // Phân biệt 3 loại bong bóng: khách / trợ lý AI / nhân viên
                          const kind = m.sender === 'ai' ? 'ai' : m.sender === 'admin' ? 'admin' : 'user';
                          return (
                            <div key={m._id} className={`chat-bubble-row${isAdminMessage(m, selectedConv.userName) ? ' me' : ''}`}>
                              <div className="chat-bubble-sender">
                                {getMessageLabel(m)}
                                {m.createdAt && ` · ${new Date(m.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`}
                              </div>
                              <div className={`chat-bubble chat-bubble-${kind}`} style={{ whiteSpace: 'pre-wrap' }}>{m.content}</div>
                            </div>
                          );
                        })}
                        <div ref={chatBottomRef} />
                      </div>
                      <div className="chat-input-row">
                        <input
                          type="text"
                          placeholder="Nhập tin nhắn trả lời..."
                          value={chatText}
                          maxLength={2000}
                          onChange={(e) => setChatText(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); sendAdminMessage(); } }}
                        />
                        <button type="button" className="btn btn-md btn-blue" onClick={sendAdminMessage} disabled={!chatText.trim() || sendingChat}>
                          <Send size={14} /> {sendingChat ? 'Đang gửi...' : 'Gửi'}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* ──────── NHẬT KÝ HOẠT ĐỘNG (thật, từ DB) ──────── */}
            {activeTab === 'auditlog' && (
              <div>
                <div className="section-header">
                  <div className="section-title">
                    <div className="section-title-bar" style={{ background: 'var(--sapphire)' }} />
                    Nhật ký hoạt động
                    <span className="section-count">{auditLogsTotal}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <select
                      value={auditFilterAction}
                      onChange={(e) => setAuditFilterAction(e.target.value)}
                      style={{ height: '42px', padding: '0 12px', borderRadius: '12px', border: '1px solid var(--line)', background: 'var(--surface-strong)', color: 'var(--ink-soft)', fontSize: '12.5px', fontWeight: 600 }}
                    >
                      <option value="">Tất cả hành động</option>
                      {AUDIT_ACTION_OPTIONS.map((a) => (
                        <option key={a.value} value={a.value}>{a.label}</option>
                      ))}
                    </select>
                    <select
                      value={auditFilterStatus}
                      onChange={(e) => setAuditFilterStatus(e.target.value)}
                      style={{ height: '42px', padding: '0 12px', borderRadius: '12px', border: '1px solid var(--line)', background: 'var(--surface-strong)', color: 'var(--ink-soft)', fontSize: '12.5px', fontWeight: 600 }}
                    >
                      <option value="">Mọi trạng thái</option>
                      <option value="SUCCESS">Thành công</option>
                      <option value="FAILED">Thất bại</option>
                      <option value="WARNING">Cảnh báo</option>
                    </select>
                  </div>
                </div>

                <div className="table-card">
                  <div className="table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Thời gian</th>
                          <th>Hành động</th>
                          <th>Người thực hiện</th>
                          <th>Vai trò</th>
                          <th>Mô tả</th>
                          <th>Trạng thái</th>
                          <th>IP</th>
                        </tr>
                      </thead>
                      <tbody>
                        {auditLogsLoading ? (
                          <SkeletonRows cols={7} rows={8} />
                        ) : auditLogsFull.length === 0 ? (
                          <tr>
                            <td colSpan={7}>
                              <EmptyState icon={<ShieldCheck size={20} />} title="Chưa có nhật ký nào phù hợp bộ lọc" />
                            </td>
                          </tr>
                        ) : (
                          auditLogsFull.map((log) => (
                            <tr key={log._id}>
                              <td className="mono" style={{ color: 'var(--ink-faint)', fontSize: '12px', whiteSpace: 'nowrap' }}>
                                {new Date(log.createdAt).toLocaleString('vi-VN')}
                              </td>
                              <td>
                                <span className="mono" style={{ fontSize: '11px', fontWeight: 700, color: 'var(--sapphire)' }}>
                                  {log.action}
                                </span>
                              </td>
                              <td style={{ fontWeight: 700, color: 'var(--ink)' }}>{log.actorName || 'Anonymous'}</td>
                              <td style={{ color: 'var(--ink-faint)', fontSize: '12.5px' }}>{log.actorRole || '—'}</td>
                              <td style={{ color: 'var(--ink-soft)', fontSize: '12.5px', maxWidth: '320px' }}>{log.description}</td>
                              <td>
                                {log.status === 'SUCCESS' && <span className="badge badge-active"><span className="badge-dot" />Thành công</span>}
                                {log.status === 'FAILED' && <span className="badge badge-blocked"><span className="badge-dot" />Thất bại</span>}
                                {log.status === 'WARNING' && <span className="badge badge-large">Cảnh báo</span>}
                              </td>
                              <td className="mono" style={{ color: 'var(--ink-faint)', fontSize: '11.5px' }}>{log.ipAddress || '—'}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>

                  {auditLogsTotal > AUDIT_LOGS_PER_PAGE && (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 24px', borderTop: '1px solid var(--line)' }}>
                      <span style={{ fontSize: '12px', color: 'var(--ink-faint)' }}>
                        Trang {auditLogsPage} / {Math.ceil(auditLogsTotal / AUDIT_LOGS_PER_PAGE)} · {auditLogsTotal} bản ghi
                      </span>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          disabled={auditLogsPage <= 1 || auditLogsLoading}
                          onClick={() => fetchAuditLogsFull(auditLogsPage - 1)}
                        >
                          Trang trước
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          disabled={auditLogsPage >= Math.ceil(auditLogsTotal / AUDIT_LOGS_PER_PAGE) || auditLogsLoading}
                          onClick={() => fetchAuditLogsFull(auditLogsPage + 1)}
                        >
                          Trang sau
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* MODAL: user detail */}
      {showModal && selectedUser && (
        <div className="modal-overlay" onClick={(e) => { if (e.target.classList.contains('modal-overlay')) setShowModal(false); }}>
          <div className="modal-box">
            <div className="modal-header">
              <div>
                <div className="modal-title">Thông tin tài khoản</div>
                <div className="modal-subtitle">Hồ sơ khách hàng · YN Bank</div>
              </div>
              <button type="button" className="modal-close" onClick={() => setShowModal(false)} aria-label="Đóng">
                <X size={16} />
              </button>
            </div>
            <div className="modal-body">
              <div className="modal-avatar" style={selectedUser.avatarUrl ? { background: `center/cover no-repeat url(${selectedUser.avatarUrl})` } : undefined}>
                {!selectedUser.avatarUrl && (selectedUser.fullName?.[0] || '?')}
              </div>
              <div className="modal-user-name">{selectedUser.fullName}</div>
              <div className="modal-user-role">
                {selectedUser.role === 'admin' ? '🛡 Quản trị viên' : '👤 Khách hàng'}
              </div>

              <div className="modal-field">
                <div className="modal-field-icon"><Mail size={14} /></div>
                <div>
                  <div className="modal-field-label">Email</div>
                  <div className="modal-field-value">{selectedUser.email}</div>
                </div>
              </div>

              <div className="modal-field">
                <div className="modal-field-icon"><Phone size={14} /></div>
                <div>
                  <div className="modal-field-label">Số điện thoại</div>
                  <div className="modal-field-value mono">{selectedUser.phone || '—'}</div>
                </div>
              </div>

              <div className="modal-field">
                <div className="modal-field-icon"><CreditCard size={14} /></div>
                <div style={{ flex: 1 }}>
                  <div className="modal-field-label">Số tài khoản</div>
                  <div className="modal-field-value mono" style={{ letterSpacing: '0.1em', fontSize: '15px', color: 'var(--ink-soft)', marginTop: '2px' }}>
                    {maskAccount(selectedUser.accountNumber)}
                  </div>
                  <div style={{ fontSize: '10.5px', color: 'var(--ink-faint)', marginTop: '4px' }}>
                    Số tài khoản được mã hóa · Chỉ hiển thị 4 số cuối
                  </div>
                </div>
              </div>

              <div className="modal-field">
                <div className="modal-field-icon"><AlertCircle size={14} /></div>
                <div>
                  <div className="modal-field-label">Trạng thái</div>
                  <div style={{ marginTop: '2px' }}>
                    {renderStatusBadge(selectedUser)}
                  </div>
                </div>
              </div>

              <div className="modal-balance">
                <div>
                  <div className="modal-balance-label">Số dư khả dụng</div>
                  <div style={{ fontSize: '11px', color: 'var(--success)', opacity: 0.75, marginTop: '2px' }}>Cập nhật theo thời gian thực</div>
                </div>
                <div className="modal-balance-value">
                  {selectedUser.balance?.toLocaleString('vi-VN')} ₫
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-md btn-ghost" onClick={() => exportUserTransactions(selectedUser)}>
                <FileSpreadsheet size={14} /> Xuất sao kê
              </button>
              {selectedUser.role !== 'admin' && (
                <>
                  <button type="button" className="btn btn-md btn-green" onClick={() => requestAddMoney(selectedUser)}>
                    <Wallet size={14} /> Nạp tiền
                  </button>
                  <button type="button" className="btn btn-md btn-red" onClick={() => requestSubtractMoney(selectedUser)}>
                    <Wallet size={14} /> Rút tiền
                  </button>
                  {selectedUser.isBlocked
                    ? <button type="button" className="btn btn-md btn-green" onClick={() => requestUnblock(selectedUser)}>
                        <Unlock size={14} /> Mở khóa tài khoản
                      </button>
                    : <button type="button" className="btn btn-md btn-red" onClick={() => requestBlock(selectedUser)}>
                        <Lock size={14} /> Khóa tài khoản
                      </button>
                  }
                </>
              )}
              <button type="button" className="btn btn-md btn-blue" onClick={() => setShowModal(false)}>
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: confirm block / unblock */}
      {confirmAction && (
        <div className="modal-overlay" onClick={(e) => { if (e.target.classList.contains('modal-overlay') && !actionLoading) setConfirmAction(null); }}>
          <div className="modal-box modal-sm">
            <div className="modal-body" style={{ paddingTop: '28px' }}>
              <div className={`confirm-icon-wrap ${confirmAction.type === 'block' ? 'danger' : 'success'}`}>
                {confirmAction.type === 'block' ? <Lock size={20} /> : <Unlock size={20} />}
              </div>
              <div className="confirm-title">
                {confirmAction.type === 'block' ? 'Khóa tài khoản này?' : 'Mở khóa tài khoản này?'}
              </div>
              <div className="confirm-desc">
                {confirmAction.type === 'block' ? (
                  <>Người dùng <b>{confirmAction.user.fullName}</b> sẽ không thể đăng nhập hoặc thực hiện giao dịch cho đến khi được mở khóa lại.</>
                ) : (
                  <>Tài khoản của <b>{confirmAction.user.fullName}</b> sẽ hoạt động trở lại bình thường ngay lập tức.</>
                )}
              </div>
            </div>
            <div className="modal-footer" style={{ paddingTop: 0 }}>
              <button type="button" className="btn btn-md btn-ghost" onClick={() => setConfirmAction(null)} disabled={actionLoading}>
                Hủy
              </button>
              <button
                type="button"
                className={`btn btn-md ${confirmAction.type === 'block' ? 'btn-danger-solid' : 'btn-success-solid'}`}
                onClick={runConfirmedAction}
                disabled={actionLoading}
              >
                {actionLoading ? 'Đang xử lý...' : confirmAction.type === 'block' ? 'Khóa tài khoản' : 'Mở khóa'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: nạp tiền / rút tiền */}
      {moneyAction && (
        <div className="modal-overlay" onClick={(e) => { if (e.target.classList.contains('modal-overlay') && !moneyLoading) setMoneyAction(null); }}>
          <div className="modal-box modal-sm">
            <div className="money-modal-head">
              <div className={`money-modal-icon ${moneyAction.type}`}>
                {moneyIsAdd ? <ArrowUpCircle size={22} /> : <ArrowDownCircle size={22} />}
              </div>
              <div style={{ flex: 1 }}>
                <div className="money-modal-title">
                  {moneyIsAdd ? 'Nạp tiền vào tài khoản' : 'Rút tiền khỏi tài khoản'}
                </div>
                <div className="money-modal-subtitle">{moneyAction.user.fullName} · {moneyAction.user.email}</div>
              </div>
              <button type="button" className="modal-close" style={{ background: 'var(--surface-strong)', color: 'var(--ink-faint)' }} onClick={() => !moneyLoading && setMoneyAction(null)} aria-label="Đóng">
                <X size={16} />
              </button>
            </div>

            <div className="modal-body" style={{ paddingTop: 0 }}>
              <div className="money-balance-row">
                <span className="label">Số dư hiện tại</span>
                <span className="value">{moneyCurrentBalance.toLocaleString('vi-VN')} ₫</span>
              </div>

              <div className="money-section-label">Chọn nhanh</div>
              <div className="money-preset-grid">
                {MONEY_PRESETS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    className={`money-preset-btn${moneyAmount === String(p) ? ` active ${moneyAction.type}` : ''}`}
                    onClick={() => { setMoneyAmount(String(p)); if (moneyError) setMoneyError(''); }}
                    disabled={moneyLoading}
                  >
                    {p.toLocaleString('vi-VN')} ₫
                  </button>
                ))}
              </div>

              <div className="money-section-label">Hoặc nhập số tiền</div>
              <div className="money-input-wrap">
                <span className="money-input-currency">₫</span>
                <input
                  className={`money-input ${moneyAction.type}`}
                  type="text"
                  inputMode="numeric"
                  autoFocus
                  placeholder="0"
                  value={formatMoneyInput(moneyAmount)}
                  onChange={handleMoneyAmountChange}
                  onKeyDown={(e) => { if (e.key === 'Enter' && !moneyLoading && moneyIsValid) runMoneyAction(); }}
                  disabled={moneyLoading}
                />
              </div>
              <div className="money-hint">
                {moneyIsAdd
                  ? 'Tối đa 500.000.000 ₫ mỗi lần nạp'
                  : `Tối đa ${Math.min(moneyCurrentBalance, 500000000).toLocaleString('vi-VN')} ₫ (số dư hiện có)`}
              </div>

              {moneyNumericAmount > 0 && (
                <div className="money-preview">
                  <div className="money-preview-row">
                    <span className="k">{moneyIsAdd ? 'Số tiền nạp' : 'Số tiền rút'}</span>
                    <span className="v">{moneyIsAdd ? '+' : '-'}{moneyNumericAmount.toLocaleString('vi-VN')} ₫</span>
                  </div>
                  <div className="money-preview-row total">
                    <span className="k">Số dư sau khi {moneyIsAdd ? 'nạp' : 'rút'}</span>
                    <span className={`v ${moneyAction.type}`}>{moneyProjectedBalance.toLocaleString('vi-VN')} ₫</span>
                  </div>
                </div>
              )}

              {moneyError && (
                <div className="money-error-box">
                  <AlertCircle size={15} style={{ flexShrink: 0, marginTop: '1px' }} />
                  <span>{moneyError}</span>
                </div>
              )}
            </div>

            <div className="modal-footer" style={{ paddingTop: 0 }}>
              <button type="button" className="btn btn-md btn-ghost" onClick={() => setMoneyAction(null)} disabled={moneyLoading}>
                Hủy
              </button>
              <button
                type="button"
                className={`btn btn-md ${moneyIsAdd ? 'btn-success-solid' : 'btn-danger-solid'}`}
                onClick={runMoneyAction}
                disabled={moneyLoading || !moneyIsValid}
              >
                {moneyLoading ? 'Đang xử lý...' : moneyIsAdd ? 'Xác nhận nạp tiền' : 'Xác nhận rút tiền'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: chi tiết giao dịch lớn + rà soát + xử lý nếu nghi ngờ */}
      {reviewNoteTx && (
        <div className="modal-overlay" onClick={(e) => { if (e.target.classList.contains('modal-overlay') && reviewingTxId !== reviewNoteTx._id) setReviewNoteTx(null); }}>
          <div className="modal-box modal-sm">
            <div className="money-modal-head">
              <div className={`money-modal-icon ${reviewNoteTx.reviewStatus === 'suspicious' ? 'subtract' : 'add'}`}>
                <AlertTriangle size={22} />
              </div>
              <div style={{ flex: 1 }}>
                <div className="money-modal-title">Giao dịch giá trị lớn</div>
                <div className="money-modal-subtitle">
                  {reviewNoteTx.reviewedByAdmin
                    ? (reviewNoteTx.reviewStatus === 'suspicious' ? 'Đã đánh dấu NGHI NGỜ — cần xử lý' : 'Đã rà soát — bình thường')
                    : 'Cần admin rà soát'}
                </div>
              </div>
              <button type="button" className="modal-close" style={{ background: 'var(--surface-strong)', color: 'var(--ink-faint)' }} onClick={() => reviewingTxId !== reviewNoteTx._id && setReviewNoteTx(null)} aria-label="Đóng">
                <X size={16} />
              </button>
            </div>

            <div className="modal-body" style={{ paddingTop: 0 }}>
              <div className="money-preview" style={{ marginBottom: '14px' }}>
                <div className="money-preview-row">
                  <span className="k">Người gửi</span>
                  <span className="v">{reviewNoteTx.fromName || '—'} · {maskAccount(reviewNoteTx.fromAccount)}</span>
                </div>
                <div className="money-preview-row">
                  <span className="k">Người nhận</span>
                  <span className="v">{reviewNoteTx.toName || '—'} · {maskAccount(reviewNoteTx.toAccount)}</span>
                </div>
                <div className="money-preview-row">
                  <span className="k">Nội dung</span>
                  <span className="v" style={{ fontWeight: 500 }}>{reviewNoteTx.description || '—'}</span>
                </div>
                <div className="money-preview-row">
                  <span className="k">Thời gian</span>
                  <span className="v" style={{ fontWeight: 500 }}>{new Date(reviewNoteTx.createdAt).toLocaleString('vi-VN')}</span>
                </div>
                <div className="money-preview-row total">
                  <span className="k">Số tiền</span>
                  <span className="v subtract">{Number(reviewNoteTx.amount).toLocaleString('vi-VN')} ₫</span>
                </div>
              </div>

              {!reviewNoteTx.reviewedByAdmin && (
                <div style={{ fontSize: '12.5px', color: 'var(--ink-soft)', lineHeight: 1.55, background: '#FAF6EC', border: '1px solid rgba(149,117,60,0.25)', borderRadius: '10px', padding: '11px 13px', marginBottom: '16px' }}>
                  Giao dịch vượt ngưỡng {LARGE_TX_THRESHOLD.toLocaleString('vi-VN')} ₫ — hãy kiểm tra người gửi/nhận có bất thường không (tài khoản mới tạo, chuyển ngay sau khi nạp tiền, mô tả đáng ngờ...) rồi kết luận bên dưới.
                </div>
              )}

              <div className="money-section-label">Ghi chú rà soát {reviewNoteTx.reviewStatus === 'suspicious' ? '(lý do nghi ngờ)' : '(tuỳ chọn)'}</div>
              <textarea
                value={reviewNoteText}
                onChange={(e) => setReviewNoteText(e.target.value)}
                placeholder="VD: Tài khoản nhận vừa tạo hôm nay, chuyển ngay sau khi nạp tiền lớn..."
                rows={3}
                style={{
                  width: '100%', resize: 'vertical', padding: '11px 13px', borderRadius: '10px',
                  border: '1.5px solid var(--line)', fontSize: '13px', fontFamily: 'inherit', color: 'var(--ink)',
                  boxSizing: 'border-box', marginBottom: '6px', outline: 'none',
                }}
              />

              {reviewNoteTx.reviewedByAdmin && (
                <div style={{ fontSize: '11.5px', color: 'var(--ink-faint)', marginBottom: '16px' }}>
                  Rà soát lần gần nhất bởi <b style={{ color: 'var(--ink-soft)' }}>{reviewNoteTx.reviewedByName || 'Admin'}</b>
                  {reviewNoteTx.reviewedAt ? ` · ${new Date(reviewNoteTx.reviewedAt).toLocaleString('vi-VN')}` : ''}
                </div>
              )}

              {reviewNoteTx.reviewStatus === 'suspicious' && (
                <div className="money-error-box" style={{ marginBottom: 0 }}>
                  <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: '1px' }} />
                  <span>
                    Giao dịch đang bị đánh dấu nghi ngờ. Nếu xác định có gian lận, hãy khóa ngay tài khoản liên quan để chặn giao dịch tiếp theo.
                    {' '}
                    {reviewNoteTx.fromUserId ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-danger-solid"
                        style={{ marginTop: '9px' }}
                        onClick={() => blockSenderFromReview(reviewNoteTx)}
                      >
                        <Lock size={12} /> Khóa tài khoản người gửi ngay
                      </button>
                    ) : (
                      <div style={{ marginTop: '6px', fontStyle: 'italic' }}>(Giao dịch từ SYSTEM — không có tài khoản người gửi để khóa)</div>
                    )}
                  </span>
                </div>
              )}
            </div>

            <div className="modal-footer" style={{ paddingTop: 0, justifyContent: 'space-between' }}>
              <button type="button" className="btn btn-md btn-ghost" onClick={() => setReviewNoteTx(null)} disabled={reviewingTxId === reviewNoteTx._id}>
                Đóng
              </button>
              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-md btn-danger-solid"
                  onClick={() => markTransactionReviewed(reviewNoteTx, 'suspicious')}
                  disabled={reviewingTxId === reviewNoteTx._id}
                >
                  <AlertTriangle size={14} />
                  {reviewingTxId === reviewNoteTx._id ? 'Đang xử lý...' : 'Đánh dấu nghi ngờ'}
                </button>
                <button
                  type="button"
                  className="btn btn-md btn-success-solid"
                  onClick={() => markTransactionReviewed(reviewNoteTx, 'normal')}
                  disabled={reviewingTxId === reviewNoteTx._id}
                >
                  <CheckCircle2 size={14} />
                  {reviewingTxId === reviewNoteTx._id ? 'Đang xử lý...' : 'Bình thường'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

/* ============================================================
   Small shared UI helpers
============================================================ */
function EmptyState({ icon, title, desc, style }) {
  return (
    <div className="empty-state" style={style}>
      <div className="empty-state-icon">{icon}</div>
      <div className="empty-state-title">{title}</div>
      {desc && <div className="empty-state-desc">{desc}</div>}
    </div>
  );
}

// Thanh phân trang dùng chung cho các bảng dài (Người dùng, Nạp/rút tiền,
// Giao dịch) — phân trang phía client vì dữ liệu tổng hợp (thống kê, biểu đồ,
// xuất Excel) trên Dashboard vẫn cần load toàn bộ danh sách; phân trang chỉ
// để KHÔNG render hàng nghìn dòng <tr> cùng lúc, tránh trang bị đơ.
function TablePagination({ page, setPage, totalItems, pageSize }) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems <= pageSize) return null;

  const from = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalItems);

  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 24px', borderTop: '1px solid var(--line)' }}>
      <span style={{ fontSize: '12px', color: 'var(--ink-faint)' }}>
        Hiển thị {from}–{to} / {totalItems}
      </span>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        <button type="button" className="btn btn-sm btn-ghost" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
          Trang trước
        </button>
        <span style={{ fontSize: '12px', color: 'var(--ink-soft)', fontWeight: 700, minWidth: '70px', textAlign: 'center' }}>
          {page} / {totalPages}
        </span>
        <button type="button" className="btn btn-sm btn-ghost" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
          Trang sau
        </button>
      </div>
    </div>
  );
}

function SkeletonRows({ cols, rows }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr className="skeleton-row" key={r}>
          {Array.from({ length: cols }).map((__, c) => (
            <td key={c}><div className="skeleton-bar" style={{ width: c === 0 ? '24px' : '80%' }} /></td>
          ))}
        </tr>
      ))}
    </>
  );
}

/* ============================================================
   Mini 7-day activity chart (transaction count) — no chart lib
   needed, just an inline SVG bar chart in the page palette.
============================================================ */
function WeeklyActivityChart({ data, gradId = 'adminBarGrad', colorFrom = '#3E6BD6', colorTo = '#6E93E8' }) {
  const W = 640, H = 120, PAD = 10;
  const max = Math.max(1, ...data.map((d) => d.count));
  const barW = (W - PAD * 2) / data.length - 10;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} style={{ display: 'block', overflow: 'visible' }}>
      {data.map((d, i) => {
        const h = (d.count / max) * (H - 30);
        const x = PAD + i * ((W - PAD * 2) / data.length) + 5;
        const y = H - 24 - h;
        return (
          <g key={i}>
            <rect
              x={x} y={y} width={barW} height={Math.max(h, 3)} rx={6}
              fill={d.count > 0 ? `url(#${gradId})` : 'rgba(22,35,61,0.08)'}
            />
            <text x={x + barW / 2} y={H - 6} textAnchor="middle" fontSize="10.5" fill="#8A93A3" fontWeight="600">
              {d.label}
            </text>
            {d.count > 0 && (
              <text x={x + barW / 2} y={y - 6} textAnchor="middle" fontSize="11" fill="#16233D" fontWeight="700">
                {d.count}
              </text>
            )}
          </g>
        );
      })}
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={colorFrom} />
          <stop offset="100%" stopColor={colorTo} />
        </linearGradient>
      </defs>
    </svg>
  );
}

/* Mini ring gauge — dùng cho tỷ lệ tài khoản hoạt động */
function RingGauge({ pct, size = 56, stroke = 6, color = '#2F6F52' }) {
  const r = (size - stroke) / 2, circ = 2 * Math.PI * r;
  return (
    <svg width={size} height={size}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(22,35,61,0.08)" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={circ} strokeDashoffset={circ * (1 - pct / 100)} strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dashoffset 1s ease' }} />
      <text x={size / 2} y={size / 2 + 4} textAnchor="middle" fontSize="13" fontWeight="700" fill="#16233D" fontFamily="'Source Serif 4', serif">
        {pct}%
      </text>
    </svg>
  );
}

/* Mini donut — dùng cho tỷ lệ trạng thái người dùng */
function MiniDonut({ segments, size = 120 }) {
  const r = 44, cx = size / 2, cy = size / 2, circ = 2 * Math.PI * r;
  let offset = 0;
  const total = Math.max(1, segments.reduce((s, sg) => s + sg.value, 0));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(22,35,61,0.06)" strokeWidth="16" />
      {segments.map((sg, i) => {
        const pct = sg.value / total, dash = pct * circ;
        const el = (
          <circle key={i} cx={cx} cy={cy} r={r} fill="none" stroke={sg.color} strokeWidth="16"
            strokeDasharray={`${dash} ${circ - dash}`} strokeDashoffset={-offset * circ}
            transform={`rotate(-90 ${cx} ${cy})`} />
        );
        offset += pct;
        return el;
      })}
      <text x={cx} y={cy - 2} textAnchor="middle" fill="#16233D" fontSize="17" fontWeight="700" fontFamily="'Source Serif 4', serif">
        {Math.round((segments[0]?.value / total) * 100)}%
      </text>
      <text x={cx} y={cy + 15} textAnchor="middle" fill="#8A93A3" fontSize="9" fontWeight="600">
        {segments[0]?.label}
      </text>
    </svg>
  );
}