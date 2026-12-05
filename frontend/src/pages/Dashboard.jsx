import { useEffect, useState, useRef } from 'react';
import axios from '../api/axios';
import { Link, useNavigate } from 'react-router-dom';
import {
  Send, History as HistoryIcon, PiggyBank, QrCode, Wallet, Smartphone,
  Receipt, Landmark, Bell, Eye, EyeOff, ArrowUpRight, ArrowDownLeft,
  TrendingUp, TrendingDown, ChevronRight, ShieldCheck, Gift, Award,
  Plus, CreditCard, Sparkles, BadgePercent, Zap, Flame, Newspaper,
  Clock, Users, PlaneTakeoff, GraduationCap, HeartPulse, Car,
  Calendar, MapPin, Download, HelpCircle, MessageCircle,
  Coins, Building2, Copy, Shirt, Clapperboard, ShoppingBag, Film, Music, Palette, Coffee,
} from 'lucide-react';
import PromotionModal from '../components/PromotionModal';

/* ============================================================
   HELPERS
============================================================ */
const fmt  = (n) => Math.round(n || 0).toLocaleString('vi-VN');
const fmtM = (n) => {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}tr`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}k`;
  return String(Math.round(n || 0));
};
const normalizeAccount = (v) => String(v ?? '').trim();
const getAccountTail = (v, len = 4) => String(v ?? '').replace(/[^0-9]/g, '').slice(-len);
const isSameAccount = (a, b) => {
  const na = normalizeAccount(a), nb = normalizeAccount(b);
  if (na && nb && na === nb) return true;
  const ta = getAccountTail(na), tb = getAccountTail(nb);
  return Boolean(ta) && Boolean(tb) && ta === tb;
};

/* Tint tokens used for functional color-coding (chart categories, quick
   actions, contact avatars). Kept vivid on purpose for visual variety —
   the rest of the UI stays close to the calm palette used on the Profile
   page (ink navy + brass), this is where the page gets its "sinh động". */
const TINT = {
  sapphire: { fg: '#3E6BD6', bg: '#EAF0FC' },
  gold:     { fg: '#7A5F2F', bg: '#FAF6EC' },
  success:  { fg: '#2F6F52', bg: '#EAF3EE' },
  danger:   { fg: '#A8462E', bg: '#FBECE8' },
};


/* ============================================================
   MINI SVG CHARTS (recolored for a light card surface)
============================================================ */
function AreaChart({ data, activeIdx, onSelect, accent = '#3E6BD6', height = 108 }) {
  const W = 320, H = height, PX = 6, PY = 14;
  const max = Math.max(...data), min = Math.min(...data) * 0.85, range = max - min || 1;
  const pts = data.map((v, i) => [
    PX + (i / (data.length - 1)) * (W - PX * 2),
    PY + (1 - (v - min) / range) * (H - PY * 2),
  ]);
  const line = pts.reduce((acc, [x, y], i) => {
    if (i === 0) return `M${x},${y}`;
    const [px, py] = pts[i - 1];
    return `${acc} C${px + (x - px) / 2},${py} ${px + (x - px) / 2},${y} ${x},${y}`;
  }, '');
  const area = `${line} L${pts.at(-1)[0]},${H} L${pts[0][0]},${H} Z`;
  const [ax, ay] = pts[activeIdx] || pts[0];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <linearGradient id="ynArea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.20" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#ynArea)" />
      {[0.3, 0.65].map((t) => (
        <line key={t} x1={PX} x2={W - PX} y1={PY + t * (H - PY * 2)} y2={PY + t * (H - PY * 2)}
          stroke="rgba(22,35,61,0.08)" strokeDasharray="3 4" />
      ))}
      <path d={line} fill="none" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
      {pts.map(([x, y], i) => (
        <g key={i} onClick={() => onSelect(i)} style={{ cursor: 'pointer' }}>
          <rect x={x - 14} y={0} width={28} height={H} fill="transparent" />
          {i === activeIdx ? (
            <circle cx={x} cy={y} r={5.5} fill="#FFFFFF" stroke={accent} strokeWidth="2.6" />
          ) : (
            <circle cx={x} cy={y} r={2.5} fill="rgba(22,35,61,0.2)" />
          )}
        </g>
      ))}
      {(() => {
        const tx = Math.min(Math.max(ax, 26), W - 26);
        const ty = Math.max(ay - 30, 4);
        return (
          <g>
            <rect x={tx - 26} y={ty} width={52} height={20} rx={6} fill={accent} />
            <text x={tx} y={ty + 14} textAnchor="middle" fill="#FFFFFF" fontSize="10.5" fontWeight="700">
              {fmtM(data[activeIdx] * 10_000)}
            </text>
          </g>
        );
      })()}
    </svg>
  );
}

function DonutChart({ segments, size = 108 }) {
  const r = 40, cx = size / 2, cy = size / 2, circ = 2 * Math.PI * r;
  let offset = 0;
  const total = segments.reduce((s, sg) => s + sg.value, 0);
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="rgba(22,35,61,0.07)" strokeWidth="16" />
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
      <text x={cx} y={cy - 3} textAnchor="middle" fill="#16233D" fontSize="16" fontWeight="700" fontFamily="'Source Serif 4', serif">
        {Math.round((segments[0]?.value / total) * 100)}%
      </text>
      <text x={cx} y={cy + 14} textAnchor="middle" fill="#8A93A3" fontSize="8.5" fontWeight="600">
        {segments[0]?.label}
      </text>
    </svg>
  );
}

function Ring({ pct, size = 54, stroke = 6, color = '#7A5F2F' }) {
  const r = (size - stroke) / 2, circ = 2 * Math.PI * r;
  return (
    <svg width={size} height={size}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(22,35,61,0.1)" strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={circ} strokeDashoffset={circ * (1 - pct / 100)} strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dashoffset 1s ease' }} />
    </svg>
  );
}

/* ============================================================
   STATIC DEMO DATA (giữ nguyên số liệu để dễ thay bằng API thật)
============================================================ */
const MONTHS = ['T1','T2','T3','T4','T5','T6','T7','T8','T9','T10','T11','T12'];
const spendingData = [320,410,370,520,490,600,440,610,570,720,530,680];
const incomeData   = [900,900,900,950,900,1050,900,900,920,900,900,960];

const spendCategories = [
  { label: 'Ăn uống',   value: 38, color: '#C9973D' },
  { label: 'Mua sắm',   value: 27, color: '#3E6BD6' },
  { label: 'Di chuyển', value: 15, color: '#2F6F52' },
  { label: 'Hóa đơn',   value: 12, color: '#C15B3E' },
  { label: 'Khác',      value: 8,  color: 'rgba(22,35,61,0.16)' },
];

const quickActions = [
  { label: 'Chuyển tiền', icon: <Send size={17} strokeWidth={2.2} />,        link: '/transfer', tint: 'sapphire' },
  { label: 'QR Pay',      icon: <QrCode size={17} strokeWidth={2.2} />,      link: '/qr',       tint: 'gold' },
  { label: 'Nạp tiền',    icon: <Wallet size={17} strokeWidth={2.2} />,      link: '/wallet',   tint: 'success' },
  { label: 'Lịch sử',     icon: <HistoryIcon size={17} strokeWidth={2.2} />, link: '/history',  tint: 'danger' },
  { label: 'Tiết kiệm',   icon: <PiggyBank size={17} strokeWidth={2.2} />,   link: '/saving',   tint: 'gold' },
  { label: 'Hóa đơn',     icon: <Receipt size={17} strokeWidth={2.2} />,     link: '/payment',  tint: 'sapphire' },
  { label: 'Nạp ĐT',      icon: <Smartphone size={17} strokeWidth={2.2} />,  link: '/topup',    tint: 'success' },
  { label: 'Vay vốn',     icon: <Landmark size={17} strokeWidth={2.2} />,    link: '/loan',     tint: 'danger' },
];

/* Ưu đãi dạng thẻ ngang — mở rộng thành dải cuộn ngang cho sinh động */
const promos = [
  { key: 'hoan-5-visa',          title: 'Hoàn 5% VISA',      desc: 'Thanh toán online mọi lúc',      tag: 'Nổi bật', icon: <CreditCard size={18} />,  tint: 'gold' },
  { key: 'lai-suat-8-2',         title: 'Lãi suất 8.2%',     desc: 'Gửi tiết kiệm kỳ hạn 12 tháng',  tag: 'Mới',     icon: <PiggyBank size={18} />,   tint: 'success' },
  { key: 'mien-phi-atm',         title: 'Miễn phí ATM',      desc: 'Rút tiền toàn hệ thống',         tag: '',        icon: <Wallet size={18} />,      tint: 'sapphire' },
  { key: 'giam-20-ve-may-bay',   title: 'Giảm 20% vé máy bay', desc: 'Thanh toán qua QR Pay',        tag: 'Hot',     icon: <PlaneTakeoff size={18} />, tint: 'danger' },
  { key: 'hoc-phi-tra-gop-0',    title: 'Học phí trả góp 0%', desc: 'Liên kết 50+ trường đại học',   tag: '',        icon: <GraduationCap size={18} />, tint: 'gold' },
  { key: 'bao-hiem-suc-khoe',    title: 'Bảo hiểm sức khỏe -30%', desc: 'Đăng ký online trong 5 phút', tag: 'Giới hạn', icon: <HeartPulse size={18} />, tint: 'success' },
];

/* Banner quảng cáo tự chạy phía dưới hero — vẫn giữ nền màu đậm để
   nổi bật như một tấm poster, tương phản có chủ đích với nền sáng
   của trang. Chạy liên tục, không dừng khi rê chuột, để cảm giác
   luôn "sống" và sinh động như một mặt tiền quảng cáo thật. */
/* Ảnh nền THẬT cho từng banner — lấy từ Unsplash, đúng chủ đề nội dung (thẻ
   tín dụng ra ảnh thẻ thật, vay mua xe ra ảnh ô tô thật, hòa nhạc ra ảnh
   concert thật...), không còn chỉ là gradient màu trơn như trước. */
const bannerSlides = [
  {
    title: 'Mở thẻ tín dụng YN Platinum',
    desc: 'Hoàn tiền 8% cho chi tiêu online trong 3 tháng đầu, miễn phí thường niên năm đầu tiên.',
    cta: 'Mở thẻ ngay',
    tint: '#17335F',
    accent: '#E0BE7E',
    img: 'https://images.unsplash.com/photo-1560472355-536de3962603?auto=format&fit=crop&w=1200&q=70',
  },
  {
    title: 'Vay tiêu dùng lãi suất 0% ba tháng đầu',
    desc: 'Giải ngân trong 24 giờ, không cần tài sản đảm bảo, hạn mức lên đến 200 triệu đồng.',
    cta: 'Đăng ký vay',
    tint: '#1F3D2C',
    accent: '#8FE0B0',
    img: 'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?auto=format&fit=crop&w=1200&q=70',
  },
  {
    title: 'Bảo hiểm sức khỏe YN Care',
    desc: 'Bảo vệ cả gia đình chỉ từ 99.000đ/tháng, bồi thường trực tuyến trong 48 giờ.',
    cta: 'Tìm hiểu thêm',
    tint: '#4A2A20',
    accent: '#F0AE96',
    img: 'https://images.unsplash.com/photo-1532938911079-1b06ac7ceec7?auto=format&fit=crop&w=1200&q=70',
  },
  {
    title: 'Đầu tư chứng chỉ quỹ YNFUND',
    desc: 'Lợi nhuận kỳ vọng 12–18%/năm, bắt đầu chỉ với 500.000đ, rút vốn linh hoạt.',
    cta: 'Khám phá quỹ',
    tint: '#1A2438',
    accent: '#8FACF0',
    img: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=1200&q=70',
  },
  {
    title: 'Vay mua ô tô lãi suất từ 6.5%',
    desc: 'Duyệt hồ sơ trong ngày, hỗ trợ tới 85% giá trị xe, thủ tục hoàn toàn online.',
    cta: 'Tính khoản vay',
    tint: '#3B2A17',
    accent: '#E8C088',
    img: 'https://images.unsplash.com/photo-1489824904134-891ab64532f1?auto=format&fit=crop&w=1200&q=70',
  },
  {
    title: 'Săn deal cuối tuần cùng YN Pay',
    desc: 'Giảm đến 50% tại hơn 2.000 cửa hàng ăn uống, giải trí và mua sắm đối tác.',
    cta: 'Săn ưu đãi',
    tint: '#5C1F3A',
    accent: '#F5A8BE',
    img: 'https://images.unsplash.com/photo-1582570705862-93fdac879b4a?auto=format&fit=crop&w=1200&q=70',
  },
  {
    title: 'Tuần lễ thời trang: hoàn 15% mọi thương hiệu',
    desc: 'Thanh toán bằng thẻ YN tại các cửa hàng thời trang đối tác trên toàn quốc.',
    cta: 'Sắm ngay',
    tint: '#4A1942',
    accent: '#E8BEE0',
    img: 'https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=1200&q=70',
  },
  {
    title: 'Bộ sưu tập thu đông: giảm đến 40%',
    desc: 'Áp dụng cho các nhãn hàng thời trang cao cấp liên kết khi thanh toán qua thẻ YN.',
    cta: 'Khám phá bộ sưu tập',
    tint: '#3A1030',
    accent: '#F0C8D8',
    img: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1200&q=70',
  },
  {
    title: 'Combo vé xem phim chỉ từ 45.000đ',
    desc: 'Áp dụng cuối tuần tại các cụm rạp liên kết, mua vé ngay trong ứng dụng.',
    cta: 'Đặt vé ngay',
    tint: '#1B1E33',
    accent: '#A8BCF0',
    img: 'https://images.unsplash.com/photo-1608170825938-a8ea0305d46c?auto=format&fit=crop&w=1200&q=70',
  },
  {
    title: 'Phim bom tấn cuối tuần: hoàn 20% vé xem',
    desc: 'Áp dụng cho suất chiếu tối thứ Sáu – Chủ nhật tại các rạp đối tác toàn quốc.',
    cta: 'Xem lịch chiếu',
    tint: '#241030',
    accent: '#D0B0F0',
    img: 'https://images.unsplash.com/photo-1688678004647-945d5aaf91c1?auto=format&fit=crop&w=1200&q=70',
  },
  {
    title: 'Ưu đãi vé xem hoà nhạc & sự kiện âm nhạc',
    desc: 'Giảm 20% khi thanh toán qua QR Pay cho các đêm nhạc hội trong tháng này.',
    cta: 'Xem lịch diễn',
    tint: '#3A1A4A',
    accent: '#D4B4F0',
    img: 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&w=1200&q=70',
  },
  {
    title: 'Tuần lễ làm đẹp: hoàn tiền tới 12%',
    desc: 'Áp dụng tại các spa, thẩm mỹ viện và chuỗi cửa hàng mỹ phẩm đối tác.',
    cta: 'Khám phá ưu đãi',
    tint: '#4A2438',
    accent: '#F5BAD0',
    img: 'https://images.unsplash.com/photo-1580870069867-74c57ee1bb07?auto=format&fit=crop&w=1200&q=70',
  },
];

/* Sản phẩm & dịch vụ nổi bật */
const featuredServices = [
  { key: 'the-tin-dung',       title: 'Thẻ tín dụng',    desc: 'Hoàn tiền & tích điểm mọi giao dịch', icon: <CreditCard size={19} strokeWidth={2.2} />, tint: 'gold' },
  { key: 'vay-tieu-dung',      title: 'Vay tiêu dùng',   desc: 'Giải ngân nhanh trong 24 giờ',        icon: <Landmark size={19} strokeWidth={2.2} />,   tint: 'success' },
  { key: 'bao-hiem-so',        title: 'Bảo hiểm số',     desc: 'Bảo vệ tài chính cho cả gia đình',    icon: <ShieldCheck size={19} strokeWidth={2.2} />, tint: 'danger' },
  { key: 'dau-tu-quy-mo',      title: 'Đầu tư quỹ mở',   desc: 'Sinh lời thụ động, rút linh hoạt',    icon: <TrendingUp size={19} strokeWidth={2.2} />, tint: 'sapphire' },
  { key: 'vay-mua-xe',         title: 'Vay mua xe',      desc: 'Duyệt hồ sơ trong ngày',              icon: <Car size={19} strokeWidth={2.2} />,        tint: 'gold' },
  { key: 'tra-gop-hoc-phi',    title: 'Trả góp học phí', desc: 'Lãi suất 0% cho sinh viên',           icon: <GraduationCap size={19} strokeWidth={2.2} />, tint: 'success' },
  { key: 'uu-dai-doi-tac',     title: 'Ưu đãi đối tác',  desc: 'Hoàn tiền tại 2.000+ cửa hàng',       icon: <BadgePercent size={19} strokeWidth={2.2} />, tint: 'danger' },
  { key: 'gioi-thieu-ban-be',  title: 'Giới thiệu bạn bè', desc: 'Nhận 100.000đ mỗi lượt mời',        icon: <Users size={19} strokeWidth={2.2} />,      tint: 'sapphire' },
];

/* Dải đối tác chạy marquee cho sinh động */
const partnerStrip = [
  'CGV Cinemas', 'Grab', 'Shopee', 'Circle K', 'The Coffee House', 'Lazada', 'Highlands Coffee', 'Tiki', 'Baemin',
];
const partnerStrip2 = [
  'Traveloka', 'Lotteria', 'Vinmart', 'Bách Hóa Xanh', 'Guardian', 'Pharmacity', 'Katinat', 'Phúc Long', 'Điện Máy Xanh',
];
const partnerStrip3 = [
  'Zara', 'Uniqlo', 'H&M', 'Lotte Cinema', 'Galaxy Cinema', 'Charles & Keith', 'BHD Star', 'Coach', 'Routine',
];

const fxRates = [
  { code: 'USD', flag: '🇺🇸', sell: 25_620, chg: 0.12 },
  { code: 'EUR', flag: '🇪🇺', sell: 27_510, chg: -0.08 },
  { code: 'JPY', flag: '🇯🇵', sell: 165.2,  chg: 0.24 },
];

const marketTicker = [
  { code: 'VN-INDEX', val: '1,268.4', chg: '+0.86%', up: true },
  { code: 'VÀNG SJC', val: '89.2tr', chg: '+0.32%', up: true },
  { code: 'BTC', val: '$97,420', chg: '-1.14%', up: false },
  { code: 'ETH', val: '$3,610', chg: '+2.05%', up: true },
  { code: 'HPG', val: '27,300', chg: '+1.11%', up: true },
  { code: 'VCB', val: '91,800', chg: '-0.44%', up: false },
];

const newsItems = [
  {
    title: 'Ngân hàng Nhà nước giữ nguyên lãi suất điều hành',
    desc: 'Ổn định mặt bằng lãi suất huy động và cho vay trong quý tới, hỗ trợ tăng trưởng tín dụng.',
    tag: 'Chính sách', time: '2 giờ trước',
  },
  {
    title: 'YN Banking ra mắt tính năng tiết kiệm tự động',
    desc: 'Tự động trích một phần thu nhập mỗi tháng vào sổ tiết kiệm theo mục tiêu cá nhân.',
    tag: 'Sản phẩm', time: '5 giờ trước',
  },
  {
    title: 'Thị trường chứng khoán khởi sắc phiên đầu tuần',
    desc: 'VN-Index tăng hơn 10 điểm nhờ dòng tiền khối ngoại quay lại nhóm ngân hàng, bất động sản.',
    tag: 'Thị trường', time: '1 ngày trước',
  },
];

const missions = [
  { label: 'Giao dịch 3 lần trong tuần', reward: '+200 điểm', pct: 66 },
  { label: 'Mời 1 bạn bè mới', reward: '+500 điểm', pct: 20 },
  { label: 'Thanh toán hóa đơn tháng này', reward: '+150 điểm', pct: 100 },
];

/* Mục tiêu tiết kiệm (hũ tiết kiệm) */
const savingGoals = [
  { name: 'Du lịch Nhật Bản', target: 40_000_000, current: 27_600_000, color: '#3E6BD6', icon: <PlaneTakeoff size={16} /> },
  { name: 'Quỹ dự phòng',     target: 60_000_000, current: 51_000_000, color: '#2F6F52', icon: <ShieldCheck size={16} /> },
  { name: 'Mua xe máy mới',   target: 35_000_000, current: 9_800_000,  color: '#C9973D', icon: <Car size={16} /> },
  { name: 'Học khóa online',  target: 8_000_000,  current: 8_000_000,  color: '#A8462E', icon: <GraduationCap size={16} /> },
];

/* Hóa đơn & khoản sắp đến hạn */
const upcomingBills = [
  { name: 'Tiền điện EVN',        due: '18/09', amount: 842_000,   status: 'due', icon: <Zap size={17} /> },
  { name: 'Internet FPT',         due: '20/09', amount: 315_000,   status: 'due', icon: <Wallet size={17} /> },
  { name: 'Trả góp thẻ tín dụng', due: '25/09', amount: 2_100_000, status: 'scheduled', icon: <CreditCard size={17} /> },
  { name: 'Bảo hiểm YN Care',     due: '30/09', amount: 99_000,    status: 'scheduled', icon: <HeartPulse size={17} /> },
];

/* Danh mục đầu tư tóm tắt */
const portfolio = [
  { name: 'Quỹ YNFUND Cân bằng', value: 18_400_000, chg: 4.2, color: '#3E6BD6' },
  { name: 'Chứng chỉ vàng SJC',  value: 12_100_000, chg: 1.1, color: '#C9973D' },
  { name: 'Cổ phiếu VCB',        value: 6_750_000,  chg: -0.8, color: '#2F6F52' },
];
const portfolioTotal = portfolio.reduce((s, p) => s + p.value, 0);

/* Thông báo gần đây */
const notifications = [
  { text: 'Tài khoản của bạn vừa nhận 2.500.000đ từ Thế Nghĩa', time: '10 phút trước', icon: <ArrowDownLeft size={15} />, tint: 'success' },
  { text: 'Hóa đơn tiền điện sắp đến hạn thanh toán', time: '1 giờ trước', icon: <Bell size={15} />, tint: 'gold' },
  { text: 'Bạn vừa tích thêm 45 điểm thưởng YN Gold', time: '3 giờ trước', icon: <Award size={15} />, tint: 'sapphire' },
  { text: 'Đăng nhập mới từ thiết bị iPhone 15', time: 'Hôm qua', icon: <ShieldCheck size={15} />, tint: 'danger' },
];

/* Thẻ tín dụng nổi bật — dải cuộn ngang */
const creditCards = [
  { name: 'YN Platinum Cashback', desc: 'Hoàn 8% chi tiêu online', color: 'linear-gradient(135deg,#17335F,#0F2242)', accent: '#C9973D' },
  { name: 'YN Travel Miles',      desc: 'x3 dặm bay mọi giao dịch', color: 'linear-gradient(135deg,#1A2438,#101826)', accent: '#6E93E8' },
  { name: 'YN Student Free',      desc: 'Miễn phí thường niên trọn đời', color: 'linear-gradient(135deg,#1F3D2C,#142A1E)', accent: '#6FCF97' },
];

/* Chi nhánh / ATM gần bạn */
const nearbyBranches = [
  { name: 'Chi nhánh Quận 1', dist: '0.8 km', type: 'Chi nhánh', open: true },
  { name: 'ATM Vincom Center', dist: '1.2 km', type: 'ATM', open: true },
  { name: 'Chi nhánh Bình Thạnh', dist: '2.4 km', type: 'Chi nhánh', open: false },
];

const faqItems = [
  { q: 'Làm sao để tăng hạn mức chuyển khoản?', a: 'Vào Cài đặt → Hạn mức giao dịch để yêu cầu tăng.' },
  { q: 'Quên mật khẩu phải làm sao?', a: 'Chọn "Quên mật khẩu" ở màn hình đăng nhập và xác thực OTP.' },
  { q: 'Phí chuyển khoản liên ngân hàng?', a: 'Miễn phí 100% cho mọi giao dịch trong tháng khuyến mãi.' },
];

/* Danh mục ưu đãi — thời trang, phim ảnh, ẩm thực, du lịch, làm đẹp, công nghệ */
const categoryTiles = [
  { key: 'thoi-trang', label: 'Thời trang', icon: <Shirt size={20} strokeWidth={2} />,        count: 128, tint: 'danger' },
  { key: 'phim-anh',   label: 'Phim ảnh',   icon: <Clapperboard size={20} strokeWidth={2} />, count: 64,  tint: 'sapphire' },
  { key: 'am-thuc',    label: 'Ẩm thực',    icon: <Coffee size={20} strokeWidth={2} />,       count: 210, tint: 'gold' },
  { key: 'du-lich',    label: 'Du lịch',    icon: <PlaneTakeoff size={20} strokeWidth={2} />, count: 46,  tint: 'success' },
  { key: 'lam-dep',    label: 'Làm đẹp',    icon: <Palette size={20} strokeWidth={2} />,      count: 88,  tint: 'danger' },
  { key: 'am-nhac',    label: 'Âm nhạc',    icon: <Music size={20} strokeWidth={2} />,        count: 37,  tint: 'sapphire' },
];

/* Ưu đãi rạp chiếu phim — ảnh nền THẬT theo đúng chủ đề rạp phim (không còn
   icon minh họa như trước) */
const cinemaOffers = [
  { name: 'CGV Cinemas',    desc: 'Giảm 30% vé 2D/3D suất chiếu trước 17h', tint: '#7A1F2B', accent: '#F0A8A8', img: 'https://images.unsplash.com/photo-1717915604557-94283edbcc1b?auto=format&fit=crop&w=700&q=70' },
  { name: 'Lotte Cinema',   desc: 'Combo bắp nước chỉ 39.000đ mỗi vé',      tint: '#1F2E5C', accent: '#A8C0F0', img: 'https://images.unsplash.com/photo-1635400138431-0bbde4d01484?auto=format&fit=crop&w=700&q=70' },
  { name: 'Galaxy Cinema',  desc: 'Mua 1 tặng 1 vé thứ Tư hàng tuần',       tint: '#2E1F5C', accent: '#C8A8F0', img: 'https://images.unsplash.com/photo-1668890094751-6986d0ca9dfc?auto=format&fit=crop&w=700&q=70' },
  { name: 'BHD Star',       desc: 'Hoàn 10% khi đặt vé qua QR Pay',        tint: '#5C3A1F', accent: '#F0C8A8', img: 'https://images.unsplash.com/photo-1640127249305-793865c2efe1?auto=format&fit=crop&w=700&q=70' },
];

/* Ưu đãi thời trang — ảnh nền THẬT theo đúng chủ đề thời trang/mua sắm */
const fashionOffers = [
  { name: 'Zara',            desc: 'Hoàn 8% cho đơn từ 500.000đ',     tint: '#2A2A2A', accent: '#E8C97A', img: 'https://images.unsplash.com/photo-1582719188393-bb71ca45dbb9?auto=format&fit=crop&w=700&q=70' },
  { name: 'Uniqlo',          desc: 'Giảm trực tiếp 100.000đ',         tint: '#7A1F1F', accent: '#F0A8A8', img: 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=700&q=70' },
  { name: 'Charles & Keith', desc: 'Hoàn 12% phụ kiện & giày dép',    tint: '#3A2A5C', accent: '#C8A8F0', img: 'https://plus.unsplash.com/premium_photo-1675186049366-64a655f8f537?auto=format&fit=crop&w=700&q=70' },
  { name: 'H&M',             desc: 'Miễn phí vận chuyển mọi đơn hàng', tint: '#1F3A2E', accent: '#A8E0C0', img: 'https://images.unsplash.com/photo-1557777586-f6682739fcf3?auto=format&fit=crop&w=700&q=70' },
];

/* ============================================================
   VIETLOTT MEGA 6/45 — vé số minh họa cho vui trên trang chủ
   Kết quả kỳ gần nhất lấy đúng theo dữ liệu công bố trên vietlott.vn
   (kỳ quay #01568, ngày 27/09/2026 — Chủ nhật). Vietlott quay số vào
   các ngày Thứ 4, Thứ 6, Chủ nhật, bắt đầu 18h10, nên khung giờ đó
   được dùng để tính đồng hồ đếm ngược tới kỳ kế tiếp.
============================================================ */
const LATEST_VIETLOTT_RESULT = {
  drawId: '#01568',
  drawDateLabel: '27/09/2026',
  numbers: [2, 4, 13, 25, 31, 39],
  jackpot1: 139_776_125_000,
  hasWinner: false,
  firstPrizeCount: 84,
  secondPrizeCount: 4591,
};

// Giờ quay: Thứ 4(3) / Thứ 6(5) / Chủ nhật(0), 18h10, theo giờ Việt Nam
const VIETLOTT_DRAW_WEEKDAYS = [0, 3, 5];
const VIETLOTT_DRAW_HOUR = 18;
const VIETLOTT_DRAW_MINUTE = 10;

function nextVietlottDrawUTC() {
  const nowUtcMs = Date.now();
  const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
  const vnMs = nowUtcMs + VN_OFFSET_MS;
  const vn = new Date(vnMs);

  for (let addDays = 0; addDays <= 8; addDays++) {
    const cand = new Date(vn);
    cand.setUTCDate(cand.getUTCDate() + addDays);
    cand.setUTCHours(VIETLOTT_DRAW_HOUR, VIETLOTT_DRAW_MINUTE, 0, 0);

    if (VIETLOTT_DRAW_WEEKDAYS.includes(cand.getUTCDay())) {
      const candUtcMs = cand.getTime() - VN_OFFSET_MS;
      if (candUtcMs > nowUtcMs) return candUtcMs;
    }
  }
  return nowUtcMs + 24 * 60 * 60 * 1000; // fallback, không lẽ xảy ra
}

function useCountdown(targetMs) {
  const [remain, setRemain] = useState(() => Math.max(0, targetMs - Date.now()));

  useEffect(() => {
    const t = setInterval(() => {
      setRemain(Math.max(0, targetMs - Date.now()));
    }, 1000);
    return () => clearInterval(t);
  }, [targetMs]);

  const totalSec = Math.floor(remain / 1000);
  return {
    days: Math.floor(totalSec / 86400),
    hours: Math.floor((totalSec % 86400) / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60,
  };
}

const VIETLOTT_BALL_COLORS = ['#E8483C', '#F2A93B', '#3EB27C', '#3E7BD6', '#8B5FD6', '#D63E86'];

function VietlottWidget() {
  const [drawTargetMs] = useState(() => nextVietlottDrawUTC());
  const { days, hours, minutes, seconds } = useCountdown(drawTargetMs);
  const pad = (n) => String(n).padStart(2, '0');

  return (
    <div className="vl-card">
      <div className="vl-glow vl-glow-1" />
      <div className="vl-glow vl-glow-2" />

      <div className="vl-head">
        <div className="vl-head-left">
          <div className="vl-logo">🎱</div>
          <div>
            <p className="vl-title">Vietlott Mega 6/45</p>
            <p className="vl-sub">Kỳ quay gần nhất {LATEST_VIETLOTT_RESULT.drawId} · {LATEST_VIETLOTT_RESULT.drawDateLabel}</p>
          </div>
        </div>
        <span className="vl-badge">Cho vui 🎉</span>
      </div>

      <div className="vl-balls">
        {LATEST_VIETLOTT_RESULT.numbers.map((n, i) => (
          <div className="vl-ball" key={i} style={{ background: VIETLOTT_BALL_COLORS[i % VIETLOTT_BALL_COLORS.length] }}>
            {String(n).padStart(2, '0')}
          </div>
        ))}
      </div>

      <div className="vl-jackpot-row">
        <div className="vl-jackpot">
          <p className="vl-jackpot-label">
            {LATEST_VIETLOTT_RESULT.hasWinner ? 'Jackpot đã có chủ' : 'Jackpot cộng dồn (chưa ai trúng)'}
          </p>
          <p className="vl-jackpot-amt yn-num">{fmt(LATEST_VIETLOTT_RESULT.jackpot1)} ₫</p>
        </div>
        <div className="vl-prizes">
          <p><b>{LATEST_VIETLOTT_RESULT.firstPrizeCount}</b> giải nhất</p>
          <p><b>{fmt(LATEST_VIETLOTT_RESULT.secondPrizeCount)}</b> giải nhì</p>
        </div>
      </div>

      <div className="vl-countdown">
        <p className="vl-countdown-label"><Clock size={13} /> Đếm ngược đến kỳ quay tiếp theo (18h10)</p>
        <div className="vl-clock">
          {[
            { v: days, l: 'Ngày' },
            { v: hours, l: 'Giờ' },
            { v: minutes, l: 'Phút' },
            { v: seconds, l: 'Giây' },
          ].map((u, i) => (
            <div className="vl-clock-box" key={i}>
              <span className="vl-clock-num">{pad(u.v)}</span>
              <span className="vl-clock-lbl">{u.l}</span>
            </div>
          ))}
        </div>
      </div>

      <p className="vl-note">Quay số vào Thứ 4, Thứ 6 &amp; Chủ nhật hằng tuần · Kết quả kỳ gần nhất theo công bố chính thức của Vietlott</p>
    </div>
  );
}

/* Bốc ngẫu nhiên 6 số khác nhau trong khoảng 1–45, giống thể lệ Mega 6/45 */
function drawLuckyNumbers() {
  const pool = Array.from({ length: 45 }, (_, i) => i + 1);
  const picked = [];
  for (let i = 0; i < 6; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked.sort((a, b) => a - b);
}

const VIETLOTT_SCHEDULE_DAYS = [
  { label: 'Thứ 4', weekday: 3 },
  { label: 'Thứ 6', weekday: 5 },
  { label: 'Chủ nhật', weekday: 0 },
];

/* Lịch quay số trong tuần — thẻ nhỏ đi kèm để lấp nốt khoảng trống cột phải,
   đồng thời nhắc người dùng khi nào có kỳ quay mới (giờ Việt Nam). */
function VietlottScheduleCard() {
  const vnWeekday = new Date(Date.now() + 7 * 60 * 60 * 1000).getUTCDay();

  return (
    <div className="vs-card">
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
        <Calendar size={17} color="#B54FA8" strokeWidth={2.2} />
        <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--ink)' }}>Lịch quay Vietlott tuần này</h2>
      </div>
      {VIETLOTT_SCHEDULE_DAYS.map((d) => {
        const isToday = d.weekday === vnWeekday;
        return (
          <div className="vs-row" key={d.label}>
            <span className="vs-day">{d.label}</span>
            <span className="vs-time">18:10</span>
            {isToday && <span className="vs-today">Hôm nay</span>}
          </div>
        );
      })}
      <p className="vs-note">Quay số trực tiếp trên VTV — kỳ quay tiếp theo xem đồng hồ đếm ngược bên dưới.</p>
    </div>
  );
}

function LuckyNumbersCard() {
  const [nums, setNums] = useState(() => drawLuckyNumbers());
  const [spinning, setSpinning] = useState(false);

  const handleShuffle = () => {
    setSpinning(true);
    setNums(drawLuckyNumbers());
    setTimeout(() => setSpinning(false), 350);
  };

  return (
    <div className="lk-card">
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
        <Sparkles size={17} color="#B54FA8" strokeWidth={2.2} />
        <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--ink)' }}>Dãy số may mắn hôm nay</h2>
      </div>
      <p className="lk-desc">Bốc thử một dãy số Mega 6/45 cho vui — không phải dự đoán, không đại diện cho kết quả thật.</p>
      <div className={`lk-balls ${spinning ? 'lk-spin' : ''}`}>
        {nums.map((n, i) => (
          <span className="lk-ball" key={i} style={{ background: VIETLOTT_BALL_COLORS[i % VIETLOTT_BALL_COLORS.length] }}>
            {String(n).padStart(2, '0')}
          </span>
        ))}
      </div>
      <button type="button" className="lk-btn" onClick={handleShuffle}>
        <Sparkles size={14} /> Quay số khác
      </button>
    </div>
  );
}

function BannerCarousel({ slides }) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setIdx((i) => (i + 1) % slides.length), 3400);
    return () => clearInterval(t);
  }, [slides.length]);

  return (
    <div className="yn-banner">
      <div className="yn-banner-live"><span className="yn-banner-live-dot" />LIVE ƯU ĐÃI</div>
      <div className="yn-banner-track" style={{ transform: `translateX(-${idx * 100}%)` }}>
        {slides.map((s, i) => (
          <div
            className="yn-banner-slide"
            key={i}
            style={{
              backgroundImage: `linear-gradient(100deg, ${s.tint}F2 0%, ${s.tint}E0 32%, ${s.tint}70 58%, ${s.tint}20 82%), ` +
                `linear-gradient(to top, rgba(0,0,0,0.4), rgba(0,0,0,0) 45%), ` +
                `url(${s.img})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
            }}
          >
            <div className="yn-banner-content">
              <h3 style={{ color: s.accent }}>{s.title}</h3>
              <p>{s.desc}</p>
              <span className="yn-banner-cta" style={{ borderColor: s.accent, color: s.accent }}>{s.cta}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="yn-banner-dots">
        {slides.map((_, i) => (
          <button
            key={i}
            className={`yn-banner-dot ${i === idx ? 'active' : ''}`}
            onClick={() => setIdx(i)}
            aria-label={`Xem quảng cáo ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

/* ============================================================
   DASHBOARD
============================================================ */
export default function Dashboard() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [showBal, setShowBal] = useState(true);
  const [chartTab, setChartTab] = useState('spend');
  const [activeMonth, setActiveMonth] = useState(11);
  const [recentTx, setRecentTx] = useState([]);
  const [stats, setStats] = useState(null); // { currentMonth: { income, expense, net, txCount }, ... } — dữ liệu thật từ /transaction/stats
  const loadedOnce = useRef(false);

  // Modal "ưu đãi liên quan" — mở khi bấm vào 1 card danh mục / ưu đãi cho bạn /
  // sản phẩm & dịch vụ. null = đang đóng. { key, title } = đang mở cho card đó.
  const [promoModal, setPromoModal] = useState(null);
  const openPromo = (key, title) => setPromoModal({ key, title });

  useEffect(() => {
    axios.get('/users/profile').then((r) => setProfile(r.data)).catch(() => {});
    axios.get('/transaction/history').then((r) => {
      setRecentTx((r.data || []).slice(0, 4));
      loadedOnce.current = true;
    }).catch(() => { loadedOnce.current = true; });
    axios.get('/transaction/stats').then((r) => setStats(r.data)).catch(() => {});
  }, []);

  const acct = normalizeAccount(profile?.accountNumber || '');
  const balance = profile?.balance ?? 48_350_000;
  // Thu nhập/chi tiêu tháng này + số giao dịch — lấy từ dữ liệu giao dịch thật
  // (route /transaction/stats), không còn số mẫu cố định như trước.
  const income = stats?.currentMonth?.income ?? 0;
  const expense = stats?.currentMonth?.expense ?? 0;
  const txCount = stats?.currentMonth?.txCount ?? 0;
  const loyaltyPts = 4_750, loyaltyMax = 10_000;

  const chartData = chartTab === 'spend' ? spendingData : incomeData;
  const chartAccent = chartTab === 'spend' ? '#C15B3E' : '#2F9E68';

  return (
    <div className="yn">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Source+Serif+4:opsz,wght@8..60,500;8..60,600;8..60,700&family=Inter:wght@400;500;600;700;800&display=swap');

        .yn {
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
          --text: #16233D;
          --text-dim: #5B6678;
          --text-faint: #8A93A3;
          min-height: 100vh;
          background: radial-gradient(120% 60% at 10% -10%, rgba(62,107,214,0.07) 0%, transparent 55%),
                      radial-gradient(90% 60% at 100% 0%, rgba(149,117,60,0.09) 0%, transparent 45%),
                      var(--bg);
          color: var(--text);
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
          padding-bottom: 56px;
        }
        .yn-num { font-variant-numeric: tabular-nums; }
        .yn-serif { font-family: 'Source Serif 4', serif; }

        .yn-wrap { max-width: 1180px; margin: 0 auto; padding: 0 24px 0; }

        /* ---- top market ticker ---- */
        .yn-ticker { background: #0F2242; overflow: hidden; }
        .yn-ticker-track { display: flex; width: max-content; gap: 30px; padding: 7px 0; animation: yn-scroll 22s linear infinite; }
        .yn-ticker-item { display: flex; align-items: center; gap: 6px; white-space: nowrap; font-size: 11.5px; color: rgba(243,245,249,0.85); }
        .yn-ticker-item b { color: #F3F5F9; font-weight: 700; }
        .yn-ticker-item.up { color: #7FD9A6; }
        .yn-ticker-item.down { color: #E8927C; }

        /* ---- header ---- */
        .yn-header { display: flex; justify-content: space-between; align-items: center; margin: 22px 0 22px; }
        .yn-greet { color: var(--text-faint); font-size: 13px; margin: 0; }
        .yn-name { font-family: 'Source Serif 4', serif; font-weight: 600; font-size: 26px; margin: 4px 0 0; letter-spacing: -0.01em; color: var(--ink); }
        /* ---- hero balance card: the one deliberately dark, bold element ---- */
        .yn-hero {
          position: relative; overflow: hidden;
          border-radius: 32px 32px 16px 32px;
          padding: 34px 32px 28px;
          background:
            radial-gradient(130% 150% at 102% -8%, rgba(201,151,61,0.20) 0%, rgba(201,151,61,0) 52%),
            radial-gradient(90% 120% at -10% 115%, rgba(62,107,214,0.18) 0%, rgba(62,107,214,0) 55%),
            linear-gradient(155deg, #0F2242 0%, #17335F 48%, #0A1526 100%);
          border: 1px solid rgba(149,117,60,0.25);
          box-shadow: 0 28px 60px rgba(15,34,66,0.32), inset 0 1px 0 rgba(255,255,255,0.05);
        }
        .yn-hero::before {
          content: ''; position: absolute; top: 0; left: 0; right: 0; height: 2px;
          background: linear-gradient(90deg, transparent 8%, rgba(201,151,61,0.85) 45%, rgba(201,151,61,0.85) 55%, transparent 92%);
        }
        .yn-hero::after {
          content: 'YN'; position: absolute; right: -10px; bottom: -46px;
          font-family: 'Source Serif 4', serif; font-weight: 700; font-size: 190px; line-height: 1;
          color: rgba(255,255,255,0.035); letter-spacing: -0.05em; pointer-events: none; user-select: none;
        }
        .yn-hero-top { position: relative; z-index: 1; display: flex; justify-content: space-between; align-items: flex-start; }
        .yn-hero-label { color: rgba(201,151,61,0.9); font-size: 11px; letter-spacing: 0.1em; margin: 0; font-weight: 700; }
        .yn-hero-acct { margin: 11px 0 0; font-size: 13.5px; letter-spacing: 0.16em; color: rgba(243,245,249,0.6); font-family: monospace; }
        .yn-chip {
          width: 54px; height: 40px; border-radius: 8px; position: relative;
          background: linear-gradient(135deg, #F6DFA0 0%, var(--gold) 45%, var(--gold-deep) 100%);
          box-shadow: inset 0 1px 1px rgba(255,255,255,0.55), 0 3px 8px rgba(0,0,0,0.28);
        }
        .yn-chip::before {
          content:''; position:absolute; inset: 7px 8px; border: 1px solid rgba(0,0,0,0.22); border-radius: 3px;
        }
        .yn-chip::after {
          content:''; position:absolute; top:7px; bottom:7px; left:50%; width:1px;
          background: rgba(0,0,0,0.22);
          box-shadow: -9px 0 rgba(0,0,0,0.22), 9px 0 rgba(0,0,0,0.22);
        }

        .yn-balance-label { position: relative; z-index: 1; color: rgba(243,245,249,0.55); font-size: 12px; margin: 26px 0 7px; }
        .yn-balance-row { position: relative; z-index: 1; display: flex; align-items: center; gap: 14px; }
        .yn-balance-figure {
          font-family: 'Source Serif 4', serif; font-weight: 600; font-size: 42px; letter-spacing: -0.02em;
          flex: 1; margin: 0; color: #F8F9FB; text-shadow: 0 2px 16px rgba(0,0,0,0.35);
        }
        .yn-eye-btn {
          width: 40px; height: 40px; border-radius: 12px; border: 1px solid rgba(255,255,255,0.18);
          background: rgba(255,255,255,0.08); display: flex; align-items: center; justify-content: center; cursor: pointer;
          color: #F3F5F9; transition: background 150ms ease, transform 150ms ease;
        }
        .yn-eye-btn:hover { background: rgba(255,255,255,0.14); transform: translateY(-1px); }

        .yn-hero-stats { position: relative; z-index: 1; display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 24px; }
        .yn-hero-stat {
          border: 1px solid rgba(255,255,255,0.08); border-radius: 16px; padding: 12px 13px;
          transition: transform 150ms ease, border-color 150ms ease;
        }
        .yn-hero-stat:hover { transform: translateY(-2px); }
        .yn-hero-stat-top { display: flex; align-items: center; gap: 7px; margin-bottom: 8px; }
        .yn-hero-stat-ic { width: 20px; height: 20px; border-radius: 7px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .yn-hero-stat-top span:last-child { font-size: 10px; color: rgba(243,245,249,0.55); font-weight: 600; }
        .yn-hero-stat-val { margin: 0; font-size: 14px; font-weight: 700; }

        .yn-hero-foot {
          position: relative; z-index: 1; display: flex; justify-content: space-between; align-items: center;
          margin-top: 24px; padding-top: 18px; border-top: 1px solid rgba(255,255,255,0.09);
        }
        .yn-hero-foot-label { color: rgba(243,245,249,0.5); font-size: 10px; margin: 0; letter-spacing: 0.04em; }
        .yn-hero-foot-name { margin: 3px 0 0; font-weight: 700; font-size: 14.5px; color: #F8F9FB; }
        .yn-visa { display: flex; align-items: center; gap: 7px; color: var(--gold); font-weight: 800; font-size: 19px; letter-spacing: 0.06em; font-family: 'Source Serif 4', serif; }

        /* ---- quick actions strip ---- */
        .yn-quickbar { display: flex; gap: 10px; overflow-x: auto; padding: 20px 2px 4px; scrollbar-width: none; }
        .yn-quickbar::-webkit-scrollbar { display: none; }
        .yn-qa {
          flex-shrink: 0; display: flex; align-items: center; gap: 9px;
          padding: 8px 16px 8px 8px; border-radius: 999px; background: var(--surface);
          border: 1px solid var(--line); text-decoration: none; color: var(--ink);
          font-size: 13px; font-weight: 600; white-space: nowrap;
          box-shadow: 0 1px 2px rgba(22,35,61,0.04);
        }
        .yn-qa-ic { width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }

        /* ---- flash sale strip ---- */
        .yn-flash { display: flex; align-items: center; gap: 12px; margin-top: 16px; padding: 13px 16px; border-radius: 16px; background: linear-gradient(90deg, #FBECE8, #FAF6EC); border: 1px solid rgba(168,70,46,0.18); }
        .yn-flash-ic { width: 34px; height: 34px; border-radius: 11px; background: #A8462E; color: #fff; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .yn-flash-text { flex: 1; }
        .yn-flash-title { margin: 0; font-size: 12.5px; font-weight: 700; color: var(--ink); }
        .yn-flash-desc { margin: 1px 0 0; font-size: 11px; color: var(--text-dim); }
        .yn-flash-time { display: flex; align-items: center; gap: 5px; font-size: 11.5px; font-weight: 700; color: var(--danger); white-space: nowrap; }

        /* ---- quick transfer contacts ---- */
        .yn-contacts { display: flex; gap: 16px; overflow-x: auto; padding: 6px 2px 4px; scrollbar-width: none; }
        .yn-contacts::-webkit-scrollbar { display: none; }
        .yn-contact { flex-shrink: 0; display: flex; flex-direction: column; align-items: center; gap: 7px; cursor: pointer; width: 62px; background: none; border: none; }
        .yn-contact:disabled { opacity: 0.45; cursor: not-allowed; }
        .yn-contact-av {
          width: 50px; height: 50px; border-radius: 16px; display: flex; align-items: center; justify-content: center;
          color: #fff; font-weight: 700; font-size: 16px; font-family: 'Source Serif 4', serif;
        }
        .yn-contact-av.add { background: var(--surface); border: 1px dashed var(--line); color: var(--text-dim); }
        .yn-contact-name { font-size: 10.5px; color: var(--text-dim); text-align: center; line-height: 1.3; }

        /* ---- section shell ---- */
        .yn-section-title { display: flex; justify-content: space-between; align-items: baseline; margin: 26px 0 14px; }
        .yn-section-title h2 { margin: 0; font-size: 17px; font-weight: 700; color: var(--ink); }
        .yn-section-title a, .yn-section-title span.link { color: var(--sapphire); font-size: 12.5px; cursor: pointer; text-decoration: none; }

        .yn-card { background: var(--surface); border: 1px solid var(--line); border-radius: 22px; padding: 22px; box-shadow: 0 1px 3px rgba(22,35,61,0.04); }

        /* ---- grid layout ---- */
        .yn-grid { display: grid; grid-template-columns: 1.6fr 1fr; gap: 18px; align-items: start; margin-top: 4px; }
        .yn-main, .yn-aside { display: flex; flex-direction: column; gap: 18px; }

        /* ---- analytics ---- */
        .yn-pill-toggle { display: flex; background: rgba(22,35,61,0.05); border-radius: 999px; padding: 3px; gap: 2px; }
        .yn-pill { padding: 6px 14px; border-radius: 999px; font-size: 12px; font-weight: 700; cursor: pointer; border: none; background: transparent; color: var(--text-faint); }
        .yn-pill.active { background: #FFFFFF; color: var(--ink); box-shadow: 0 1px 3px rgba(22,35,61,0.14); }
        .yn-analytics-figure { font-family: 'Source Serif 4', serif; font-size: 26px; font-weight: 600; margin: 0; }
        .yn-month-row { display: flex; margin-top: 6px; }
        .yn-month-row span { flex: 1; text-align: center; font-size: 9px; color: var(--text-faint); cursor: pointer; }
        .yn-month-row span.active { color: var(--gold-deep); font-weight: 800; }

        /* ---- transactions preview ---- */
        .yn-tx-row { display: flex; align-items: center; gap: 13px; padding: 12px 0; border-bottom: 1px solid var(--line); }
        .yn-tx-row:last-child { border-bottom: none; padding-bottom: 0; }
        .yn-tx-icon { width: 42px; height: 42px; border-radius: 14px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .yn-tx-name { margin: 0; font-size: 13.5px; font-weight: 700; color: var(--ink); }
        .yn-tx-sub { margin: 2px 0 0; font-size: 11.5px; color: var(--text-faint); }
        .yn-tx-amt { margin-left: auto; font-size: 13.5px; font-weight: 700; white-space: nowrap; }

        /* ---- donut row ---- */
        .yn-legend-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 9px; }
        .yn-legend-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
        .yn-legend-bar { width: 56px; height: 4px; border-radius: 2px; background: rgba(22,35,61,0.08); overflow: hidden; }

        /* ---- news / market cards ---- */
        .yn-news-card { display: flex; gap: 13px; padding: 14px 0; border-bottom: 1px solid var(--line); cursor: pointer; }
        .yn-news-card:last-child { border-bottom: none; padding-bottom: 0; }
        .yn-news-ic { width: 42px; height: 42px; border-radius: 14px; background: #EAF0FC; color: var(--sapphire); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .yn-news-tag { font-size: 9.5px; font-weight: 800; color: var(--sapphire); letter-spacing: 0.04em; }
        .yn-news-title { margin: 4px 0 3px; font-size: 13px; font-weight: 700; color: var(--ink); line-height: 1.4; }
        .yn-news-desc { margin: 0; font-size: 11.5px; color: var(--text-faint); line-height: 1.5; }
        .yn-news-time { margin: 6px 0 0; font-size: 10.5px; color: var(--text-faint); display: flex; align-items: center; gap: 4px; }

        /* ---- loyalty card (soft gold tint, kept light like the rest of the page) ---- */
        .yn-loyalty { background: #FAF6EC; border: 1px solid rgba(149,117,60,0.25); border-radius: 22px; padding: 22px; }
        .yn-loyalty-pts { font-family: 'Source Serif 4', serif; font-size: 22px; font-weight: 600; margin: 3px 0 0; color: var(--ink); }
        .yn-loyalty-bar { width: 100%; height: 5px; border-radius: 999px; background: rgba(22,35,61,0.08); overflow: hidden; margin: 14px 0; }
        .yn-loyalty-fill { height: 100%; background: linear-gradient(90deg, var(--gold-deep), var(--gold)); border-radius: 999px; transition: width 1s ease; }
        .yn-loyalty-btn { flex: 1; padding: 10px; border-radius: 12px; cursor: pointer; background: rgba(149,117,60,0.1); border: 1px solid rgba(149,117,60,0.28); color: var(--gold-deep); font-size: 12px; font-weight: 700; text-align: center; }

        /* ---- missions ---- */
        .yn-mission-row { padding: 11px 0; border-bottom: 1px solid var(--line); }
        .yn-mission-row:last-child { border-bottom: none; padding-bottom: 0; }
        .yn-mission-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 7px; }
        .yn-mission-label { font-size: 12px; font-weight: 600; color: var(--ink); }
        .yn-mission-reward { font-size: 11px; font-weight: 700; color: var(--gold-deep); }
        .yn-mission-bar { width: 100%; height: 5px; border-radius: 999px; background: rgba(22,35,61,0.08); overflow: hidden; }
        .yn-mission-fill { height: 100%; border-radius: 999px; background: var(--success); }

        /* ---- promos horizontal scroll ---- */
        .yn-promo-scroll { display: flex; gap: 12px; overflow-x: auto; padding: 2px 2px 6px; scrollbar-width: none; }
        .yn-promo-scroll::-webkit-scrollbar { display: none; }
        .yn-promo { flex-shrink: 0; width: 190px; padding: 15px 16px; border-radius: 16px; background: var(--surface-strong); border: 1px solid var(--line); }
        .yn-promo-ic { width: 32px; height: 32px; border-radius: 10px; display: flex; align-items: center; justify-content: center; margin-bottom: 10px; }
        .yn-promo-tag { font-size: 9px; font-weight: 800; color: var(--gold-deep); letter-spacing: 0.06em; }
        .yn-promo-title { margin: 5px 0 2px; font-size: 13px; font-weight: 700; color: var(--ink); line-height: 1.35; }
        .yn-promo-desc { margin: 0; font-size: 10.5px; color: var(--text-faint); line-height: 1.5; }

        /* ---- fx ---- */
        .yn-fx-row { display: flex; justify-content: space-between; align-items: center; padding: 9px 0; }
        .yn-fx-code { font-weight: 700; font-size: 12.5px; color: var(--ink); }
        .yn-fx-sell { font-size: 12px; color: var(--text-dim); }
        .yn-fx-chg { font-size: 10.5px; font-weight: 700; margin-left: 6px; }

        /* ---- security ---- */
        .yn-sec-row { display: flex; align-items: center; gap: 11px; padding: 10px 0; }
        .yn-sec-ic { width: 34px; height: 34px; border-radius: 11px; background: rgba(22,35,61,0.05); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .yn-sec-title { margin: 0; font-size: 12.5px; font-weight: 700; color: var(--ink); }
        .yn-sec-desc { margin: 1px 0 0; font-size: 10.5px; color: var(--text-faint); }

        /* ---- promo banner carousel (deliberately dark poster, for pop) ---- */
        .yn-banner { position: relative; border-radius: 28px; overflow: hidden; border: 1px solid var(--line); margin-top: 18px; box-shadow: 0 14px 38px rgba(22,35,61,0.14); }
        .yn-banner-track { display: flex; transition: transform 0.55s cubic-bezier(0.65,0,0.35,1); }
        .yn-banner-slide { flex: 0 0 100%; position: relative; padding: 44px 46px; min-height: 260px; overflow: hidden; display: flex; align-items: center; }
        .yn-banner-content { position: relative; max-width: 480px; }
        .yn-banner-content h3 { margin: 0 0 10px; font-family: 'Source Serif 4', serif; font-size: 27px; font-weight: 600; letter-spacing: -0.01em; line-height: 1.2; text-shadow: 0 2px 14px rgba(0,0,0,0.3); }
        .yn-banner-content p { margin: 0 0 20px; font-size: 13.5px; color: rgba(243,245,249,0.85); line-height: 1.6; max-width: 400px; }
        .yn-banner-cta { display: inline-block; padding: 10px 20px; border-radius: 999px; border: 1.5px solid; font-size: 12.5px; font-weight: 700; backdrop-filter: blur(2px); }
        .yn-banner-dots { position: absolute; bottom: 18px; right: 24px; display: flex; gap: 6px; }
        .yn-banner-dot { width: 6px; height: 6px; border-radius: 999px; background: rgba(255,255,255,0.32); border: none; cursor: pointer; padding: 0; transition: width 0.3s ease, background 0.3s ease; }
        .yn-banner-dot.active { width: 18px; background: rgba(255,255,255,0.9); }
        .yn-banner-live { position: absolute; top: 16px; left: 20px; z-index: 2; display: flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 999px; background: rgba(0,0,0,0.28); backdrop-filter: blur(2px); font-size: 9.5px; font-weight: 800; letter-spacing: 0.06em; color: #fff; }
        .yn-banner-live-dot { width: 6px; height: 6px; border-radius: 50%; background: #F0546C; animation: yn-pulse 1.4s ease-in-out infinite; }
        @keyframes yn-pulse { 0%, 100% { opacity: 1; transform: scale(1); } 50% { opacity: 0.4; transform: scale(0.7); } }

        /* ---- featured services grid ---- */
        .yn-services-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
        .yn-service-card { background: var(--surface); border: 1px solid var(--line); border-radius: 18px; padding: 17px; cursor: pointer; box-shadow: 0 1px 3px rgba(22,35,61,0.04); }
        .yn-service-ic { width: 40px; height: 40px; border-radius: 13px; display: flex; align-items: center; justify-content: center; margin-bottom: 12px; }
        .yn-service-title { margin: 0; font-size: 13px; font-weight: 700; color: var(--ink); }
        .yn-service-desc { margin: 5px 0 0; font-size: 11px; color: var(--text-faint); line-height: 1.5; }

        /* ---- partner marquee ---- */
        .yn-marquee { overflow: hidden; margin-top: 18px; -webkit-mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent); mask-image: linear-gradient(90deg, transparent, #000 8%, #000 92%, transparent); }
        .yn-marquee-track { display: flex; width: max-content; gap: 34px; animation: yn-scroll 26s linear infinite; }
        .yn-marquee-track.reverse { animation: yn-scroll-rev 30s linear infinite; margin-top: 12px; }
        .yn-marquee-item { display: flex; align-items: center; gap: 8px; color: var(--text-faint); font-size: 13px; font-weight: 600; white-space: nowrap; }
        .yn-marquee-item::before { content: ''; width: 5px; height: 5px; border-radius: 50%; background: var(--gold); }
        @keyframes yn-scroll { from { transform: translateX(0); } to { transform: translateX(-50%); } }
        @keyframes yn-scroll-rev { from { transform: translateX(-50%); } to { transform: translateX(0); } }
        @media (prefers-reduced-motion: reduce) { .yn-marquee-track, .yn-ticker-track { animation: none; } }

        .yn-footer { text-align: center; padding: 30px 0 0; }
        .yn-footer-pill { display: inline-flex; align-items: center; gap: 7px; padding: 9px 18px; border-radius: 999px; background: var(--surface); border: 1px solid var(--line); color: var(--text-faint); font-size: 11px; }

        /* ---- savings goals ---- */
        .yn-goal-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; }
        .yn-goal-card { border: 1px solid var(--line); border-radius: 16px; padding: 14px; background: var(--surface-strong); }
        .yn-goal-top { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
        .yn-goal-ic { width: 28px; height: 28px; border-radius: 9px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .yn-goal-name { font-size: 12px; font-weight: 700; color: var(--ink); }
        .yn-goal-bar { width: 100%; height: 6px; border-radius: 999px; background: rgba(22,35,61,0.08); overflow: hidden; margin: 4px 0 7px; }
        .yn-goal-fill { height: 100%; border-radius: 999px; }
        .yn-goal-amt { display: flex; justify-content: space-between; font-size: 10.5px; color: var(--text-faint); }
        .yn-goal-amt b { color: var(--ink); font-weight: 700; }

        /* ---- upcoming bills ---- */
        .yn-bill-row { display: flex; align-items: center; gap: 12px; padding: 11px 0; border-bottom: 1px solid var(--line); }
        .yn-bill-row:last-child { border-bottom: none; padding-bottom: 0; }
        .yn-bill-ic { width: 38px; height: 38px; border-radius: 12px; background: #FAF6EC; color: var(--gold-deep); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .yn-bill-name { margin: 0; font-size: 12.5px; font-weight: 700; color: var(--ink); }
        .yn-bill-due { margin: 2px 0 0; font-size: 10.5px; color: var(--text-faint); }
        .yn-bill-amt { margin-left: auto; text-align: right; }
        .yn-bill-amt b { display: block; font-size: 12.5px; font-weight: 700; color: var(--ink); }
        .yn-bill-status { font-size: 9.5px; font-weight: 700; padding: 2px 7px; border-radius: 999px; display: inline-block; margin-top: 3px; }
        .yn-bill-status.due { background: #FBECE8; color: var(--danger); }
        .yn-bill-status.scheduled { background: #EAF3EE; color: var(--success); }

        /* ---- portfolio ---- */
        .yn-port-row { display: flex; align-items: center; gap: 11px; padding: 10px 0; border-bottom: 1px solid var(--line); }
        .yn-port-row:last-child { border-bottom: none; padding-bottom: 0; }
        .yn-port-dot { width: 9px; height: 9px; border-radius: 3px; flex-shrink: 0; }
        .yn-port-name { margin: 0; font-size: 12px; font-weight: 600; color: var(--ink); }
        .yn-port-val { margin-left: auto; text-align: right; }
        .yn-port-val b { display: block; font-size: 12.5px; font-weight: 700; color: var(--ink); }

        /* ---- notifications ---- */
        .yn-notif-row { display: flex; align-items: flex-start; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--line); }
        .yn-notif-row:last-child { border-bottom: none; padding-bottom: 0; }
        .yn-notif-ic { width: 30px; height: 30px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .yn-notif-text { margin: 0; font-size: 11.5px; color: var(--ink); line-height: 1.45; }
        .yn-notif-time { margin: 3px 0 0; font-size: 10px; color: var(--text-faint); }

        /* ---- referral card ---- */
        .yn-referral { border-radius: 20px; padding: 20px; background: linear-gradient(135deg, #17335F, #0F2242); color: #F3F5F9; position: relative; overflow: hidden; }
        .yn-referral::after { content: ''; position: absolute; top: -30px; right: -30px; width: 130px; height: 130px; border-radius: 50%; background: rgba(201,151,61,0.18); filter: blur(4px); }
        .yn-referral-title { position: relative; margin: 0 0 6px; font-size: 15px; font-weight: 700; font-family: 'Source Serif 4', serif; }
        .yn-referral-desc { position: relative; margin: 0 0 14px; font-size: 11.5px; color: rgba(243,245,249,0.72); line-height: 1.5; }
        .yn-referral-code { position: relative; display: flex; align-items: center; justify-content: space-between; background: rgba(255,255,255,0.08); border: 1px dashed rgba(255,255,255,0.3); border-radius: 12px; padding: 10px 14px; font-family: monospace; font-size: 13px; letter-spacing: 0.08em; }

        /* ---- branch locator ---- */
        .yn-branch-row { display: flex; align-items: center; gap: 11px; padding: 10px 0; border-bottom: 1px solid var(--line); }
        .yn-branch-row:last-child { border-bottom: none; padding-bottom: 0; }
        .yn-branch-ic { width: 34px; height: 34px; border-radius: 11px; background: #EAF0FC; color: var(--sapphire); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
        .yn-branch-name { margin: 0; font-size: 12px; font-weight: 700; color: var(--ink); }
        .yn-branch-meta { margin: 1px 0 0; font-size: 10.5px; color: var(--text-faint); }
        .yn-branch-status { font-size: 9.5px; font-weight: 700; padding: 2px 7px; border-radius: 999px; }
        .yn-branch-status.open { background: #EAF3EE; color: var(--success); }
        .yn-branch-status.closed { background: rgba(22,35,61,0.06); color: var(--text-faint); }

        /* ---- credit card carousel ---- */
        .yn-cc-scroll { display: flex; gap: 14px; overflow-x: auto; padding: 2px 2px 6px; scrollbar-width: none; }
        .yn-cc-scroll::-webkit-scrollbar { display: none; }
        .yn-cc-card { flex-shrink: 0; width: 230px; height: 138px; border-radius: 18px; padding: 18px; position: relative; overflow: hidden; display: flex; flex-direction: column; justify-content: space-between; }
        .yn-cc-name { margin: 0; font-size: 14px; font-weight: 700; color: #fff; font-family: 'Source Serif 4', serif; }
        .yn-cc-desc { margin: 4px 0 0; font-size: 11px; color: rgba(255,255,255,0.7); }
        .yn-cc-chip { width: 34px; height: 24px; border-radius: 7px; }
        .yn-cc-apply { align-self: flex-start; font-size: 11px; font-weight: 700; padding: 6px 12px; border-radius: 999px; border: 1px solid; }

        /* ---- FAQ ---- */
        .yn-faq-row { border-bottom: 1px solid var(--line); padding: 12px 0; }
        .yn-faq-row:last-child { border-bottom: none; padding-bottom: 0; }
        .yn-faq-q { display: flex; align-items: center; gap: 9px; font-size: 12.5px; font-weight: 700; color: var(--ink); }
        .yn-faq-a { margin: 6px 0 0 25px; font-size: 11.5px; color: var(--text-faint); line-height: 1.5; }

        /* ---- Vietlott Mega 6/45 widget ---- */
        .vl-card {
          position: relative;
          overflow: hidden;
          margin-top: 22px;
          padding: 24px 26px 20px;
          border-radius: 24px;
          background: linear-gradient(135deg, #2B0F4A 0%, #5B1B6E 45%, #8A1F4D 100%);
          box-shadow: 0 14px 34px rgba(90, 20, 80, 0.28);
          color: #fff;
        }
        .vl-glow { position: absolute; border-radius: 50%; filter: blur(38px); opacity: 0.55; pointer-events: none; }
        .vl-glow-1 { width: 220px; height: 220px; background: #FFD24C; top: -90px; right: -60px; }
        .vl-glow-2 { width: 180px; height: 180px; background: #FF4C7A; bottom: -80px; left: -40px; }
        .vl-head { position: relative; display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; }
        .vl-head-left { display: flex; align-items: center; gap: 12px; }
        .vl-logo { width: 42px; height: 42px; border-radius: 14px; background: rgba(255,255,255,0.14); display: flex; align-items: center; justify-content: center; font-size: 22px; }
        .vl-title { margin: 0; font-size: 16px; font-weight: 800; font-family: 'Source Serif 4', serif; letter-spacing: 0.01em; }
        .vl-sub { margin: 3px 0 0; font-size: 11.5px; color: rgba(255,255,255,0.72); }
        .vl-badge { font-size: 11px; font-weight: 800; padding: 6px 12px; border-radius: 999px; background: rgba(255,210,76,0.22); color: #FFD24C; border: 1px solid rgba(255,210,76,0.4); white-space: nowrap; }
        .vl-balls { position: relative; display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 18px; }
        .vl-ball {
          width: 46px; height: 46px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-family: 'JetBrains Mono', monospace; font-size: 15px; font-weight: 800; color: #fff;
          box-shadow: inset 0 -4px 0 rgba(0,0,0,0.18), 0 4px 10px rgba(0,0,0,0.25);
        }
        .vl-jackpot-row { position: relative; display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 12px; padding: 14px 16px; border-radius: 16px; background: rgba(255,255,255,0.09); margin-bottom: 16px; }
        .vl-jackpot-label { margin: 0 0 4px; font-size: 11px; color: rgba(255,255,255,0.75); }
        .vl-jackpot-amt { margin: 0; font-size: 21px; font-weight: 800; color: #FFD24C; }
        .vl-prizes { display: flex; gap: 16px; font-size: 11.5px; color: rgba(255,255,255,0.85); }
        .vl-prizes b { color: #fff; font-family: 'JetBrains Mono', monospace; }
        .vl-countdown { position: relative; margin-bottom: 4px; }
        .vl-countdown-label { display: flex; align-items: center; gap: 6px; margin: 0 0 10px; font-size: 11.5px; font-weight: 700; color: rgba(255,255,255,0.85); }
        .vl-clock { display: flex; gap: 10px; }
        .vl-clock-box { flex: 1; min-width: 58px; text-align: center; padding: 10px 6px; border-radius: 12px; background: rgba(0,0,0,0.22); border: 1px solid rgba(255,255,255,0.12); }
        .vl-clock-num { display: block; font-family: 'JetBrains Mono', monospace; font-size: 20px; font-weight: 800; color: #fff; letter-spacing: 0.02em; }
        .vl-clock-lbl { display: block; margin-top: 2px; font-size: 9.5px; color: rgba(255,255,255,0.65); text-transform: uppercase; letter-spacing: 0.06em; }
        .vl-note { position: relative; margin: 14px 0 0; font-size: 10.5px; color: rgba(255,255,255,0.55); line-height: 1.5; }

        /* ---- lucky numbers mini card (aside) ---- */
        .lk-card { background: linear-gradient(160deg, #FBF2FA, #F3F0FC); border: 1px solid #F0DCF0; border-radius: 20px; padding: 18px 18px 16px; }
        .lk-desc { margin: 0 0 14px; font-size: 11.5px; color: var(--text-faint); line-height: 1.5; }
        .lk-balls { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; transition: opacity 0.15s ease; }
        .lk-balls.lk-spin { opacity: 0.35; }
        .lk-ball {
          width: 36px; height: 36px; border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-family: 'JetBrains Mono', monospace; font-size: 12.5px; font-weight: 800; color: #fff;
          box-shadow: inset 0 -3px 0 rgba(0,0,0,0.15), 0 3px 8px rgba(0,0,0,0.15);
        }
        .lk-btn {
          display: flex; align-items: center; justify-content: center; gap: 7px;
          width: 100%; padding: 10px; border: none; border-radius: 12px; cursor: pointer;
          background: linear-gradient(90deg, #8B5FD6, #B54FA8); color: #fff;
          font-size: 12.5px; font-weight: 700; font-family: 'Inter', sans-serif;
        }
        .lk-btn:active { opacity: 0.85; }

        /* ---- Vietlott schedule mini card (aside) ---- */
        .vs-card { background: #fff; border: 1px solid var(--line); border-radius: 20px; padding: 18px; }
        .vs-row { display: flex; align-items: center; gap: 10px; padding: 9px 0; border-bottom: 1px solid var(--line); }
        .vs-row:last-of-type { border-bottom: none; }
        .vs-day { flex: 1; font-size: 12.5px; font-weight: 700; color: var(--ink); }
        .vs-time { font-family: 'JetBrains Mono', monospace; font-size: 12px; color: var(--text-dim); }
        .vs-today { font-size: 10px; font-weight: 800; padding: 3px 9px; border-radius: 999px; background: rgba(181,79,168,0.14); color: #B54FA8; }
        .vs-note { margin: 10px 0 0; font-size: 11px; color: var(--text-faint); line-height: 1.5; }

        /* ---- app download strip ---- */
        .yn-appstrip { display: flex; align-items: center; gap: 16px; margin-top: 22px; padding: 20px 24px; border-radius: 22px; background: linear-gradient(90deg, #FAF6EC, #EAF0FC); border: 1px solid var(--line); }
        .yn-appstrip-text { flex: 1; }
        .yn-appstrip-title { margin: 0 0 4px; font-size: 15px; font-weight: 700; color: var(--ink); font-family: 'Source Serif 4', serif; }
        .yn-appstrip-desc { margin: 0; font-size: 12px; color: var(--text-dim); }
        .yn-appstrip-btn { display: flex; align-items: center; gap: 7px; padding: 10px 18px; border-radius: 12px; background: var(--ink); color: #fff; font-size: 12.5px; font-weight: 700; white-space: nowrap; cursor: pointer; }

        /* ---- support chat bubble (fallback styling kept in case ChatWidget reuses these classes) ---- */
        .yn-support { position: fixed; bottom: 24px; right: 24px; display: flex; align-items: center; gap: 9px; padding: 13px 18px; border-radius: 999px; background: var(--ink); color: #fff; font-size: 12.5px; font-weight: 700; box-shadow: 0 12px 30px rgba(22,35,61,0.28); cursor: pointer; z-index: 20; }

        /* ---- category tiles ---- */
        .yn-cat-grid { display: grid; grid-template-columns: repeat(6, 1fr); gap: 10px; }
        .yn-cat-tile { display: flex; flex-direction: column; align-items: center; gap: 9px; padding: 16px 8px; border-radius: 16px; background: var(--surface); border: 1px solid var(--line); cursor: pointer; text-align: center; }
        .yn-cat-ic { width: 42px; height: 42px; border-radius: 13px; display: flex; align-items: center; justify-content: center; }
        .yn-cat-label { font-size: 11.5px; font-weight: 700; color: var(--ink); }
        .yn-cat-count { font-size: 9.5px; color: var(--text-faint); }

        /* ---- image-style promo cards (cinema / fashion) ---- */
        .yn-imgpromo-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
        .yn-imgpromo-card { position: relative; overflow: hidden; border-radius: 18px; padding: 18px 16px; min-height: 128px; display: flex; flex-direction: column; justify-content: flex-end; }
        .yn-imgpromo-name { position: relative; margin: 0 0 5px; font-size: 14px; font-weight: 700; color: #fff; font-family: 'Source Serif 4', serif; }
        .yn-imgpromo-desc { position: relative; margin: 0; font-size: 10.5px; color: rgba(255,255,255,0.72); line-height: 1.45; }

        /* ---- 3rd partner marquee ---- */
        .yn-marquee-track.forward-slow { animation: yn-scroll 34s linear infinite; margin-top: 12px; }

        @media (max-width: 900px) {
          .yn-grid { grid-template-columns: 1fr; }
          .yn-balance-figure { font-size: 30px; }
          .yn-hero { border-radius: 28px 28px 12px 28px; padding: 24px 20px 22px; }
          .yn-wrap { padding: 0 16px 0; }
          .yn-services-grid { grid-template-columns: repeat(2, 1fr); }
          .yn-banner-slide { padding: 28px 22px; min-height: 220px; }
          .yn-banner-content h3 { font-size: 21px; }
          .yn-goal-grid { grid-template-columns: 1fr; }
          .yn-appstrip { flex-wrap: wrap; }
          .yn-support { right: 16px; bottom: 16px; padding: 11px 16px; font-size: 11.5px; }
          .yn-cat-grid { grid-template-columns: repeat(3, 1fr); }
          .yn-imgpromo-grid { grid-template-columns: repeat(2, 1fr); }
        }
      `}</style>

      {/* LIVE MARKET TICKER */}
      <div className="yn-ticker">
        <div className="yn-ticker-track">
          {[...marketTicker, ...marketTicker].map((m, i) => (
            <span className={`yn-ticker-item ${m.up ? 'up' : 'down'}`} key={i}>
              <b>{m.code}</b> {m.val} {m.up ? <TrendingUp size={11} /> : <TrendingDown size={11} />} {m.chg}
            </span>
          ))}
        </div>
      </div>

      <div className="yn-wrap">

        {/* HEADER */}
        <div className="yn-header">
          <div>
            <p className="yn-greet">Xin chào trở lại</p>
            <h1 className="yn-name">{profile?.fullName || 'Khách hàng'}</h1>
          </div>
        </div>

        {/* HERO BALANCE CARD */}
        <div className="yn-hero">
          <div className="yn-hero-top">
            <div>
              <p className="yn-hero-label">YN BANKING PREMIUM</p>
              <p className="yn-hero-acct">{profile?.accountNumber || '•••• •••• 4821'}</p>
            </div>
            <div className="yn-chip" />
          </div>

          <p className="yn-balance-label">Tổng tài sản khả dụng</p>
          <div className="yn-balance-row">
            <h1 className="yn-balance-figure yn-num">
              {showBal ? `${fmt(balance)} ₫` : '••••••••'}
            </h1>
            <button className="yn-eye-btn" onClick={() => setShowBal((v) => !v)} aria-label="Ẩn/hiện số dư">
              {showBal ? <Eye size={16} strokeWidth={2.2} /> : <EyeOff size={16} strokeWidth={2.2} />}
            </button>
          </div>

          <div className="yn-hero-stats">
            {[
              { label: 'Thu nhập', val: income, color: '#6FCF97', icon: <ArrowDownLeft size={12} />, unit: 'currency' },
              { label: 'Chi tiêu', val: expense, color: '#E8927C', icon: <ArrowUpRight size={12} />, unit: 'currency' },
              { label: 'Giao dịch', val: txCount, color: '#6E93E8', icon: <Receipt size={12} />, unit: 'count' },
            ].map((s) => (
              <div
                className="yn-hero-stat"
                key={s.label}
                style={{ background: `${s.color}1F`, borderColor: `${s.color}33` }}
              >
                <div className="yn-hero-stat-top" style={{ color: s.color }}>
                  <span className="yn-hero-stat-ic" style={{ background: `${s.color}2E` }}>{s.icon}</span>
                  <span>{s.label}</span>
                </div>
                <p className="yn-hero-stat-val yn-num" style={{ color: s.color }}>
                  {!showBal
                    ? '••••'
                    : s.unit === 'count'
                      ? `${s.val} GD`
                      : `${fmtM(s.val)}₫`}
                </p>
              </div>
            ))}
          </div>

          <div className="yn-hero-foot">
            <div>
              <p className="yn-hero-foot-label">Chủ tài khoản</p>
              <p className="yn-hero-foot-name">{profile?.fullName || 'Khách hàng'}</p>
            </div>
            <div className="yn-visa"><CreditCard size={18} strokeWidth={2.2} /> VISA</div>
          </div>
        </div>

        {/* QUICK ACTIONS */}
        <div className="yn-quickbar">
          {quickActions.map((a) => (
            <Link key={a.label} to={a.link} className="yn-qa">
              <span className="yn-qa-ic" style={{ background: TINT[a.tint].bg, color: TINT[a.tint].fg }}>{a.icon}</span>
              {a.label}
            </Link>
          ))}
        </div>

        {/* FLASH SALE STRIP */}
        <div className="yn-flash">
          <div className="yn-flash-ic"><Flame size={17} strokeWidth={2.2} /></div>
          <div className="yn-flash-text">
            <p className="yn-flash-title">Flash Sale: Hoàn 50k khi chuyển khoản đầu tiên trong ngày</p>
            <p className="yn-flash-desc">Áp dụng cho giao dịch từ 200.000đ trở lên, mỗi khách hàng 1 lần/ngày</p>
          </div>
          <div className="yn-flash-time"><Clock size={13} /> còn 03:24:51</div>
        </div>

        {/* QUICK TRANSFER TO FREQUENT CONTACTS — người nhận thật, lấy từ lịch sử
            chuyển khoản của chính bạn (route /transaction/stats), không còn
            danh sách tên mẫu cố định như trước. */}
        <div className="yn-section-title">
          <h2>Chuyển khoản nhanh</h2>
          <Link to="/transfer" className="link">Xem tất cả</Link>
        </div>
        <div className="yn-contacts">
          {(stats?.topRecipients || []).map((c, i) => {
            const tintKey = ['sapphire', 'success', 'gold', 'danger'][i % 4];
            return (
              <button
                key={c.account}
                className="yn-contact"
                onClick={() => navigate(`/transfer?to=${encodeURIComponent(c.accountFull || '')}`)}
                disabled={!c.accountFull}
                title={!c.accountFull ? 'Giao dịch cũ chưa lưu số tài khoản đầy đủ' : undefined}
              >
                <div className="yn-contact-av" style={{ background: TINT[tintKey].fg }}>
                  {(c.name || '?').charAt(0).toUpperCase()}
                </div>
                <span className="yn-contact-name">{c.name || 'Người nhận'}</span>
              </button>
            );
          })}
          {(!stats?.topRecipients || stats.topRecipients.length === 0) && (
            <p style={{ color: 'var(--text-faint)', fontSize: '13px', margin: '4px 0' }}>
              Chưa có người nhận nào gần đây — thực hiện vài giao dịch chuyển khoản để mục này hiển thị.
            </p>
          )}
          <button className="yn-contact" onClick={() => navigate('/transfer')}>
            <div className="yn-contact-av add"><Plus size={18} /></div>
            <span className="yn-contact-name">Thêm mới</span>
          </button>
        </div>

        {/* PROMO BANNER — quảng cáo tự chạy liên tục */}
        <BannerCarousel slides={bannerSlides} />

        {/* CATEGORY TILES — duyệt ưu đãi theo danh mục */}
        <div className="yn-section-title">
          <h2>Ưu đãi theo danh mục</h2>
          <span className="link">Tất cả danh mục</span>
        </div>
        <div className="yn-cat-grid">
          {categoryTiles.map((c) => (
            <div
              className="yn-cat-tile"
              key={c.label}
              onClick={() => openPromo(c.key, c.label)}
              role="button"
              tabIndex={0}
            >
              <div className="yn-cat-ic" style={{ background: TINT[c.tint].bg, color: TINT[c.tint].fg }}>{c.icon}</div>
              <span className="yn-cat-label">{c.label}</span>
              <span className="yn-cat-count">{c.count} ưu đãi</span>
            </div>
          ))}
        </div>

        {/* PROMOTIONS — dải cuộn ngang */}
        <div className="yn-section-title">
          <h2>Ưu đãi cho bạn</h2>
          <span className="link">Xem tất cả</span>
        </div>
        <div className="yn-promo-scroll">
          {promos.map((p) => (
            <div
              className="yn-promo"
              key={p.title}
              onClick={() => openPromo(p.key, p.title)}
              role="button"
              tabIndex={0}
              style={{ cursor: 'pointer' }}
            >
              <div className="yn-promo-ic" style={{ background: TINT[p.tint].bg, color: TINT[p.tint].fg }}>{p.icon}</div>
              {p.tag && <span className="yn-promo-tag">{p.tag}</span>}
              <p className="yn-promo-title">{p.title}</p>
              <p className="yn-promo-desc">{p.desc}</p>
            </div>
          ))}
        </div>

        {/* FEATURED SERVICES */}
        <div className="yn-section-title">
          <h2>Sản phẩm & dịch vụ</h2>
          <span className="link">Xem tất cả</span>
        </div>
        <div className="yn-services-grid">
          {featuredServices.map((s) => (
            <div
              className="yn-service-card"
              key={s.title}
              onClick={() => openPromo(s.key, s.title)}
              role="button"
              tabIndex={0}
            >
              <div className="yn-service-ic" style={{ background: TINT[s.tint].bg, color: TINT[s.tint].fg }}>{s.icon}</div>
              <p className="yn-service-title">{s.title}</p>
              <p className="yn-service-desc">{s.desc}</p>
            </div>
          ))}
        </div>

        {/* CREDIT CARD OFFERS */}
        <div className="yn-section-title">
          <h2>Thẻ tín dụng dành cho bạn</h2>
          <span className="link">So sánh thẻ</span>
        </div>
        <div className="yn-cc-scroll">
          {creditCards.map((c) => (
            <div className="yn-cc-card" key={c.name} style={{ background: c.color }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div className="yn-cc-chip" style={{ background: `linear-gradient(135deg, ${c.accent}, #7A5F2F)` }} />
                <CreditCard size={18} color="rgba(255,255,255,0.55)" />
              </div>
              <div>
                <p className="yn-cc-name">{c.name}</p>
                <p className="yn-cc-desc">{c.desc}</p>
              </div>
              <span className="yn-cc-apply" style={{ borderColor: c.accent, color: c.accent }}>Mở thẻ</span>
            </div>
          ))}
        </div>

        {/* CINEMA OFFERS — banner ảnh phong cách rạp phim */}
        <div className="yn-section-title">
          <h2>Ưu đãi rạp chiếu phim</h2>
          <span className="link">Xem tất cả rạp</span>
        </div>
        <div className="yn-imgpromo-grid">
          {cinemaOffers.map((c) => (
            <div
              className="yn-imgpromo-card"
              key={c.name}
              style={{
                backgroundImage: `linear-gradient(to top, ${c.tint}F2 0%, ${c.tint}B0 45%, ${c.tint}40 100%), url(${c.img})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              <p className="yn-imgpromo-name">{c.name}</p>
              <p className="yn-imgpromo-desc">{c.desc}</p>
            </div>
          ))}
        </div>

        {/* FASHION OFFERS — banner ảnh phong cách thời trang */}
        <div className="yn-section-title">
          <h2>Ưu đãi thời trang</h2>
          <span className="link">Xem tất cả thương hiệu</span>
        </div>
        <div className="yn-imgpromo-grid">
          {fashionOffers.map((f) => (
            <div
              className="yn-imgpromo-card"
              key={f.name}
              style={{
                backgroundImage: `linear-gradient(to top, ${f.tint}F2 0%, ${f.tint}B0 45%, ${f.tint}40 100%), url(${f.img})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              <p className="yn-imgpromo-name">{f.name}</p>
              <p className="yn-imgpromo-desc">{f.desc}</p>
            </div>
          ))}
        </div>

        {/* MAIN GRID */}
        <div className="yn-grid">

          {/* MAIN COLUMN */}
          <div className="yn-main">

            {/* ANALYTICS */}
            <div className="yn-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--ink)' }}>Phân tích tài chính</h2>
                  <p style={{ margin: '3px 0 0', fontSize: '11.5px', color: 'var(--text-faint)' }}>Năm 2025</p>
                </div>
                <div className="yn-pill-toggle">
                  <button className={`yn-pill ${chartTab === 'spend' ? 'active' : ''}`} onClick={() => setChartTab('spend')}>Chi tiêu</button>
                  <button className={`yn-pill ${chartTab === 'income' ? 'active' : ''}`} onClick={() => setChartTab('income')}>Thu nhập</button>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', margin: '14px 0 2px' }}>
                <span className="yn-analytics-figure yn-num" style={{ color: chartAccent }}>
                  {fmtM(chartData[activeMonth] * 10_000)}₫
                </span>
                <span style={{ fontSize: '12px', color: 'var(--text-faint)' }}>{MONTHS[activeMonth]} 2025</span>
              </div>

              <div style={{ margin: '14px -4px 0' }}>
                <AreaChart data={chartData} activeIdx={activeMonth} onSelect={setActiveMonth} accent={chartAccent} />
              </div>
              <div className="yn-month-row">
                {MONTHS.map((m, i) => (
                  <span key={i} className={i === activeMonth ? 'active' : ''} onClick={() => setActiveMonth(i)}>{m}</span>
                ))}
              </div>
            </div>

            {/* RECENT TRANSACTIONS */}
            <div className="yn-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--ink)' }}>Giao dịch gần đây</h2>
                <Link to="/history" className="link" style={{ color: 'var(--sapphire)', fontSize: '12.5px', textDecoration: 'none' }}>Xem tất cả</Link>
              </div>

              {recentTx.length === 0 ? (
                <p style={{ color: 'var(--text-faint)', fontSize: '13px', padding: '18px 0 4px' }}>
                  {loadedOnce.current ? 'Chưa có giao dịch nào.' : 'Đang tải...'}
                </p>
              ) : (
                recentTx.map((tx, i) => {
                  const isSender = isSameAccount(tx.fromAccount, acct);
                  return (
                    <div className="yn-tx-row" key={tx._id ?? i}>
                      <div className="yn-tx-icon" style={{
                        background: isSender ? '#FBECE8' : '#EAF3EE',
                        color: isSender ? 'var(--danger)' : 'var(--success)',
                      }}>
                        {isSender ? <ArrowUpRight size={19} /> : <ArrowDownLeft size={19} />}
                      </div>
                      <div>
                        <p className="yn-tx-name">{isSender ? tx.toName : tx.fromName}</p>
                        <p className="yn-tx-sub">{tx.description || 'Không có nội dung'}</p>
                      </div>
                      <p className="yn-tx-amt yn-num" style={{ color: isSender ? 'var(--danger)' : 'var(--success)' }}>
                        {isSender ? '-' : '+'}{fmt(tx.amount)} ₫
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            {/* SPENDING BREAKDOWN */}
            <div className="yn-card">
              <h2 style={{ margin: '0 0 16px', fontSize: '15px', fontWeight: 700, color: 'var(--ink)' }}>Cơ cấu chi tiêu tháng này</h2>
              <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
                <DonutChart segments={spendCategories} />
                <div style={{ flex: 1, display: 'grid', gap: '9px' }}>
                  {spendCategories.map((sg) => (
                    <div className="yn-legend-row" key={sg.label}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div className="yn-legend-dot" style={{ background: sg.color }} />
                        <span style={{ fontSize: '12px', color: 'var(--text-dim)' }}>{sg.label}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <div className="yn-legend-bar">
                          <div style={{ width: `${sg.value}%`, height: '100%', background: sg.color }} />
                        </div>
                        <span style={{ fontSize: '12px', fontWeight: 700, minWidth: '26px', textAlign: 'right', color: 'var(--ink)' }}>{sg.value}%</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* SAVINGS GOALS */}
            <div className="yn-card">
              <div className="yn-section-title" style={{ margin: '0 0 14px' }}>
                <h2>Hũ tiết kiệm mục tiêu</h2>
                <span className="link">Tạo hũ mới</span>
              </div>
              <div className="yn-goal-grid">
                {savingGoals.map((g) => {
                  const pct = Math.min(100, Math.round((g.current / g.target) * 100));
                  return (
                    <div className="yn-goal-card" key={g.name}>
                      <div className="yn-goal-top">
                        <div className="yn-goal-ic" style={{ background: `${g.color}1A`, color: g.color }}>{g.icon}</div>
                        <span className="yn-goal-name">{g.name}</span>
                      </div>
                      <div className="yn-goal-bar">
                        <div className="yn-goal-fill" style={{ width: `${pct}%`, background: g.color }} />
                      </div>
                      <div className="yn-goal-amt">
                        <span><b>{fmtM(g.current)}₫</b> / {fmtM(g.target)}₫</span>
                        <span>{pct}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* UPCOMING BILLS */}
            <div className="yn-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                <Calendar size={17} color="var(--gold-deep)" strokeWidth={2.2} />
                <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--ink)' }}>Hóa đơn & khoản sắp đến hạn</h2>
              </div>
              {upcomingBills.map((b) => (
                <div className="yn-bill-row" key={b.name}>
                  <div className="yn-bill-ic">{b.icon}</div>
                  <div>
                    <p className="yn-bill-name">{b.name}</p>
                    <p className="yn-bill-due">Hạn thanh toán: {b.due}</p>
                  </div>
                  <div className="yn-bill-amt">
                    <b className="yn-num">{fmt(b.amount)}₫</b>
                    <span className={`yn-bill-status ${b.status}`}>{b.status === 'due' ? 'Cần thanh toán' : 'Đã lên lịch'}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* PORTFOLIO */}
            <div className="yn-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Coins size={17} color="var(--sapphire)" strokeWidth={2.2} />
                  <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--ink)' }}>Danh mục đầu tư</h2>
                </div>
                <span className="yn-num" style={{ fontSize: '13px', fontWeight: 700, color: 'var(--ink)' }}>{fmtM(portfolioTotal)}₫</span>
              </div>
              {portfolio.map((p) => (
                <div className="yn-port-row" key={p.name}>
                  <div className="yn-port-dot" style={{ background: p.color }} />
                  <p className="yn-port-name">{p.name}</p>
                  <div className="yn-port-val">
                    <b className="yn-num">{fmtM(p.value)}₫</b>
                    <span style={{ fontSize: '10.5px', fontWeight: 700, color: p.chg >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                      {p.chg >= 0 ? '+' : ''}{p.chg}%
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* NEWS / TIN TỨC TÀI CHÍNH */}
            <div className="yn-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                <Newspaper size={17} color="var(--sapphire)" strokeWidth={2.2} />
                <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--ink)' }}>Tin tức & thị trường</h2>
              </div>
              {newsItems.map((n) => (
                <div className="yn-news-card" key={n.title}>
                  <div className="yn-news-ic"><Newspaper size={18} strokeWidth={2} /></div>
                  <div style={{ flex: 1 }}>
                    <span className="yn-news-tag">{n.tag}</span>
                    <p className="yn-news-title">{n.title}</p>
                    <p className="yn-news-desc">{n.desc}</p>
                    <p className="yn-news-time"><Clock size={10} /> {n.time}</p>
                  </div>
                </div>
              ))}
            </div>

          </div>

          {/* ASIDE COLUMN */}
          <div className="yn-aside">

            {/* LOYALTY */}
            <div className="yn-loyalty">
              <div style={{ display: 'flex', alignItems: 'center', gap: '13px', marginBottom: '4px' }}>
                <div style={{ position: 'relative' }}>
                  <Ring pct={Math.round((loyaltyPts / loyaltyMax) * 100)} />
                  <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Award size={16} color="#7A5F2F" strokeWidth={2.2} />
                  </div>
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ margin: 0, fontSize: '11px', color: 'var(--gold-deep)', fontWeight: 700 }}>YN Gold Member</p>
                  <p className="yn-loyalty-pts yn-num">{fmt(loyaltyPts)} <span style={{ fontSize: '12px', color: 'var(--text-faint)', fontFamily: 'Inter' }}>điểm</span></p>
                </div>
              </div>
              <div className="yn-loyalty-bar">
                <div className="yn-loyalty-fill" style={{ width: `${(loyaltyPts / loyaltyMax) * 100}%` }} />
              </div>
              <div style={{ display: 'flex', gap: '9px' }}>
                <div className="yn-loyalty-btn">Đổi quà</div>
                <div className="yn-loyalty-btn">Ưu đãi Gold</div>
              </div>
            </div>

            {/* MISSIONS / NHIỆM VỤ NHẬN THƯỞNG */}
            <div className="yn-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                <Zap size={17} color="var(--gold-deep)" strokeWidth={2.2} />
                <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--ink)' }}>Nhiệm vụ nhận thưởng</h2>
              </div>
              {missions.map((m) => (
                <div className="yn-mission-row" key={m.label}>
                  <div className="yn-mission-top">
                    <span className="yn-mission-label">{m.label}</span>
                    <span className="yn-mission-reward">{m.reward}</span>
                  </div>
                  <div className="yn-mission-bar">
                    <div className="yn-mission-fill" style={{ width: `${m.pct}%`, opacity: m.pct === 100 ? 1 : 0.75 }} />
                  </div>
                </div>
              ))}
            </div>

            {/* EXCHANGE RATES + MARKET */}
            <div className="yn-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--ink)' }}>Tỷ giá</h2>
                <BadgePercent size={16} color="var(--text-faint)" />
              </div>
              {fxRates.map((c, i) => (
                <div key={c.code} className="yn-fx-row" style={{ borderBottom: i < fxRates.length - 1 ? '1px solid var(--line)' : 'none' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>{c.flag}</span><span className="yn-fx-code">{c.code}</span>
                  </div>
                  <div>
                    <span className="yn-fx-sell yn-num">{c.sell.toLocaleString('vi-VN')} ₫</span>
                    <span className="yn-fx-chg" style={{ color: c.chg >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                      {c.chg >= 0 ? '+' : ''}{c.chg}%
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* SECURITY */}
            <div className="yn-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '11px', marginBottom: '6px' }}>
                <ShieldCheck size={18} color="var(--sapphire)" strokeWidth={2.2} />
                <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--ink)' }}>Bảo mật</h2>
              </div>
              {[
                { icon: <ShieldCheck size={15} color="var(--ink-soft)" />, title: 'Không chia sẻ mã OTP', desc: 'Cho bất kỳ ai, kể cả nhân viên ngân hàng' },
                { icon: <Gift size={15} color="var(--ink-soft)" />, title: 'Ưu đãi tháng 6', desc: 'Miễn phí chuyển khoản liên ngân hàng' },
              ].map((s, i) => (
                <div className="yn-sec-row" key={i} style={{ borderBottom: i === 0 ? '1px solid var(--line)' : 'none' }}>
                  <div className="yn-sec-ic">{s.icon}</div>
                  <div style={{ flex: 1 }}>
                    <p className="yn-sec-title">{s.title}</p>
                    <p className="yn-sec-desc">{s.desc}</p>
                  </div>
                  <ChevronRight size={14} color="var(--text-faint)" />
                </div>
              ))}
            </div>

            {/* NOTIFICATIONS */}
            <div className="yn-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--ink)' }}>Thông báo gần đây</h2>
                <span className="link" style={{ color: 'var(--sapphire)', fontSize: '12px' }}>Xem tất cả</span>
              </div>
              {notifications.map((n, i) => (
                <div className="yn-notif-row" key={i}>
                  <div className="yn-notif-ic" style={{ background: TINT[n.tint].bg, color: TINT[n.tint].fg }}>{n.icon}</div>
                  <div>
                    <p className="yn-notif-text">{n.text}</p>
                    <p className="yn-notif-time">{n.time}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* REFERRAL */}
            <div className="yn-referral">
              <p className="yn-referral-title">Mời bạn bè, nhận ngay 100.000đ</p>
              <p className="yn-referral-desc">Chia sẻ mã giới thiệu của bạn — cả hai cùng nhận thưởng khi bạn bè mở tài khoản và giao dịch đầu tiên.</p>
              <div className="yn-referral-code">
                <span>YN-KHOI2025</span>
                <Copy size={15} style={{ cursor: 'pointer' }} />
              </div>
            </div>

            {/* BRANCH / ATM LOCATOR */}
            <div className="yn-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                <MapPin size={17} color="var(--sapphire)" strokeWidth={2.2} />
                <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--ink)' }}>Chi nhánh & ATM gần bạn</h2>
              </div>
              {nearbyBranches.map((b) => (
                <div className="yn-branch-row" key={b.name}>
                  <div className="yn-branch-ic"><Building2 size={16} /></div>
                  <div style={{ flex: 1 }}>
                    <p className="yn-branch-name">{b.name}</p>
                    <p className="yn-branch-meta">{b.type} · cách {b.dist}</p>
                  </div>
                  <span className={`yn-branch-status ${b.open ? 'open' : 'closed'}`}>{b.open ? 'Đang mở' : 'Đã đóng'}</span>
                </div>
              ))}
            </div>

            {/* FAQ */}
            <div className="yn-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '2px' }}>
                <HelpCircle size={17} color="var(--gold-deep)" strokeWidth={2.2} />
                <h2 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--ink)' }}>Câu hỏi thường gặp</h2>
              </div>
              {faqItems.map((f) => (
                <div className="yn-faq-row" key={f.q}>
                  <div className="yn-faq-q"><MessageCircle size={14} color="var(--text-faint)" />{f.q}</div>
                  <p className="yn-faq-a">{f.a}</p>
                </div>
              ))}
            </div>

            {/* LUCKY NUMBERS — mini widget "cho vui" đi kèm Vietlott, lấp khoảng trống cột phải */}
            <LuckyNumbersCard />

            {/* LỊCH QUAY VIETLOTT — lấp nốt phần trống còn lại cuối cột phải */}
            <VietlottScheduleCard />

          </div>
        </div>

        {/* VIETLOTT MEGA 6/45 — góc "cho vui" của trang chủ */}
        <VietlottWidget />

        {/* APP DOWNLOAD STRIP */}
        <div className="yn-appstrip">
          <Smartphone size={30} color="var(--gold-deep)" strokeWidth={1.8} />
          <div className="yn-appstrip-text">
            <p className="yn-appstrip-title">Tải ứng dụng YN Banking</p>
            <p className="yn-appstrip-desc">Trải nghiệm mượt mà hơn, nhận thông báo tức thì và ưu đãi riêng trên app</p>
          </div>
          <div className="yn-appstrip-btn"><Download size={15} /> Tải ngay</div>
        </div>

        {/* PARTNER MARQUEE — hai dải chạy ngược chiều cho sinh động */}
        <div className="yn-marquee">
          <div className="yn-marquee-track">
            {[...partnerStrip, ...partnerStrip].map((p, i) => (
              <span className="yn-marquee-item" key={i}>Ưu đãi tại {p}</span>
            ))}
          </div>
          <div className="yn-marquee-track reverse">
            {[...partnerStrip2, ...partnerStrip2].map((p, i) => (
              <span className="yn-marquee-item" key={i}>Hoàn tiền tại {p}</span>
            ))}
          </div>
          <div className="yn-marquee-track forward-slow">
            {[...partnerStrip3, ...partnerStrip3].map((p, i) => (
              <span className="yn-marquee-item" key={i}>Ưu đãi độc quyền tại {p}</span>
            ))}
          </div>
        </div>

        {/* FOOTER */}
        <div className="yn-footer">
          <div className="yn-footer-pill">
            <Sparkles size={13} strokeWidth={2.2} color="var(--gold-deep)" />
            YN Banking · Secure Digital Banking Experience
          </div>
        </div>

      </div>

      {/* MODAL ƯU ĐÃI LIÊN QUAN — mở khi bấm vào 1 card ở trên */}
      <PromotionModal
        open={!!promoModal}
        cardKey={promoModal?.key}
        cardTitle={promoModal?.title}
        onClose={() => setPromoModal(null)}
      />
    </div>
  );
}