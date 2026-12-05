// Script tạo dữ liệu mẫu cho bảng Promotion — chạy 1 lần để demo tính năng
// "bấm vào card → hiện ưu đãi liên quan" trên Dashboard.
//
// Cách chạy (từ thư mục backend/):
//   node scripts/seedPromotions.js
//
// Script sẽ XÓA sạch dữ liệu Promotion cũ rồi chèn lại bộ dữ liệu mẫu bên
// dưới — chạy lại bao nhiêu lần cũng an toàn, không bị trùng lặp. Mỗi card
// trên Dashboard giờ có 8 ưu đãi mẫu (160 ưu đãi tổng cộng), kèm ảnh minh
// họa THẬT — ảnh do mình tự lên Unsplash tìm theo đúng chủ đề của từng card
// (thời trang ra ảnh quần áo thật, du lịch ra ảnh máy bay/bãi biển thật,
// spa ra ảnh spa thật...), KHÔNG còn dùng picsum.photos/loremflickr (ảnh
// random không liên quan nội dung) như bản cũ nữa.
//
// Cách lấy ảnh: search trực tiếp trên unsplash.com theo từ khóa tiếng Anh
// khớp chủ đề (vd "cinema movie theater", "beauty skincare cosmetics"...),
// lấy URL ảnh CDN thật (images.unsplash.com / plus.unsplash.com) — không
// cần API key, hotlink thẳng. Mỗi card có 8 ảnh khác nhau, khớp 8 ưu đãi.
// Lưu ý: link CDN của Unsplash nhìn chung rất ổn định và không bị chặn bởi
// trình duyệt/ad-blocker thông thường, nhưng không có gì đảm bảo 100% tồn
// tại vĩnh viễn — nếu sau này có link nào chết thì chỉ cần search lại trên
// unsplash.com và thay URL tương ứng trong CARD_IMAGE_URLS bên dưới.

require('dotenv').config();
const mongoose = require('mongoose');
const Promotion = require('../models/Promotion');

// Hầu hết project đặt tên biến môi trường là MONGO_URI hoặc MONGODB_URI —
// script tự dò cả 2, nếu backend của bạn dùng tên khác thì sửa dòng dưới.
const MONGO_URI =
  process.env.MONGO_URI ||
  process.env.MONGODB_URI ||
  'mongodb://127.0.0.1:27017/yn_banking';

// Nhãn chủ đề (tiếng Anh) cho từng card — dùng làm từ khóa để tìm ảnh, và
// vẫn giữ lại để tương thích ngược / dễ đọc khi cần tra cứu chủ đề của 1
// card. Ảnh thật nằm ở CARD_IMAGE_URLS ngay bên dưới.
const CARD_IMAGE_KEYWORD = {
  'thoi-trang': 'fashion,clothing',
  'phim-anh': 'cinema,movietheater',
  'am-thuc': 'food,restaurant',
  'du-lich': 'travel,vacation',
  'lam-dep': 'beauty,skincare',
  'am-nhac': 'music,concert',
  'hoan-5-visa': 'creditcard,shopping',
  'lai-suat-8-2': 'savings,bank',
  'mien-phi-atm': 'atm,cash',
  'giam-20-ve-may-bay': 'airplane,airport',
  'hoc-phi-tra-gop-0': 'university,graduation',
  'bao-hiem-suc-khoe': 'healthcare,doctor',
  'the-tin-dung': 'creditcard,wallet',
  'vay-tieu-dung': 'money,cash',
  'bao-hiem-so': 'insurance,family',
  'dau-tu-quy-mo': 'stockmarket,investment',
  'vay-mua-xe': 'car,automobile',
  'tra-gop-hoc-phi': 'school,student',
  'uu-dai-doi-tac': 'shopping,retail',
  'gioi-thieu-ban-be': 'friends,people',
};

// Ảnh THẬT lấy từ Unsplash (tìm bằng tay theo đúng chủ đề tiếng Anh ở trên,
// vd "cinema movie theater", "beauty skincare cosmetics"...). Mỗi cardKey
// có 8 URL ảnh khác nhau, khớp 8 ưu đãi mẫu của card đó — không phải ảnh
// random/placeholder nữa. URL là link CDN chính thức của Unsplash
// (images.unsplash.com / plus.unsplash.com), hotlink trực tiếp, không cần
// API key. Thêm sẵn tham số resize (?auto=format&fit=crop&w=800&q=80) để
// ảnh tải nhanh và đồng đều kích thước trên Dashboard.
const UNSPLASH_PARAMS = 'auto=format&fit=crop&w=800&q=80';
const u = (path) => `${path}?${UNSPLASH_PARAMS}`;

const CARD_IMAGE_URLS = {
  // Thời trang — quần áo, cửa hàng thời trang
  'thoi-trang': [
    u('https://plus.unsplash.com/premium_photo-1664202526559-e21e9c0fb46a'),
    u('https://images.unsplash.com/photo-1558769132-cb1aea458c5e'),
    u('https://images.unsplash.com/photo-1515886657613-9f3515b0c78f'),
    u('https://images.unsplash.com/photo-1483985988355-763728e1935b'),
    u('https://plus.unsplash.com/premium_photo-1675186049366-64a655f8f537'),
    u('https://images.unsplash.com/photo-1557777586-f6682739fcf3'),
    u('https://images.unsplash.com/photo-1529139574466-a303027c1d8b'),
    u('https://images.unsplash.com/photo-1603189343302-e603f7add05a'),
  ],
  // Phim ảnh — rạp chiếu phim, ghế rạp, màn hình
  'phim-anh': [
    u('https://plus.unsplash.com/premium_photo-1664303124313-126bf7456982'),
    u('https://images.unsplash.com/photo-1608170825938-a8ea0305d46c'),
    u('https://images.unsplash.com/photo-1688678004647-945d5aaf91c1'),
    u('https://images.unsplash.com/photo-1635400138431-0bbde4d01484'),
    u('https://plus.unsplash.com/premium_photo-1726848094123-b69f8c83b824'),
    u('https://images.unsplash.com/photo-1668890094751-6986d0ca9dfc'),
    u('https://images.unsplash.com/photo-1640127249305-793865c2efe1'),
    u('https://images.unsplash.com/photo-1561722798-9a732d141027'),
  ],
  // Ẩm thực — món ăn, nhà hàng
  'am-thuc': [
    u('https://plus.unsplash.com/premium_photo-1673830185894-9030c9e7eba9'),
    u('https://images.unsplash.com/photo-1414235077428-338989a2e8c0'),
    u('https://images.unsplash.com/photo-1467003909585-2f8a72700288'),
    u('https://images.unsplash.com/photo-1663530761401-15eefb544889'),
    u('https://plus.unsplash.com/premium_photo-1674106348025-0d45c1b8ff4a'),
    u('https://images.unsplash.com/photo-1515003197210-e0cd71810b5f'),
    u('https://images.unsplash.com/photo-1515668236457-83c3b8764839'),
    u('https://images.unsplash.com/photo-1565895405140-6b9830a88c19'),
  ],
  // Du lịch — bãi biển, nghỉ dưỡng
  'du-lich': [
    u('https://plus.unsplash.com/premium_photo-1661964304872-7b715cf38cd1'),
    u('https://images.unsplash.com/photo-1519046904884-53103b34b206'),
    u('https://images.unsplash.com/photo-1550399504-8953e1a6ac87'),
    u('https://images.unsplash.com/photo-1644333192141-1135d690734f'),
    u('https://plus.unsplash.com/premium_photo-1677691961750-36f729ac8ae5'),
    u('https://images.unsplash.com/photo-1473496169904-658ba7c44d8a'),
    u('https://images.unsplash.com/photo-1602088113235-229c19758e9f'),
    u('https://images.unsplash.com/photo-1473186578172-c141e6798cf4'),
  ],
  // Làm đẹp — mỹ phẩm, skincare
  'lam-dep': [
    u('https://plus.unsplash.com/premium_photo-1684407616442-8d5a1b7c978e'),
    u('https://images.unsplash.com/photo-1580870069867-74c57ee1bb07'),
    u('https://images.unsplash.com/photo-1596462502278-27bfdc403348'),
    u('https://images.unsplash.com/photo-1608979048467-6194dabc6a3d'),
    u('https://images.unsplash.com/photo-1576426863848-c21f53c60b19'),
    u('https://images.unsplash.com/photo-1748543668676-ea8241cb3886'),
    u('https://images.unsplash.com/photo-1629380108599-ea06489d66f5'),
    u('https://images.unsplash.com/photo-1598460880248-71ec6d2d582b'),
  ],
  // Âm nhạc — concert, sân khấu
  'am-nhac': [
    u('https://plus.unsplash.com/premium_photo-1661286678499-211423a9ff5e'),
    u('https://images.unsplash.com/photo-1459749411175-04bf5292ceea'),
    u('https://images.unsplash.com/photo-1563841930606-67e2bce48b78'),
    u('https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3'),
    u('https://plus.unsplash.com/premium_photo-1661299213170-6ca8f722f906'),
    u('https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3'),
    u('https://images.unsplash.com/photo-1514525253161-7a46d19cd819'),
    u('https://images.unsplash.com/photo-1506157786151-b8491531f063'),
  ],
  // Hoàn 5% VISA — thẻ, mua sắm online
  'hoan-5-visa': [
    u('https://plus.unsplash.com/premium_photo-1664475347754-f633cb166d13'),
    u('https://images.unsplash.com/photo-1563013544-824ae1b704d3'),
    u('https://images.unsplash.com/photo-1713947506242-8fcae733d158'),
    u('https://images.unsplash.com/photo-1733503747506-773e56e4078f'),
    u('https://plus.unsplash.com/premium_photo-1661781334612-97098471e818'),
    u('https://images.unsplash.com/photo-1609429019995-8c40f49535a5'),
    u('https://images.unsplash.com/photo-1556742502-ec7c0e9f34b1'),
    u('https://plus.unsplash.com/premium_photo-1699973056666-b1eed2289d75'),
  ],
  // Lãi suất tiết kiệm — tiền, ngân hàng
  'lai-suat-8-2': [
    u('https://plus.unsplash.com/premium_photo-1680230177520-e87271066e5d'),
    u('https://images.unsplash.com/photo-1607863680198-23d4b2565df0'),
    u('https://images.unsplash.com/photo-1459257831348-f0cdd359235f'),
    u('https://images.unsplash.com/photo-1633158829585-23ba8f7c8caf'),
    u('https://images.unsplash.com/photo-1633158829875-e5316a358c6f'),
    u('https://images.unsplash.com/photo-1554768804-50c1e2b50a6e'),
    u('https://images.unsplash.com/photo-1534951009808-766178b47a4f'),
    u('https://images.unsplash.com/photo-1633158829556-6ea20ad39b4f'),
  ],
  // Miễn phí ATM — cây ATM, rút tiền
  'mien-phi-atm': [
    u('https://plus.unsplash.com/premium_photo-1675055730240-96a4ed84e482'),
    u('https://images.unsplash.com/photo-1710149459994-480e2b5c3b16'),
    u('https://images.unsplash.com/photo-1601597111158-2fceff292cdc'),
    u('https://images.unsplash.com/photo-1631528754981-dcbce4d4d652'),
    u('https://plus.unsplash.com/premium_photo-1661436541829-3e4e6720c1c6'),
    u('https://images.unsplash.com/photo-1611605862651-c91b8778ce01'),
    u('https://images.unsplash.com/photo-1551260627-fd1b6daa6224'),
    u('https://images.unsplash.com/photo-1533421644343-45b606745fb1'),
  ],
  // Giảm 20% vé máy bay — máy bay, sân bay
  'giam-20-ve-may-bay': [
    u('https://plus.unsplash.com/premium_photo-1661962354730-cda54fa4f9f1'),
    u('https://images.unsplash.com/photo-1583150647472-d239652a12f5'),
    u('https://images.unsplash.com/photo-1466691623998-d607fab1ca29'),
    u('https://images.unsplash.com/photo-1628354215124-dd0ab72828ac'),
    u('https://plus.unsplash.com/premium_photo-1661957173884-901e33146e92'),
    u('https://images.unsplash.com/photo-1571306603861-20c055ab2e5c'),
    u('https://images.unsplash.com/photo-1572198404182-2c115d89fb26'),
    u('https://images.unsplash.com/photo-1670926774123-4e36ed8f5fd1'),
  ],
  // Học phí trả góp 0% — tốt nghiệp, đại học
  'hoc-phi-tra-gop-0': [
    u('https://plus.unsplash.com/premium_photo-1713296255442-e9338f42aad8'),
    u('https://images.unsplash.com/photo-1541339907198-e08756dedf3f'),
    u('https://images.unsplash.com/photo-1623461487986-9400110de28e'),
    u('https://images.unsplash.com/photo-1590012314607-cda9d9b699ae'),
    u('https://images.unsplash.com/photo-1627556704290-2b1f5853ff78'),
    u('https://images.unsplash.com/photo-1525921429624-479b6a26d84d'),
    u('https://images.unsplash.com/photo-1658235081483-8f06aa0882cf'),
    u('https://images.unsplash.com/photo-1533854775446-95c4609da544'),
  ],
  // Bảo hiểm sức khỏe — bác sĩ, bệnh viện
  'bao-hiem-suc-khoe': [
    u('https://plus.unsplash.com/premium_photo-1673953510197-0950d951c6d9'),
    u('https://images.unsplash.com/photo-1532938911079-1b06ac7ceec7'),
    u('https://images.unsplash.com/photo-1638202993928-7267aad84c31'),
    u('https://images.unsplash.com/photo-1612349317150-e413f6a5b16d'),
    u('https://plus.unsplash.com/premium_photo-1682130277144-423d6b582e56'),
    u('https://images.unsplash.com/photo-1550831107-1553da8c8464'),
    u('https://images.unsplash.com/photo-1666886573531-48d2e3c2b684'),
    u('https://images.unsplash.com/photo-1582750433449-648ed127bb54'),
  ],
  // Thẻ tín dụng — thẻ, ví
  'the-tin-dung': [
    u('https://plus.unsplash.com/premium_photo-1681589453747-53fd893fa420'),
    u('https://images.unsplash.com/photo-1560472355-536de3962603'),
    u('https://images.unsplash.com/photo-1614330316567-11d8e572db16'),
    u('https://plus.unsplash.com/premium_photo-1672759267829-17e48ef96660'),
    u('https://images.unsplash.com/photo-1637262448017-0fbbec87a898'),
    u('https://images.unsplash.com/photo-1614267119077-51bdcbf9f77a'),
    u('https://images.unsplash.com/photo-1703355685823-53577f97f54e'),
    u('https://images.unsplash.com/photo-1609429019995-8c40f49535a5'),
  ],
  // Vay tiêu dùng — tiền mặt
  'vay-tieu-dung': [
    u('https://plus.unsplash.com/premium_photo-1681469490618-c24cc20bef1c'),
    u('https://images.unsplash.com/photo-1526304640581-d334cdbbf45e'),
    u('https://images.unsplash.com/photo-1593672715438-d88a70629abe'),
    u('https://images.unsplash.com/photo-1553729459-efe14ef6055d'),
    u('https://plus.unsplash.com/premium_photo-1681469490587-cf7ff1d6fc00'),
    u('https://images.unsplash.com/photo-1593672755342-741a7f868732'),
    u('https://images.unsplash.com/photo-1518458028785-8fbcd101ebb9'),
    u('https://images.unsplash.com/photo-1698584200770-3838c3690a27'),
  ],
  // Bảo hiểm số — gia đình
  'bao-hiem-so': [
    u('https://plus.unsplash.com/premium_photo-1661475916373-5aaaeb4a5393'),
    u('https://images.unsplash.com/photo-1475503572774-15a45e5d60b9'),
    u('https://images.unsplash.com/photo-1648221350871-e3ae3c8d0f58'),
    u('https://images.unsplash.com/photo-1628705249474-fdf782614c21'),
    u('https://images.unsplash.com/photo-1560328055-e938bb2ed50a'),
    u('https://images.unsplash.com/photo-1532377416656-e35d0e574765'),
    u('https://images.unsplash.com/photo-1597524678053-5e6fef52d8a3'),
    u('https://images.unsplash.com/photo-1758227365187-016878604d94'),
  ],
  // Đầu tư quỹ mở — biểu đồ chứng khoán
  'dau-tu-quy-mo': [
    u('https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3'),
    u('https://images.unsplash.com/photo-1651341050677-24dba59ce0fd'),
    u('https://images.unsplash.com/photo-1590283603385-17ffb3a7f29f'),
    u('https://images.unsplash.com/photo-1560221328-12fe60f83ab8'),
    u('https://images.unsplash.com/photo-1689732888407-310424e3a372'),
    u('https://images.unsplash.com/photo-1745270917233-65e776a47547'),
    u('https://images.unsplash.com/photo-1648275913341-7973ae7bc9b3'),
    u('https://images.unsplash.com/photo-1535320903710-d993d3d77d29'),
  ],
  // Vay mua xe — ô tô
  'vay-mua-xe': [
    u('https://plus.unsplash.com/premium_photo-1682125845754-9a4b0d77a66a'),
    u('https://images.unsplash.com/photo-1489824904134-891ab64532f1'),
    u('https://images.unsplash.com/photo-1555353540-64580b51c258'),
    u('https://images.unsplash.com/photo-1494697536454-6f39e2cc972d'),
    u('https://plus.unsplash.com/premium_photo-1695016595053-254e4a7a1f29'),
    u('https://images.unsplash.com/photo-1441148345475-03a2e82f9719'),
    u('https://images.unsplash.com/photo-1590362891991-f776e747a588'),
    u('https://images.unsplash.com/photo-1506719040632-7d586470c936'),
  ],
  // Trả góp học phí — lớp học, học sinh
  'tra-gop-hoc-phi': [
    u('https://plus.unsplash.com/premium_photo-1664299825291-909568eb8db7'),
    u('https://images.unsplash.com/photo-1577896851231-70ef18881754'),
    u('https://images.unsplash.com/photo-1581726707445-75cbe4efc586'),
    u('https://images.unsplash.com/photo-1659070953831-dd4fa16222fb'),
    u('https://plus.unsplash.com/premium_photo-1690479510451-d928ab95eb63'),
    u('https://images.unsplash.com/photo-1598981457915-aea220950616'),
    u('https://images.unsplash.com/photo-1763098844157-d0fffcc966a1'),
    u('https://images.unsplash.com/photo-1574130303188-31a915382726'),
  ],
  // Ưu đãi đối tác — cửa hàng bán lẻ, trung tâm thương mại
  'uu-dai-doi-tac': [
    u('https://plus.unsplash.com/premium_photo-1683141052679-942eb9e77760'),
    u('https://images.unsplash.com/photo-1582570705862-93fdac879b4a'),
    u('https://images.unsplash.com/photo-1759323321196-2813db509285'),
    u('https://images.unsplash.com/photo-1618485954752-ce7eea110344'),
    u('https://plus.unsplash.com/premium_photo-1683121817275-85d1dcf9e4c4'),
    u('https://images.unsplash.com/photo-1719586902338-bbfa49db95fc'),
    u('https://images.unsplash.com/photo-1759496434732-d3d48cab592c'),
    u('https://images.unsplash.com/photo-1761333477936-56fbc7851c65'),
  ],
  // Giới thiệu bạn bè — nhóm bạn bè
  'gioi-thieu-ban-be': [
    u('https://plus.unsplash.com/premium_photo-1661719880750-4c0de579cd09'),
    u('https://images.unsplash.com/photo-1506869640319-fe1a24fd76dc'),
    u('https://images.unsplash.com/photo-1511632765486-a01980e01a18'),
    u('https://images.unsplash.com/photo-1582213782179-e0d53f98f2ca'),
    u('https://plus.unsplash.com/premium_photo-1664461348296-2dc2207b1c82'),
    u('https://images.unsplash.com/photo-1529156069898-49953e39b3ac'),
    u('https://images.unsplash.com/photo-1625283518288-00362afc8663'),
    u('https://images.unsplash.com/photo-1511988617509-a57c8a288659'),
  ],
};

const promotions = [
  // ══════════════════════════════════════════════════════════
  // ƯU ĐÃI THEO DANH MỤC
  // ══════════════════════════════════════════════════════════

  // ─── Thời trang ───
  { cardKey: 'thoi-trang', cardGroup: 'category', title: 'Giảm 20% tại Coolmate', badge: 'Hot', discountText: '-20%', description: 'Áp dụng cho đơn hàng thanh toán qua thẻ YN Banking tại Coolmate.', terms: 'Áp dụng cho hóa đơn từ 300.000đ, không áp dụng cùng chương trình khác.', partner: 'Coolmate' },
  { cardKey: 'thoi-trang', cardGroup: 'category', title: 'Hoàn 8% tại Uniqlo', badge: 'Nổi bật', discountText: 'Hoàn 8%', description: 'Hoàn tiền trực tiếp vào tài khoản khi thanh toán tại hệ thống Uniqlo toàn quốc.', terms: 'Tối đa 150.000đ/giao dịch.', partner: 'Uniqlo' },
  { cardKey: 'thoi-trang', cardGroup: 'category', title: 'Giảm 15% tại Zara', badge: 'Mới', discountText: '-15%', description: 'Ưu đãi áp dụng cho bộ sưu tập mới nhất tại các cửa hàng Zara trên toàn quốc.', terms: 'Không áp dụng cho hàng đã giảm giá sẵn.', partner: 'Zara' },
  { cardKey: 'thoi-trang', cardGroup: 'category', title: 'Miễn phí vận chuyển tại H&M', badge: '', discountText: 'Freeship', description: 'Miễn phí vận chuyển cho mọi đơn hàng khi thanh toán online bằng thẻ YN Banking.', terms: 'Áp dụng cho đơn hàng từ 200.000đ.', partner: 'H&M' },
  { cardKey: 'thoi-trang', cardGroup: 'category', title: 'Hoàn 12% phụ kiện Charles & Keith', badge: 'Giới hạn', discountText: 'Hoàn 12%', description: 'Hoàn tiền khi mua túi xách, giày dép tại Charles & Keith.', terms: 'Tối đa 200.000đ/giao dịch, áp dụng đến hết tháng.', partner: 'Charles & Keith' },
  { cardKey: 'thoi-trang', cardGroup: 'category', title: 'Giảm 10% tại Canifa', badge: '', discountText: '-10%', description: 'Áp dụng cho các sản phẩm thời trang gia đình tại hệ thống Canifa.', terms: 'Áp dụng cho hóa đơn từ 250.000đ.', partner: 'Canifa' },
  { cardKey: 'thoi-trang', cardGroup: 'category', title: 'Giảm 18% giày thể thao Adidas', badge: 'Hot', discountText: '-18%', description: 'Ưu đãi cho các mẫu giày thể thao mới nhất tại hệ thống Adidas.', terms: 'Áp dụng cho hóa đơn từ 800.000đ.', partner: 'Adidas' },
  { cardKey: 'thoi-trang', cardGroup: 'category', title: 'Hoàn 10% tại Routine', badge: 'Mới', discountText: 'Hoàn 10%', description: 'Hoàn tiền cho các sản phẩm thời trang unisex tại chuỗi cửa hàng Routine.', terms: 'Tối đa 80.000đ/giao dịch.', partner: 'Routine' },

  // ─── Phim ảnh ───
  { cardKey: 'phim-anh', cardGroup: 'category', title: 'Mua 1 tặng 1 vé CGV', badge: 'Giới hạn', discountText: '1 tặng 1', description: 'Áp dụng cho suất chiếu từ Thứ 2 - Thứ 5 khi thanh toán qua app CGV liên kết thẻ.', terms: 'Không áp dụng suất chiếu cuối tuần & ngày lễ.', partner: 'CGV Cinemas' },
  { cardKey: 'phim-anh', cardGroup: 'category', title: 'Giảm 30% Netflix 3 tháng đầu', badge: 'Mới', discountText: '-30%', description: 'Ưu đãi dành riêng cho khách hàng thanh toán gói Netflix qua thẻ YN Banking.', terms: 'Áp dụng cho tài khoản đăng ký mới.', partner: 'Netflix', imgKeyword: 'streaming,television' },
  { cardKey: 'phim-anh', cardGroup: 'category', title: 'Combo bắp nước 39.000đ tại Lotte Cinema', badge: 'Hot', discountText: '39.000đ', description: 'Giá ưu đãi cho combo bắp rang + nước ngọt khi mua kèm vé xem phim.', terms: 'Áp dụng tại quầy, xuất trình thẻ YN Banking.', partner: 'Lotte Cinema', imgKeyword: 'popcorn,cinema' },
  { cardKey: 'phim-anh', cardGroup: 'category', title: 'Mua 1 tặng 1 thứ Tư tại Galaxy Cinema', badge: 'Giới hạn', discountText: '1 tặng 1', description: 'Ưu đãi vé xem phim áp dụng riêng cho ngày thứ Tư hàng tuần.', terms: 'Số lượng vé ưu đãi có hạn mỗi suất chiếu.', partner: 'Galaxy Cinema' },
  { cardKey: 'phim-anh', cardGroup: 'category', title: 'Hoàn 10% khi đặt vé BHD Star qua QR Pay', badge: 'Nổi bật', discountText: 'Hoàn 10%', description: 'Hoàn tiền cho mọi giao dịch đặt vé qua tính năng QR Pay của YN Banking.', terms: 'Tối đa 30.000đ/giao dịch.', partner: 'BHD Star' },
  { cardKey: 'phim-anh', cardGroup: 'category', title: 'Giảm 20% gói Danet xem phim', badge: '', discountText: '-20%', description: 'Ưu đãi cho gói xem phim trực tuyến Danet khi thanh toán định kỳ qua thẻ.', terms: 'Áp dụng cho 3 chu kỳ thanh toán đầu tiên.', partner: 'Danet', imgKeyword: 'streaming,laptop' },
  { cardKey: 'phim-anh', cardGroup: 'category', title: 'Giảm 25% vé suất chiếu sớm tại CGV', badge: 'Hot', discountText: '-25%', description: 'Áp dụng cho suất chiếu buổi sáng trước 11h tại các rạp CGV.', terms: 'Áp dụng từ Thứ 2 đến Thứ 6.', partner: 'CGV Cinemas' },
  { cardKey: 'phim-anh', cardGroup: 'category', title: 'Ưu đãi vé đôi tại Beta Cinemas', badge: 'Mới', discountText: '-35% vé đôi', description: 'Áp dụng cho combo 2 vé xem phim khi đặt cùng lúc qua ứng dụng.', terms: 'Áp dụng cho suất chiếu 2D.', partner: 'Beta Cinemas' },

  // ─── Ẩm thực ───
  { cardKey: 'am-thuc', cardGroup: 'category', title: 'Giảm 50.000đ đơn ShopeeFood', badge: 'Hot', discountText: '-50.000đ', description: 'Nhập mã YNBANK tại ShopeeFood khi thanh toán bằng thẻ YN Banking.', terms: 'Đơn tối thiểu 150.000đ, giới hạn 2 lượt/tháng.', partner: 'ShopeeFood' },
  { cardKey: 'am-thuc', cardGroup: 'category', title: 'Hoàn 10% GrabFood', badge: 'Nổi bật', discountText: 'Hoàn 10%', description: 'Hoàn tiền tự động cho mọi đơn GrabFood thanh toán qua ví liên kết.', terms: 'Tối đa 30.000đ/đơn.', partner: 'GrabFood' },
  { cardKey: 'am-thuc', cardGroup: 'category', title: 'Giảm 30.000đ đơn Baemin', badge: 'Mới', discountText: '-30.000đ', description: 'Áp dụng cho đơn hàng đầu tiên trong ngày khi thanh toán qua YN Banking.', terms: 'Đơn tối thiểu 100.000đ.', partner: 'Baemin' },
  { cardKey: 'am-thuc', cardGroup: 'category', title: 'Mua 2 tặng 1 tại The Coffee House', badge: 'Giới hạn', discountText: '2 tặng 1', description: 'Áp dụng cho các loại nước theo mùa tại hệ thống The Coffee House.', terms: 'Áp dụng khung giờ 14h-17h hàng ngày.', partner: 'The Coffee House', imgKeyword: 'coffee,cafe' },
  { cardKey: 'am-thuc', cardGroup: 'category', title: 'Giảm 15% tại Highlands Coffee', badge: '', discountText: '-15%', description: 'Ưu đãi khi thanh toán bằng thẻ YN Banking tại quầy hoặc qua app.', terms: 'Không áp dụng đồng thời với voucher khác.', partner: 'Highlands Coffee', imgKeyword: 'coffee,latte' },
  { cardKey: 'am-thuc', cardGroup: 'category', title: 'Hoàn 8% tại Phúc Long', badge: 'Hot', discountText: 'Hoàn 8%', description: 'Hoàn tiền cho mọi hóa đơn tại các cửa hàng Phúc Long trên toàn quốc.', terms: 'Tối đa 20.000đ/hóa đơn.', partner: 'Phúc Long', imgKeyword: 'tea,drink' },
  { cardKey: 'am-thuc', cardGroup: 'category', title: 'Giảm 20% buffet lẩu Haidilao', badge: 'Hot', discountText: '-20%', description: 'Ưu đãi cho hóa đơn ăn tối tại nhà hàng lẩu Haidilao khi thanh toán bằng thẻ.', terms: 'Áp dụng cho nhóm từ 2 người trở lên.', partner: 'Haidilao', imgKeyword: 'hotpot,restaurant' },
  { cardKey: 'am-thuc', cardGroup: 'category', title: 'Hoàn 15% đơn hàng Circle K Food', badge: 'Mới', discountText: 'Hoàn 15%', description: 'Hoàn tiền cho các món ăn nhanh mua tại cửa hàng tiện lợi Circle K.', terms: 'Tối đa 15.000đ/hóa đơn.', partner: 'Circle K' },

  // ─── Du lịch ───
  { cardKey: 'du-lich', cardGroup: 'category', title: 'Giảm 20% vé máy bay Vietjet', badge: 'Hot', discountText: '-20%', description: 'Áp dụng cho vé nội địa và quốc tế khi thanh toán qua QR Pay của YN Banking.', terms: 'Áp dụng đến hết các chặng bay trong năm.', partner: 'Vietjet Air', imgKeyword: 'airplane,flight' },
  { cardKey: 'du-lich', cardGroup: 'category', title: 'Ưu đãi phòng khách sạn Agoda', badge: 'Mới', discountText: '-15%', description: 'Giảm giá trực tiếp khi đặt phòng qua Agoda và thanh toán bằng thẻ YN Banking.', terms: 'Áp dụng cho đối tác khách sạn tham gia chương trình.', partner: 'Agoda', imgKeyword: 'hotel,resort' },
  { cardKey: 'du-lich', cardGroup: 'category', title: 'Hoàn 10% đặt tour qua Traveloka', badge: 'Nổi bật', discountText: 'Hoàn 10%', description: 'Hoàn tiền cho các gói tour trong nước và quốc tế đặt qua Traveloka.', terms: 'Tối đa 300.000đ/đơn.', partner: 'Traveloka', imgKeyword: 'beach,vacation' },
  { cardKey: 'du-lich', cardGroup: 'category', title: 'Giảm 500.000đ vé Bamboo Airways', badge: 'Giới hạn', discountText: '-500.000đ', description: 'Áp dụng cho vé hạng thương gia khi thanh toán bằng thẻ tín dụng YN Banking.', terms: 'Áp dụng cho các chặng bay quốc tế.', partner: 'Bamboo Airways', imgKeyword: 'airplane,airport' },
  { cardKey: 'du-lich', cardGroup: 'category', title: 'Ưu đãi 12% trên Booking.com', badge: '', discountText: '-12%', description: 'Giảm giá đặt phòng khách sạn, resort đối tác trên nền tảng Booking.com.', terms: 'Không áp dụng cho đặt phòng hủy miễn phí.', partner: 'Booking.com', imgKeyword: 'hotel,room' },
  { cardKey: 'du-lich', cardGroup: 'category', title: 'Tích lũy dặm bay Vietnam Airlines', badge: 'Mới', discountText: 'x2 dặm bay', description: 'Nhân đôi dặm bay tích lũy Bông Sen Vàng khi thanh toán vé qua YN Banking.', terms: 'Áp dụng cho hội viên Bông Sen Vàng.', partner: 'Vietnam Airlines', imgKeyword: 'airplane,sky' },
  { cardKey: 'du-lich', cardGroup: 'category', title: 'Giảm 25% thuê xe tự lái qua Mioto', badge: 'Hot', discountText: '-25%', description: 'Ưu đãi thuê xe tự lái cho chuyến du lịch của bạn, đặt xe qua ứng dụng Mioto.', terms: 'Áp dụng cho thuê xe từ 2 ngày trở lên.', partner: 'Mioto', imgKeyword: 'roadtrip,car' },
  { cardKey: 'du-lich', cardGroup: 'category', title: 'Combo villa nghỉ dưỡng giảm 30%', badge: 'Giới hạn', discountText: '-30%', description: 'Ưu đãi đặt villa, homestay nghỉ dưỡng tại các điểm du lịch nổi tiếng.', terms: 'Áp dụng cho đặt phòng từ 2 đêm.' , imgKeyword: 'villa,pool' },

  // ─── Làm đẹp ───
  { cardKey: 'lam-dep', cardGroup: 'category', title: 'Giảm 12% dịch vụ spa', badge: 'Nổi bật', discountText: '-12%', description: 'Áp dụng tại hệ thống spa & thẩm mỹ viện liên kết trên toàn quốc.', terms: 'Không áp dụng dịch vụ đang khuyến mãi khác.', partner: 'Beauty Partner Network', imgKeyword: 'spa,massage' },
  { cardKey: 'lam-dep', cardGroup: 'category', title: 'Hoàn 12% phụ kiện & giày dép', badge: 'Hot', discountText: 'Hoàn 12%', description: 'Hoàn tiền khi mua sắm phụ kiện, giày dép tại các thương hiệu liên kết.', terms: 'Tối đa 100.000đ/giao dịch.', partner: 'Nhiều thương hiệu' },
  { cardKey: 'lam-dep', cardGroup: 'category', title: 'Giảm 20% tại Guardian', badge: 'Mới', discountText: '-20%', description: 'Ưu đãi cho các sản phẩm chăm sóc da và mỹ phẩm tại hệ thống Guardian.', terms: 'Áp dụng cho hóa đơn từ 200.000đ.', partner: 'Guardian', imgKeyword: 'skincare,cosmetics' },
  { cardKey: 'lam-dep', cardGroup: 'category', title: 'Hoàn 10% tại Watsons', badge: '', discountText: 'Hoàn 10%', description: 'Hoàn tiền cho mọi đơn hàng thanh toán qua thẻ YN Banking tại Watsons.', terms: 'Tối đa 50.000đ/giao dịch.', partner: 'Watsons', imgKeyword: 'cosmetics,makeup' },
  { cardKey: 'lam-dep', cardGroup: 'category', title: 'Giảm 25% mỹ phẩm L\'Oréal Paris', badge: 'Giới hạn', discountText: '-25%', description: 'Áp dụng cho dòng sản phẩm chăm sóc da mặt và trang điểm L\'Oréal Paris.', terms: 'Áp dụng tại các quầy đối tác trong siêu thị.', partner: 'L\'Oréal Paris', imgKeyword: 'makeup,beauty' },
  { cardKey: 'lam-dep', cardGroup: 'category', title: 'Hoàn 15% tại Hasaki', badge: 'Hot', discountText: 'Hoàn 15%', description: 'Hoàn tiền cho đơn hàng mỹ phẩm, chăm sóc da tại hệ thống Hasaki.', terms: 'Tối đa 150.000đ/đơn.', partner: 'Hasaki', imgKeyword: 'skincare,cosmetics' },
  { cardKey: 'lam-dep', cardGroup: 'category', title: 'Giảm 18% dịch vụ tóc tại Fresh Beauty Salon', badge: 'Mới', discountText: '-18%', description: 'Ưu đãi cho dịch vụ cắt, uốn, nhuộm tóc tại chuỗi salon liên kết.', terms: 'Đặt lịch trước qua ứng dụng để áp dụng ưu đãi.', imgKeyword: 'hairsalon,haircut' },
  { cardKey: 'lam-dep', cardGroup: 'category', title: 'Hoàn 10% dịch vụ nail tại Le Nail Spa', badge: '', discountText: 'Hoàn 10%', description: 'Hoàn tiền cho dịch vụ làm móng tại hệ thống Le Nail Spa.', terms: 'Tối đa 40.000đ/lượt.', imgKeyword: 'nailsalon,manicure' },

  // ─── Âm nhạc ───
  { cardKey: 'am-nhac', cardGroup: 'category', title: 'Giảm 25% Spotify Premium', badge: 'Mới', discountText: '-25%', description: 'Ưu đãi riêng cho 3 tháng đầu đăng ký Spotify Premium.', terms: 'Áp dụng cho tài khoản chưa từng dùng Premium.', partner: 'Spotify', imgKeyword: 'headphones,music' },
  { cardKey: 'am-nhac', cardGroup: 'category', title: 'Giảm 20% Apple Music', badge: '', discountText: '-20%', description: 'Áp dụng khi thanh toán gói Apple Music hàng tháng qua thẻ YN Banking.', terms: 'Áp dụng cho 6 chu kỳ thanh toán đầu.', partner: 'Apple Music', imgKeyword: 'earbuds,music' },
  { cardKey: 'am-nhac', cardGroup: 'category', title: 'Hoàn 15% gói VIP Zing MP3', badge: 'Hot', discountText: 'Hoàn 15%', description: 'Hoàn tiền khi nâng cấp gói nghe nhạc không quảng cáo trên Zing MP3.', terms: 'Tối đa 20.000đ/giao dịch.', partner: 'Zing MP3' },
  { cardKey: 'am-nhac', cardGroup: 'category', title: 'Giảm 20% vé hòa nhạc qua Ticketbox', badge: 'Giới hạn', discountText: '-20%', description: 'Áp dụng cho các đêm nhạc hội, concert trong tháng khi thanh toán qua QR Pay.', terms: 'Số lượng vé ưu đãi có hạn.', partner: 'Ticketbox', imgKeyword: 'concert,stage' },
  { cardKey: 'am-nhac', cardGroup: 'category', title: 'Miễn phí 1 tháng YouTube Music', badge: 'Mới', discountText: 'Miễn phí 1 tháng', description: 'Tặng 1 tháng trải nghiệm YouTube Music Premium cho khách hàng mới.', terms: 'Áp dụng 1 lần cho mỗi tài khoản.', partner: 'YouTube Music' },
  { cardKey: 'am-nhac', cardGroup: 'category', title: 'Hoàn 10% gói VIP Nhaccuatui', badge: '', discountText: 'Hoàn 10%', description: 'Hoàn tiền khi đăng ký gói nghe nhạc chất lượng cao trên Nhaccuatui.', terms: 'Tối đa 10.000đ/giao dịch.', partner: 'Nhaccuatui' },
  { cardKey: 'am-nhac', cardGroup: 'category', title: 'Giảm 30% vé đêm nhạc EDM cuối tuần', badge: 'Hot', discountText: '-30%', description: 'Ưu đãi vé các sự kiện âm nhạc điện tử cuối tuần tại các venue liên kết.', terms: 'Áp dụng cho vé mua trước 3 ngày.', imgKeyword: 'concert,dj' },
  { cardKey: 'am-nhac', cardGroup: 'category', title: 'Hoàn 12% mua nhạc cụ tại Việt Thương Music', badge: 'Mới', discountText: 'Hoàn 12%', description: 'Hoàn tiền khi mua đàn guitar, piano điện tại hệ thống Việt Thương Music.', terms: 'Tối đa 500.000đ/giao dịch.', imgKeyword: 'guitar,instrument' },

  // ══════════════════════════════════════════════════════════
  // ƯU ĐÃI CHO BẠN
  // ══════════════════════════════════════════════════════════

  // ─── Hoàn 5% VISA ───
  { cardKey: 'hoan-5-visa', cardGroup: 'personal', title: 'Hoàn 5% khi thanh toán trên Shopee', badge: 'Nổi bật', discountText: 'Hoàn 5%', description: 'Hoàn tiền tự động cho mọi giao dịch thanh toán online bằng thẻ VISA YN Banking trên Shopee.', terms: 'Tối đa 100.000đ/tháng.', partner: 'Shopee', imgKeyword: 'onlineshopping,parcel' },
  { cardKey: 'hoan-5-visa', cardGroup: 'personal', title: 'Hoàn 5% khi thanh toán trên Tiki', badge: '', discountText: 'Hoàn 5%', description: 'Áp dụng cho mọi đơn hàng thanh toán bằng thẻ VISA YN Banking trên Tiki.', terms: 'Tối đa 80.000đ/tháng.', partner: 'Tiki' },
  { cardKey: 'hoan-5-visa', cardGroup: 'personal', title: 'Hoàn 5% khi thanh toán trên Lazada', badge: 'Mới', discountText: 'Hoàn 5%', description: 'Hoàn tiền cho các đơn hàng mua sắm online qua Lazada.', terms: 'Tối đa 80.000đ/tháng.', partner: 'Lazada' },
  { cardKey: 'hoan-5-visa', cardGroup: 'personal', title: 'Hoàn 5% cước Grab', badge: 'Hot', discountText: 'Hoàn 5%', description: 'Hoàn tiền cho các chuyến đi và đơn hàng thanh toán qua Grab bằng thẻ VISA.', terms: 'Tối đa 50.000đ/tháng.', partner: 'Grab', imgKeyword: 'taxi,rideshare' },
  { cardKey: 'hoan-5-visa', cardGroup: 'personal', title: 'Hoàn 5% tại Circle K', badge: '', discountText: 'Hoàn 5%', description: 'Áp dụng cho mọi hóa đơn thanh toán tại cửa hàng tiện lợi Circle K.', terms: 'Tối đa 30.000đ/giao dịch.', partner: 'Circle K', imgKeyword: 'convenience,store' },
  { cardKey: 'hoan-5-visa', cardGroup: 'personal', title: 'Hoàn 5% tại Thế Giới Di Động', badge: 'Giới hạn', discountText: 'Hoàn 5%', description: 'Hoàn tiền khi mua sắm điện thoại, phụ kiện tại hệ thống Thế Giới Di Động.', terms: 'Tối đa 500.000đ/giao dịch.', partner: 'Thế Giới Di Động', imgKeyword: 'smartphone,electronics' },
  { cardKey: 'hoan-5-visa', cardGroup: 'personal', title: 'Hoàn 5% tại Điện Máy Xanh', badge: 'Hot', discountText: 'Hoàn 5%', description: 'Hoàn tiền cho hóa đơn mua sắm đồ điện gia dụng tại Điện Máy Xanh.', terms: 'Tối đa 700.000đ/giao dịch.', partner: 'Điện Máy Xanh', imgKeyword: 'appliance,electronics' },
  { cardKey: 'hoan-5-visa', cardGroup: 'personal', title: 'Hoàn 5% khi đặt vé xem phim online', badge: '', discountText: 'Hoàn 5%', description: 'Áp dụng cho mọi giao dịch đặt vé xem phim qua các app liên kết.', terms: 'Tối đa 20.000đ/giao dịch.', imgKeyword: 'cinema,tickets' },

  // ─── Lãi suất tiết kiệm ───
  { cardKey: 'lai-suat-8-2', cardGroup: 'personal', title: 'Gửi tiết kiệm 12 tháng lãi suất 8.2%/năm', badge: 'Mới', discountText: '8.2%/năm', description: 'Áp dụng cho khách hàng gửi tiết kiệm kỳ hạn 12 tháng qua ứng dụng.', terms: 'Số tiền gửi tối thiểu 5.000.000đ.' },
  { cardKey: 'lai-suat-8-2', cardGroup: 'personal', title: 'Gửi tiết kiệm 6 tháng lãi suất 7.5%/năm', badge: '', discountText: '7.5%/năm', description: 'Kỳ hạn ngắn phù hợp cho khách hàng muốn linh hoạt dòng tiền.', terms: 'Số tiền gửi tối thiểu 3.000.000đ.' },
  { cardKey: 'lai-suat-8-2', cardGroup: 'personal', title: 'Gửi tiết kiệm 24 tháng lãi suất 8.5%/năm', badge: 'Nổi bật', discountText: '8.5%/năm', description: 'Lãi suất cao nhất dành cho kỳ hạn dài, phù hợp mục tiêu tích lũy dài hạn.', terms: 'Số tiền gửi tối thiểu 10.000.000đ.' },
  { cardKey: 'lai-suat-8-2', cardGroup: 'personal', title: 'Tiết kiệm online cộng thêm 0.3%/năm', badge: 'Hot', discountText: '+0.3%/năm', description: 'Gửi tiết kiệm hoàn toàn online trên app để nhận thêm lãi suất ưu đãi.', terms: 'Áp dụng cho mọi kỳ hạn gửi online.' },
  { cardKey: 'lai-suat-8-2', cardGroup: 'personal', title: 'Tiết kiệm rút gốc linh hoạt', badge: '', discountText: 'Rút gốc từng phần', description: 'Cho phép rút một phần tiền gốc mà vẫn giữ nguyên lãi suất phần còn lại.', terms: 'Áp dụng cho kỳ hạn từ 6 tháng trở lên.' },
  { cardKey: 'lai-suat-8-2', cardGroup: 'personal', title: 'Tiết kiệm ưu đãi cho khách hàng cao tuổi', badge: 'Giới hạn', discountText: '+0.2%/năm', description: 'Cộng thêm lãi suất dành riêng cho khách hàng từ 60 tuổi trở lên.', terms: 'Yêu cầu xác thực thông tin độ tuổi.' },
  { cardKey: 'lai-suat-8-2', cardGroup: 'personal', title: 'Tiết kiệm tích lũy định kỳ hàng tháng', badge: 'Mới', discountText: '7.8%/năm', description: 'Sản phẩm tiết kiệm cho phép nạp thêm tiền định kỳ hàng tháng để tích lũy dần.', terms: 'Số tiền nạp thêm tối thiểu 500.000đ/tháng.' },
  { cardKey: 'lai-suat-8-2', cardGroup: 'personal', title: 'Tiết kiệm mục tiêu (mua nhà, mua xe...)', badge: '', discountText: '8%/năm', description: 'Sản phẩm tiết kiệm gắn với mục tiêu tài chính cụ thể, theo dõi tiến độ ngay trên app.', terms: 'Áp dụng cho kỳ hạn từ 12 tháng.' },

  // ─── Miễn phí ATM ───
  { cardKey: 'mien-phi-atm', cardGroup: 'personal', title: 'Miễn phí rút tiền ATM nội mạng', badge: '', discountText: 'Miễn phí', description: 'Không thu phí rút tiền tại các cây ATM thuộc hệ thống YN Banking.', terms: 'Không giới hạn số lần rút trong tháng.' },
  { cardKey: 'mien-phi-atm', cardGroup: 'personal', title: 'Miễn phí rút tiền ATM ngoại mạng', badge: 'Nổi bật', discountText: 'Miễn phí', description: 'Không thu phí khi rút tiền tại ATM của ngân hàng khác trên toàn quốc.', terms: 'Áp dụng tối đa 5 lần/tháng.' },
  { cardKey: 'mien-phi-atm', cardGroup: 'personal', title: 'Miễn phí chuyển khoản nhanh Napas 24/7', badge: 'Hot', discountText: 'Miễn phí', description: 'Chuyển khoản liên ngân hàng tức thời không mất phí giao dịch.', terms: 'Áp dụng cho mọi hạn mức chuyển khoản.' },
  { cardKey: 'mien-phi-atm', cardGroup: 'personal', title: 'Miễn phí dịch vụ SMS Banking', badge: '', discountText: 'Miễn phí', description: 'Không thu phí duy trì dịch vụ thông báo biến động số dư qua SMS.', terms: 'Áp dụng cho tài khoản đã đăng ký dịch vụ.' },
  { cardKey: 'mien-phi-atm', cardGroup: 'personal', title: 'Miễn phí phát hành thẻ ATM lần đầu', badge: 'Mới', discountText: 'Miễn phí', description: 'Không thu phí phát hành thẻ ATM vật lý cho khách hàng mở tài khoản mới.', terms: 'Áp dụng cho khách hàng mở mới trong tháng.' },
  { cardKey: 'mien-phi-atm', cardGroup: 'personal', title: 'Miễn phí duy trì tài khoản năm đầu', badge: 'Giới hạn', discountText: 'Miễn phí', description: 'Không thu phí quản lý tài khoản trong 12 tháng đầu tiên sử dụng.', terms: 'Áp dụng cho tài khoản mở mới.' },
  { cardKey: 'mien-phi-atm', cardGroup: 'personal', title: 'Miễn phí rút tiền tại quầy giao dịch', badge: '', discountText: 'Miễn phí', description: 'Không thu phí khi thực hiện rút tiền mặt trực tiếp tại quầy giao dịch.', terms: 'Áp dụng cho khách hàng có tài khoản thanh toán.' },
  { cardKey: 'mien-phi-atm', cardGroup: 'personal', title: 'Miễn phí nạp tiền qua ví điện tử liên kết', badge: 'Mới', discountText: 'Miễn phí', description: 'Không thu phí khi nạp tiền từ tài khoản ngân hàng vào các ví điện tử liên kết.', terms: 'Áp dụng cho các ví điện tử đối tác.' },

  // ─── Giảm 20% vé máy bay ───
  { cardKey: 'giam-20-ve-may-bay', cardGroup: 'personal', title: 'Giảm 20% vé máy bay Vietjet qua QR Pay', badge: 'Hot', discountText: '-20%', description: 'Thanh toán vé máy bay bằng tính năng QR Pay để nhận ưu đãi giảm giá trực tiếp.', terms: 'Áp dụng cho các hãng hàng không liên kết.', partner: 'Vietjet Air', imgKeyword: 'airplane,flight' },
  { cardKey: 'giam-20-ve-may-bay', cardGroup: 'personal', title: 'Giảm 15% vé Bamboo Airways', badge: '', discountText: '-15%', description: 'Ưu đãi áp dụng khi đặt vé qua ứng dụng và thanh toán bằng thẻ YN Banking.', terms: 'Áp dụng cho vé hạng phổ thông.', partner: 'Bamboo Airways', imgKeyword: 'airplane,sky' },
  { cardKey: 'giam-20-ve-may-bay', cardGroup: 'personal', title: 'Giảm 10% vé Vietnam Airlines', badge: 'Mới', discountText: '-10%', description: 'Áp dụng cho các chặng bay nội địa khi thanh toán qua thẻ tín dụng.', terms: 'Không áp dụng vé khuyến mãi sẵn.', partner: 'Vietnam Airlines', imgKeyword: 'airplane,airport' },
  { cardKey: 'giam-20-ve-may-bay', cardGroup: 'personal', title: 'Combo vé + khách sạn giảm 25%', badge: 'Giới hạn', discountText: '-25%', description: 'Ưu đãi khi đặt combo vé máy bay và khách sạn cùng lúc qua đối tác liên kết.', terms: 'Áp dụng cho combo từ 2 đêm trở lên.', imgKeyword: 'hotel,vacation' },
  { cardKey: 'giam-20-ve-may-bay', cardGroup: 'personal', title: 'Miễn phí ký gửi hành lý 20kg', badge: 'Hot', discountText: 'Miễn phí', description: 'Tặng suất hành lý ký gửi khi mua vé máy bay qua ứng dụng YN Banking.', terms: 'Áp dụng cho chặng bay nội địa.', imgKeyword: 'luggage,airport' },
  { cardKey: 'giam-20-ve-may-bay', cardGroup: 'personal', title: 'Ưu đãi phòng chờ sân bay', badge: '', discountText: '-30%', description: 'Giảm giá dịch vụ phòng chờ thương gia tại các sân bay lớn.', terms: 'Áp dụng khi thanh toán trước qua app.', imgKeyword: 'airportlounge,travel' },
  { cardKey: 'giam-20-ve-may-bay', cardGroup: 'personal', title: 'Giảm 12% vé Vietravel Airlines', badge: 'Mới', discountText: '-12%', description: 'Ưu đãi cho các chặng bay charter và du lịch trọn gói của Vietravel Airlines.', terms: 'Áp dụng cho vé đặt trước 14 ngày.', partner: 'Vietravel Airlines', imgKeyword: 'airplane,travel' },
  { cardKey: 'giam-20-ve-may-bay', cardGroup: 'personal', title: 'Hoàn 5% khi mua bảo hiểm chuyến bay', badge: '', discountText: 'Hoàn 5%', description: 'Hoàn tiền khi mua kèm bảo hiểm du lịch cho chuyến bay của bạn.', terms: 'Áp dụng khi mua cùng lúc với vé máy bay.', imgKeyword: 'travelinsurance,airplane' },

  // ─── Học phí trả góp 0% ───
  { cardKey: 'hoc-phi-tra-gop-0', cardGroup: 'personal', title: 'Trả góp học phí Đại học FPT', badge: 'Giới hạn', discountText: '0% lãi suất', description: 'Liên kết với Đại học FPT, cho phép trả góp học phí không lãi suất.', terms: 'Kỳ hạn trả góp tối đa 6 tháng.', partner: 'Đại học FPT' },
  { cardKey: 'hoc-phi-tra-gop-0', cardGroup: 'personal', title: 'Trả góp học phí Đại học RMIT', badge: '', discountText: '0% lãi suất', description: 'Hỗ trợ sinh viên RMIT trả góp học phí theo từng học kỳ.', terms: 'Kỳ hạn trả góp tối đa 9 tháng.', partner: 'Đại học RMIT' },
  { cardKey: 'hoc-phi-tra-gop-0', cardGroup: 'personal', title: 'Trả góp học phí Đại học Bách Khoa', badge: 'Mới', discountText: '0% lãi suất', description: 'Chương trình hỗ trợ tài chính cho sinh viên Đại học Bách Khoa.', terms: 'Yêu cầu xác nhận sinh viên từ trường.', partner: 'Đại học Bách Khoa' },
  { cardKey: 'hoc-phi-tra-gop-0', cardGroup: 'personal', title: 'Trả góp học phí Đại học Kinh tế', badge: '', discountText: '0% lãi suất', description: 'Liên kết trả góp học phí cho sinh viên Đại học Kinh tế TP.HCM và Hà Nội.', terms: 'Kỳ hạn trả góp tối đa 6 tháng.', partner: 'Đại học Kinh tế' },
  { cardKey: 'hoc-phi-tra-gop-0', cardGroup: 'personal', title: 'Trả góp học phí Đại học Ngoại thương', badge: 'Hot', discountText: '0% lãi suất', description: 'Chương trình trả góp học phí không lãi suất dành cho sinh viên FTU.', terms: 'Kỳ hạn trả góp tối đa 6 tháng.', partner: 'Đại học Ngoại thương' },
  { cardKey: 'hoc-phi-tra-gop-0', cardGroup: 'personal', title: 'Trả góp 0% khóa học online Coursera', badge: '', discountText: '0% lãi suất', description: 'Hỗ trợ trả góp không lãi suất cho các khóa học chứng chỉ quốc tế trên Coursera.', terms: 'Áp dụng cho khóa học từ 3 tháng trở lên.', partner: 'Coursera', imgKeyword: 'onlinelearning,laptop' },
  { cardKey: 'hoc-phi-tra-gop-0', cardGroup: 'personal', title: 'Trả góp học phí IELTS, TOEIC', badge: 'Mới', discountText: '0% lãi suất', description: 'Hỗ trợ trả góp học phí luyện thi chứng chỉ ngoại ngữ tại các trung tâm liên kết.', terms: 'Áp dụng cho khóa học từ 5.000.000đ.', imgKeyword: 'english,studying' },
  { cardKey: 'hoc-phi-tra-gop-0', cardGroup: 'personal', title: 'Trả góp học phí Đại học Y Dược', badge: 'Giới hạn', discountText: '0% lãi suất', description: 'Hỗ trợ tài chính cho sinh viên ngành Y Dược với kỳ hạn trả góp dài hơn.', terms: 'Kỳ hạn trả góp tối đa 12 tháng.', imgKeyword: 'medicalstudent,university' },

  // ─── Bảo hiểm sức khỏe ───
  { cardKey: 'bao-hiem-suc-khoe', cardGroup: 'personal', title: 'Bảo hiểm sức khỏe cá nhân giảm 30%', badge: 'Giới hạn', discountText: '-30%', description: 'Đăng ký bảo hiểm sức khỏe cá nhân online, giảm ngay 30% phí năm đầu tiên.', terms: 'Áp dụng khi đăng ký mới trong tháng.' },
  { cardKey: 'bao-hiem-suc-khoe', cardGroup: 'personal', title: 'Bảo hiểm sức khỏe gia đình giảm 20%', badge: 'Nổi bật', discountText: '-20%', description: 'Gói bảo hiểm bảo vệ cả gia đình với mức phí ưu đãi khi đăng ký cùng lúc từ 3 thành viên.', terms: 'Áp dụng cho thành viên trong cùng hộ khẩu.', imgKeyword: 'family,healthcare' },
  { cardKey: 'bao-hiem-suc-khoe', cardGroup: 'personal', title: 'Bảo hiểm tai nạn cá nhân chỉ 99.000đ/năm', badge: 'Hot', discountText: '99.000đ/năm', description: 'Gói bảo hiểm tai nạn cơ bản với mức phí tiết kiệm, đăng ký hoàn toàn online.', terms: 'Quyền lợi bồi thường tối đa 100.000.000đ.' },
  { cardKey: 'bao-hiem-suc-khoe', cardGroup: 'personal', title: 'Bảo hiểm du lịch quốc tế giảm 25%', badge: 'Mới', discountText: '-25%', description: 'Ưu đãi cho gói bảo hiểm du lịch khi đặt kèm vé máy bay hoặc tour quốc tế.', terms: 'Áp dụng cho chuyến đi từ 3 ngày trở lên.', imgKeyword: 'travelinsurance,passport' },
  { cardKey: 'bao-hiem-suc-khoe', cardGroup: 'personal', title: 'Bảo hiểm nha khoa ưu đãi 15%', badge: '', discountText: '-15%', description: 'Giảm phí bảo hiểm cho các dịch vụ nha khoa tại phòng khám liên kết.', terms: 'Áp dụng cho hợp đồng từ 1 năm.', imgKeyword: 'dentist,dental' },
  { cardKey: 'bao-hiem-suc-khoe', cardGroup: 'personal', title: 'Bảo hiểm thai sản trọn gói giảm 18%', badge: 'Giới hạn', discountText: '-18%', description: 'Gói bảo hiểm hỗ trợ chi phí sinh nở tại các bệnh viện liên kết.', terms: 'Đăng ký trước 3 tháng dự kiến sinh.', imgKeyword: 'pregnancy,hospital' },
  { cardKey: 'bao-hiem-suc-khoe', cardGroup: 'personal', title: 'Bảo hiểm khám sức khỏe định kỳ miễn phí', badge: 'Mới', discountText: 'Miễn phí 1 lượt/năm', description: 'Tặng 1 lượt khám sức khỏe tổng quát miễn phí mỗi năm cho người tham gia bảo hiểm.', terms: 'Áp dụng tại bệnh viện, phòng khám liên kết.', imgKeyword: 'doctor,checkup' },
  { cardKey: 'bao-hiem-suc-khoe', cardGroup: 'personal', title: 'Bảo hiểm ung thư & bệnh hiểm nghèo', badge: 'Giới hạn', discountText: '-15%', description: 'Bảo vệ tài chính trước các bệnh hiểm nghèo với mức phí ưu đãi năm đầu.', terms: 'Yêu cầu khai báo tình trạng sức khỏe khi đăng ký.', imgKeyword: 'hospital,healthcare' },

  // ══════════════════════════════════════════════════════════
  // SẢN PHẨM & DỊCH VỤ
  // ══════════════════════════════════════════════════════════

  // ─── Thẻ tín dụng ───
  { cardKey: 'the-tin-dung', cardGroup: 'product', title: 'Mở thẻ tín dụng YN Platinum Cashback', badge: 'Nổi bật', discountText: 'Hoàn 8% online', description: 'Hoàn tiền và tích điểm cho mọi giao dịch, miễn phí thường niên năm đầu.', terms: 'Yêu cầu thu nhập tối thiểu theo quy định của ngân hàng.' },
  { cardKey: 'the-tin-dung', cardGroup: 'product', title: 'Mở thẻ tín dụng YN Travel Miles', badge: 'Mới', discountText: 'x3 dặm bay', description: 'Tích lũy gấp 3 lần dặm bay cho mọi giao dịch chi tiêu quốc tế.', terms: 'Áp dụng cho chi tiêu bằng ngoại tệ.', imgKeyword: 'passport,travel' },
  { cardKey: 'the-tin-dung', cardGroup: 'product', title: 'Mở thẻ tín dụng YN Student Free', badge: 'Hot', discountText: 'Miễn phí trọn đời', description: 'Thẻ tín dụng dành riêng cho sinh viên, miễn phí thường niên trọn đời.', terms: 'Yêu cầu xác nhận sinh viên hoặc người bảo lãnh.', imgKeyword: 'student,creditcard' },
  { cardKey: 'the-tin-dung', cardGroup: 'product', title: 'Mở thẻ tín dụng YN Business', badge: '', discountText: 'Hạn mức linh hoạt', description: 'Thẻ tín dụng doanh nghiệp với hạn mức chi tiêu và báo cáo chi tiêu chi tiết.', terms: 'Yêu cầu hồ sơ pháp lý doanh nghiệp.', imgKeyword: 'office,business' },
  { cardKey: 'the-tin-dung', cardGroup: 'product', title: 'Mở thẻ tín dụng YN World Elite', badge: 'Giới hạn', discountText: 'Phòng chờ sân bay miễn phí', description: 'Thẻ cao cấp với đặc quyền phòng chờ thương gia và ưu đãi khách sạn 5 sao.', terms: 'Yêu cầu hạn mức tín dụng cao.', imgKeyword: 'luxury,creditcard' },
  { cardKey: 'the-tin-dung', cardGroup: 'product', title: 'Mở thẻ tín dụng YN Classic', badge: '', discountText: 'Duyệt nhanh trong 24h', description: 'Thẻ tín dụng cơ bản, thủ tục đơn giản, phù hợp người mới sử dụng thẻ.', terms: 'Hồ sơ đơn giản, duyệt nhanh trong ngày.' },
  { cardKey: 'the-tin-dung', cardGroup: 'product', title: 'Mở thẻ tín dụng đồng thương hiệu YN - Grab', badge: 'Mới', discountText: 'Hoàn 6% cước Grab', description: 'Thẻ tín dụng hợp tác cùng Grab, hoàn tiền cao cho các chuyến đi và đơn hàng.', terms: 'Áp dụng riêng cho giao dịch trên nền tảng Grab.', imgKeyword: 'rideshare,city' },
  { cardKey: 'the-tin-dung', cardGroup: 'product', title: 'Nâng hạn mức thẻ tín dụng miễn phí', badge: '', discountText: 'Miễn phí xét duyệt', description: 'Hỗ trợ khách hàng hiện hữu nâng hạn mức thẻ tín dụng mà không mất phí thẩm định.', terms: 'Áp dụng cho khách hàng có lịch sử tín dụng tốt.' },

  // ─── Vay tiêu dùng ───
  { cardKey: 'vay-tieu-dung', cardGroup: 'product', title: 'Vay tín chấp giải ngân nhanh', badge: 'Hot', discountText: 'Trong 24h', description: 'Giải ngân nhanh trong vòng 24 giờ, thủ tục hoàn toàn online, không cần tài sản đảm bảo.', terms: 'Hạn mức và lãi suất tùy theo hồ sơ tín dụng.' },
  { cardKey: 'vay-tieu-dung', cardGroup: 'product', title: 'Vay theo lương (thấu chi)', badge: '', discountText: 'Đến 10 tháng lương', description: 'Hạn mức vay dựa trên thu nhập hàng tháng, phù hợp cho nhu cầu chi tiêu ngắn hạn.', terms: 'Yêu cầu sao kê lương 3 tháng gần nhất.' },
  { cardKey: 'vay-tieu-dung', cardGroup: 'product', title: 'Vay mua sắm trả góp lãi suất 0%', badge: 'Mới', discountText: '0% 3 tháng đầu', description: 'Hỗ trợ trả góp mua sắm tại các đối tác bán lẻ liên kết.', terms: 'Áp dụng cho đơn hàng từ 3.000.000đ.' },
  { cardKey: 'vay-tieu-dung', cardGroup: 'product', title: 'Vay sửa chữa, xây nhà', badge: '', discountText: 'Hạn mức đến 500 triệu', description: 'Hỗ trợ vốn cho nhu cầu sửa chữa, cải tạo nhà ở với lãi suất ưu đãi.', terms: 'Yêu cầu giấy tờ chứng minh mục đích vay.', imgKeyword: 'renovation,construction' },
  { cardKey: 'vay-tieu-dung', cardGroup: 'product', title: 'Vay cưới hỏi trọn gói', badge: 'Giới hạn', discountText: 'Lãi suất ưu đãi', description: 'Gói vay hỗ trợ chi phí tổ chức cưới hỏi, thủ tục nhanh gọn.', terms: 'Áp dụng cho khách hàng dưới 35 tuổi.', imgKeyword: 'wedding,celebration' },
  { cardKey: 'vay-tieu-dung', cardGroup: 'product', title: 'Vay khẩn cấp trong ngày', badge: 'Hot', discountText: 'Duyệt trong 4 giờ', description: 'Giải pháp vay nhanh cho các nhu cầu tài chính khẩn cấp, xét duyệt tự động.', terms: 'Hạn mức tối đa theo quy định từng thời điểm.' },
  { cardKey: 'vay-tieu-dung', cardGroup: 'product', title: 'Vay du lịch trả góp', badge: 'Mới', discountText: 'Trả góp đến 12 tháng', description: 'Hỗ trợ chi phí cho chuyến du lịch mơ ước, trả góp linh hoạt hàng tháng.', terms: 'Áp dụng cho khoản vay từ 5.000.000đ.', imgKeyword: 'vacation,suitcase' },
  { cardKey: 'vay-tieu-dung', cardGroup: 'product', title: 'Vay mua thiết bị điện tử trả góp', badge: '', discountText: '0% lãi suất 6 tháng', description: 'Hỗ trợ trả góp mua laptop, điện thoại tại các cửa hàng liên kết.', terms: 'Áp dụng cho đơn hàng từ 5.000.000đ.', imgKeyword: 'laptop,electronics' },

  // ─── Bảo hiểm số ───
  { cardKey: 'bao-hiem-so', cardGroup: 'product', title: 'Bảo hiểm số bảo vệ gia đình', badge: '', discountText: '', description: 'Gói bảo hiểm số toàn diện, bảo vệ tài chính cho cả gia đình.', terms: 'Đăng ký và quản lý hợp đồng hoàn toàn trên ứng dụng.' },
  { cardKey: 'bao-hiem-so', cardGroup: 'product', title: 'Bảo hiểm ung thư sớm', badge: 'Nổi bật', discountText: 'Bồi thường sớm', description: 'Chi trả sớm ngay khi phát hiện bệnh ở giai đoạn đầu, không cần chờ điều trị.', terms: 'Áp dụng cho người từ 18-60 tuổi.' },
  { cardKey: 'bao-hiem-so', cardGroup: 'product', title: 'Bảo hiểm tai nạn cá nhân số', badge: 'Hot', discountText: 'Từ 99.000đ/năm', description: 'Bảo vệ tài chính trước rủi ro tai nạn với mức phí tiết kiệm.', terms: 'Đăng ký hoàn toàn online, không cần khám sức khỏe.' },
  { cardKey: 'bao-hiem-so', cardGroup: 'product', title: 'Bảo hiểm xe máy bắt buộc + tự nguyện', badge: '', discountText: 'Combo tiết kiệm', description: 'Mua kết hợp bảo hiểm bắt buộc và tự nguyện với mức phí ưu đãi.', terms: 'Áp dụng cho xe máy dưới 175cc.', imgKeyword: 'motorbike,insurance' },
  { cardKey: 'bao-hiem-so', cardGroup: 'product', title: 'Bảo hiểm nhà ở toàn diện', badge: 'Mới', discountText: 'Bảo vệ tài sản', description: 'Bảo vệ trước rủi ro cháy nổ, thiên tai cho căn nhà bạn đang sinh sống.', terms: 'Yêu cầu định giá tài sản trước khi đăng ký.', imgKeyword: 'house,home' },
  { cardKey: 'bao-hiem-so', cardGroup: 'product', title: 'Bảo hiểm thiết bị điện tử', badge: 'Giới hạn', discountText: 'Sửa chữa/thay mới', description: 'Bảo vệ điện thoại, laptop trước rủi ro hư hỏng, rơi vỡ ngoài ý muốn.', terms: 'Áp dụng cho thiết bị mua trong vòng 6 tháng.', imgKeyword: 'smartphone,repair' },
  { cardKey: 'bao-hiem-so', cardGroup: 'product', title: 'Bảo hiểm vật nuôi (thú cưng)', badge: 'Mới', discountText: 'Từ 149.000đ/năm', description: 'Bảo vệ chi phí khám chữa bệnh cho thú cưng của bạn tại các phòng khám thú y liên kết.', terms: 'Áp dụng cho chó, mèo dưới 8 tuổi.', imgKeyword: 'pet,dog' },
  { cardKey: 'bao-hiem-so', cardGroup: 'product', title: 'Bảo hiểm mất việc làm', badge: '', discountText: 'Hỗ trợ thu nhập tạm thời', description: 'Hỗ trợ tài chính trong thời gian tìm việc mới khi không may mất việc.', terms: 'Áp dụng cho người lao động có hợp đồng chính thức.', imgKeyword: 'office,work' },

  // ─── Đầu tư quỹ mở ───
  { cardKey: 'dau-tu-quy-mo', cardGroup: 'product', title: 'Quỹ YNFUND Cân bằng', badge: '', discountText: 'Lợi nhuận kỳ vọng 10-14%/năm', description: 'Đầu tư vào quỹ mở với số vốn nhỏ, rút vốn linh hoạt bất kỳ lúc nào.', terms: 'Lợi nhuận không đảm bảo, phụ thuộc vào hiệu quả quỹ.' },
  { cardKey: 'dau-tu-quy-mo', cardGroup: 'product', title: 'Quỹ trái phiếu ổn định', badge: 'Nổi bật', discountText: 'Rủi ro thấp', description: 'Phù hợp nhà đầu tư ưu tiên an toàn vốn, lợi nhuận ổn định hơn gửi tiết kiệm.', terms: 'Kỳ hạn khuyến nghị từ 1 năm.' },
  { cardKey: 'dau-tu-quy-mo', cardGroup: 'product', title: 'Quỹ cổ phiếu tăng trưởng', badge: 'Hot', discountText: 'Lợi nhuận kỳ vọng cao', description: 'Dành cho nhà đầu tư chấp nhận rủi ro cao hơn để tìm kiếm lợi nhuận dài hạn.', terms: 'Khuyến nghị đầu tư từ 3 năm trở lên.' },
  { cardKey: 'dau-tu-quy-mo', cardGroup: 'product', title: 'Chứng chỉ quỹ ETF VN30', badge: 'Mới', discountText: 'Theo sát chỉ số VN30', description: 'Đầu tư thụ động theo rổ 30 cổ phiếu vốn hóa lớn nhất thị trường.', terms: 'Phí quản lý thấp hơn quỹ chủ động.' },
  { cardKey: 'dau-tu-quy-mo', cardGroup: 'product', title: 'Chứng chỉ vàng SJC tích lũy', badge: '', discountText: 'Tích lũy từ 100.000đ', description: 'Tích lũy vàng định kỳ hàng tháng với số vốn nhỏ, không cần mua vàng vật chất.', terms: 'Có thể quy đổi ra vàng vật chất khi đủ điều kiện.', imgKeyword: 'gold,goldbar' },
  { cardKey: 'dau-tu-quy-mo', cardGroup: 'product', title: 'Quỹ hưu trí tự nguyện', badge: 'Giới hạn', discountText: 'Ưu đãi thuế TNCN', description: 'Tích lũy dài hạn cho hưu trí, được hưởng ưu đãi thuế thu nhập cá nhân theo quy định.', terms: 'Áp dụng theo quy định pháp luật hiện hành.', imgKeyword: 'retirement,elderly' },
  { cardKey: 'dau-tu-quy-mo', cardGroup: 'product', title: 'Quỹ đầu tư bất động sản (REIT)', badge: 'Mới', discountText: 'Cổ tức đều đặn', description: 'Đầu tư gián tiếp vào bất động sản cho thuê với số vốn nhỏ, nhận cổ tức định kỳ.', terms: 'Lợi nhuận phụ thuộc vào thị trường bất động sản.', imgKeyword: 'realestate,building' },
  { cardKey: 'dau-tu-quy-mo', cardGroup: 'product', title: 'Quỹ đầu tư quốc tế đa tài sản', badge: '', discountText: 'Đa dạng hóa danh mục', description: 'Tiếp cận thị trường tài chính quốc tế thông qua quỹ đầu tư đa tài sản.', terms: 'Chịu ảnh hưởng bởi biến động tỷ giá.', imgKeyword: 'globalfinance,stockmarket' },

  // ─── Vay mua xe ───
  { cardKey: 'vay-mua-xe', cardGroup: 'product', title: 'Vay mua ô tô mới lãi suất từ 6.5%', badge: 'Hot', discountText: 'Duyệt trong ngày', description: 'Hỗ trợ vay mua ô tô mới với lãi suất ưu đãi, duyệt hồ sơ nhanh trong ngày.', terms: 'Hỗ trợ tới 85% giá trị xe.' },
  { cardKey: 'vay-mua-xe', cardGroup: 'product', title: 'Vay mua ô tô cũ đã qua sử dụng', badge: '', discountText: 'Hỗ trợ 70% giá trị xe', description: 'Áp dụng cho xe đã qua sử dụng dưới 5 năm, thủ tục thẩm định nhanh gọn.', terms: 'Yêu cầu định giá xe trước khi vay.' },
  { cardKey: 'vay-mua-xe', cardGroup: 'product', title: 'Vay mua xe máy trả góp', badge: 'Mới', discountText: 'Trả trước từ 20%', description: 'Hỗ trợ vay mua xe máy tại các đại lý liên kết trên toàn quốc.', terms: 'Áp dụng cho xe có giá trị từ 20.000.000đ.', imgKeyword: 'motorbike,scooter' },
  { cardKey: 'vay-mua-xe', cardGroup: 'product', title: 'Vay mua xe điện ưu đãi lãi suất', badge: 'Giới hạn', discountText: 'Lãi suất thấp hơn 0.5%', description: 'Khuyến khích chuyển đổi xanh với lãi suất ưu đãi cho xe điện.', terms: 'Áp dụng cho các dòng xe điện được liên kết.', imgKeyword: 'electriccar,ev' },
  { cardKey: 'vay-mua-xe', cardGroup: 'product', title: 'Ưu đãi lãi suất theo hãng VinFast', badge: 'Nổi bật', discountText: 'Từ 6%/năm', description: 'Chương trình vay liên kết đặc biệt dành cho khách hàng mua xe VinFast.', terms: 'Áp dụng theo chương trình của hãng từng thời điểm.', partner: 'VinFast', imgKeyword: 'electriccar,vinfast' },
  { cardKey: 'vay-mua-xe', cardGroup: 'product', title: 'Bảo hiểm vật chất xe kèm gói vay', badge: '', discountText: 'Giảm 10% phí bảo hiểm', description: 'Mua kèm bảo hiểm vật chất xe khi vay mua xe để nhận ưu đãi phí bảo hiểm.', terms: 'Áp dụng năm bảo hiểm đầu tiên.' },
  { cardKey: 'vay-mua-xe', cardGroup: 'product', title: 'Vay mua xe tải, xe kinh doanh vận tải', badge: 'Mới', discountText: 'Hạn mức đến 1 tỷ đồng', description: 'Hỗ trợ vốn cho cá nhân, hộ kinh doanh mua xe tải phục vụ vận tải.', terms: 'Yêu cầu giấy phép kinh doanh vận tải.', imgKeyword: 'truck,transport' },
  { cardKey: 'vay-mua-xe', cardGroup: 'product', title: 'Ưu đãi phí trước bạ khi vay mua xe', badge: 'Giới hạn', discountText: 'Hỗ trợ đến 50%', description: 'Hỗ trợ một phần chi phí lệ phí trước bạ khi đăng ký vay mua xe mới.', terms: 'Áp dụng theo chương trình khuyến mãi từng thời điểm.' },

  // ─── Trả góp học phí ───
  { cardKey: 'tra-gop-hoc-phi', cardGroup: 'product', title: 'Trả góp học phí lãi suất 0% cho sinh viên', badge: 'Giới hạn', discountText: '0%', description: 'Chương trình dành riêng cho sinh viên các trường liên kết.', terms: 'Cần xác nhận sinh viên từ trường liên kết.' },
  { cardKey: 'tra-gop-hoc-phi', cardGroup: 'product', title: 'Trả góp học phí bậc phổ thông (song ngữ, quốc tế)', badge: '', discountText: 'Trả góp đến 12 tháng', description: 'Hỗ trợ phụ huynh trả góp học phí cho các trường phổ thông liên kết.', terms: 'Áp dụng cho các trường trong danh sách liên kết.', imgKeyword: 'school,classroom' },
  { cardKey: 'tra-gop-hoc-phi', cardGroup: 'product', title: 'Trả góp học phí sau đại học (Thạc sĩ, MBA)', badge: 'Mới', discountText: 'Lãi suất ưu đãi', description: 'Hỗ trợ tài chính cho học viên theo học chương trình sau đại học.', terms: 'Yêu cầu xác nhận nhập học từ trường.', imgKeyword: 'graduation,university' },
  { cardKey: 'tra-gop-hoc-phi', cardGroup: 'product', title: 'Trả góp học phí du học', badge: 'Hot', discountText: 'Hạn mức đến 1 tỷ đồng', description: 'Hỗ trợ chi phí du học bao gồm học phí và sinh hoạt phí ban đầu.', terms: 'Yêu cầu thư mời nhập học hợp lệ.', imgKeyword: 'studyabroad,passport' },
  { cardKey: 'tra-gop-hoc-phi', cardGroup: 'product', title: 'Trả góp khóa học kỹ năng, ngoại ngữ', badge: '', discountText: '0% 3 tháng đầu', description: 'Áp dụng cho các trung tâm đào tạo kỹ năng, ngoại ngữ liên kết.', terms: 'Áp dụng cho khóa học từ 5.000.000đ.', imgKeyword: 'languageclass,learning' },
  { cardKey: 'tra-gop-hoc-phi', cardGroup: 'product', title: 'Trả góp học phí mầm non, tiểu học', badge: 'Giới hạn', discountText: 'Trả góp theo năm học', description: 'Chia nhỏ khoản học phí cả năm học thành các kỳ thanh toán hàng tháng.', terms: 'Áp dụng theo thỏa thuận với từng trường.', imgKeyword: 'kindergarten,children' },
  { cardKey: 'tra-gop-hoc-phi', cardGroup: 'product', title: 'Trả góp học phí trường nghề, cao đẳng', badge: 'Mới', discountText: '0% lãi suất', description: 'Hỗ trợ học viên các trường cao đẳng, trung cấp nghề trả góp học phí.', terms: 'Yêu cầu xác nhận nhập học từ trường.', imgKeyword: 'vocational,training' },
  { cardKey: 'tra-gop-hoc-phi', cardGroup: 'product', title: 'Trả góp học phí năng khiếu (nhạc, họa, thể thao)', badge: '', discountText: 'Trả góp linh hoạt', description: 'Hỗ trợ phụ huynh trả góp học phí các lớp năng khiếu ngoại khóa cho con.', terms: 'Áp dụng cho trung tâm năng khiếu liên kết.', imgKeyword: 'kidslearning,art' },

  // ─── Ưu đãi đối tác ───
  { cardKey: 'uu-dai-doi-tac', cardGroup: 'product', title: 'Hoàn tiền tại hệ thống siêu thị đối tác', badge: 'Nổi bật', discountText: 'Hoàn tiền đa dạng', description: 'Mạng lưới đối tác rộng khắp toàn quốc, hoàn tiền khi thanh toán bằng thẻ.', terms: 'Mức hoàn tiền tùy theo từng đối tác.', imgKeyword: 'supermarket,groceries' },
  { cardKey: 'uu-dai-doi-tac', cardGroup: 'product', title: 'Ưu đãi tại chuỗi rạp chiếu phim đối tác', badge: 'Hot', discountText: 'Giảm đến 30%', description: 'Áp dụng tại các rạp chiếu phim liên kết trên toàn quốc.', terms: 'Áp dụng theo lịch khuyến mãi từng rạp.', imgKeyword: 'cinema,movietheater' },
  { cardKey: 'uu-dai-doi-tac', cardGroup: 'product', title: 'Ưu đãi tại chuỗi nhà hàng, quán ăn đối tác', badge: '', discountText: 'Giảm đến 20%', description: 'Áp dụng cho hơn 500 nhà hàng, quán ăn liên kết trên toàn quốc.', terms: 'Áp dụng khi thanh toán trực tiếp bằng thẻ.', imgKeyword: 'restaurant,dining' },
  { cardKey: 'uu-dai-doi-tac', cardGroup: 'product', title: 'Ưu đãi thời trang tại các thương hiệu đối tác', badge: 'Mới', discountText: 'Giảm đến 25%', description: 'Áp dụng cho các thương hiệu thời trang trong nước và quốc tế liên kết.', terms: 'Không áp dụng cùng chương trình giảm giá khác.', imgKeyword: 'fashion,retail' },
  { cardKey: 'uu-dai-doi-tac', cardGroup: 'product', title: 'Ưu đãi du lịch tại các đối tác lữ hành', badge: 'Giới hạn', discountText: 'Giảm đến 15%', description: 'Áp dụng cho các gói tour, dịch vụ lưu trú tại đối tác lữ hành liên kết.', terms: 'Số lượng ưu đãi có hạn theo từng đợt.', imgKeyword: 'travel,tourism' },
  { cardKey: 'uu-dai-doi-tac', cardGroup: 'product', title: 'Ưu đãi giải trí, vui chơi tại đối tác liên kết', badge: 'Hot', discountText: 'Giảm đến 20%', description: 'Áp dụng cho các khu vui chơi, giải trí, rạp chiếu phim trong hệ thống đối tác.', terms: 'Áp dụng cho vé mua qua ứng dụng.', imgKeyword: 'themepark,entertainment' },
  { cardKey: 'uu-dai-doi-tac', cardGroup: 'product', title: 'Ưu đãi xăng dầu tại các cây xăng đối tác', badge: 'Mới', discountText: 'Hoàn 3%', description: 'Hoàn tiền khi đổ xăng thanh toán qua thẻ tại các trạm xăng liên kết.', terms: 'Áp dụng cho hóa đơn từ 50.000đ.', imgKeyword: 'gasstation,fuel' },
  { cardKey: 'uu-dai-doi-tac', cardGroup: 'product', title: 'Ưu đãi hiệu thuốc, chăm sóc sức khỏe đối tác', badge: '', discountText: 'Giảm đến 15%', description: 'Áp dụng tại các chuỗi nhà thuốc, phòng khám liên kết trên toàn quốc.', terms: 'Không áp dụng cho thuốc kê đơn đặc biệt.', imgKeyword: 'pharmacy,medicine' },

  // ─── Giới thiệu bạn bè ───
  { cardKey: 'gioi-thieu-ban-be', cardGroup: 'product', title: 'Giới thiệu 1 bạn bè nhận 100.000đ', badge: 'Mới', discountText: '100.000đ', description: 'Nhận ngay 100.000đ vào tài khoản cho mỗi lượt giới thiệu bạn bè mở tài khoản thành công.', terms: 'Bạn bè phải hoàn tất xác thực tài khoản (KYC) để được tính thưởng.' },
  { cardKey: 'gioi-thieu-ban-be', cardGroup: 'product', title: 'Mời 5 bạn bè nhận thêm 300.000đ', badge: 'Nổi bật', discountText: '+300.000đ', description: 'Thưởng thêm khi đạt mốc giới thiệu thành công 5 người trong tháng.', terms: 'Tính trên số lượt giới thiệu thành công trong cùng tháng.' },
  { cardKey: 'gioi-thieu-ban-be', cardGroup: 'product', title: 'Mời 10 bạn bè nhận thêm 1.000.000đ', badge: 'Hot', discountText: '+1.000.000đ', description: 'Phần thưởng lớn dành cho khách hàng giới thiệu tích cực nhất mỗi tháng.', terms: 'Áp dụng cho 100 người giới thiệu nhiều nhất toàn hệ thống.' },
  { cardKey: 'gioi-thieu-ban-be', cardGroup: 'product', title: 'Ưu đãi giới thiệu dành cho sinh viên', badge: '', discountText: '150.000đ/lượt', description: 'Mức thưởng cao hơn khi giới thiệu bạn bè là sinh viên mở tài khoản mới.', terms: 'Yêu cầu xác nhận thông tin sinh viên.', imgKeyword: 'students,campus' },
  { cardKey: 'gioi-thieu-ban-be', cardGroup: 'product', title: 'Giới thiệu doanh nghiệp mở tài khoản', badge: 'Giới hạn', discountText: '2.000.000đ/lượt', description: 'Phần thưởng đặc biệt khi giới thiệu thành công tài khoản doanh nghiệp mới.', terms: 'Doanh nghiệp phải phát sinh giao dịch trong 30 ngày đầu.', imgKeyword: 'business,office' },
  { cardKey: 'gioi-thieu-ban-be', cardGroup: 'product', title: 'Chương trình giới thiệu mùa lễ hội', badge: 'Mới', discountText: 'x2 phần thưởng', description: 'Nhân đôi phần thưởng giới thiệu bạn bè trong các dịp lễ, Tết.', terms: 'Áp dụng theo thời gian chương trình cụ thể.', imgKeyword: 'celebration,gift' },
  { cardKey: 'gioi-thieu-ban-be', cardGroup: 'product', title: 'Giới thiệu gia đình, người thân', badge: '', discountText: '120.000đ/lượt', description: 'Mức thưởng ưu đãi khi giới thiệu thành công thành viên trong gia đình.', terms: 'Áp dụng cho người thân cùng địa chỉ thường trú.', imgKeyword: 'family,together' },
  { cardKey: 'gioi-thieu-ban-be', cardGroup: 'product', title: 'Bảng xếp hạng giới thiệu hàng tháng', badge: 'Hot', discountText: 'Quà tặng giá trị cao', description: 'Top 10 khách hàng giới thiệu nhiều nhất mỗi tháng nhận quà tặng đặc biệt.', terms: 'Công bố kết quả vào đầu tháng kế tiếp.', imgKeyword: 'trophy,award' },
];

// Chuyển tên thành slug không dấu — dùng cho ảnh fallback nếu cần.
function slugify(str) {
  return String(str)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

// Gán ảnh thật cho từng ưu đãi: lấy mảng 8 ảnh Unsplash của đúng cardKey
// trong CARD_IMAGE_URLS, rồi đi vòng qua từng ảnh theo thứ tự xuất hiện của
// ưu đãi trong card đó (ưu đãi thứ 1 → ảnh thứ 1, ưu đãi thứ 2 → ảnh thứ
// 2...) để 8 ưu đãi trong cùng 1 card luôn ra 8 ảnh khác nhau, đúng chủ đề.
// Nếu ưu đãi đã có sẵn imageUrl (hardcode tay) thì giữ nguyên, không ghi đè.
const cardKeyCounters = {};
const promotionsWithImages = promotions.map((p) => {
  if (p.imageUrl) return { ...p };

  const urls = CARD_IMAGE_URLS[p.cardKey];
  let imageUrl;
  if (urls && urls.length > 0) {
    const idx = cardKeyCounters[p.cardKey] || 0;
    cardKeyCounters[p.cardKey] = idx + 1;
    imageUrl = urls[idx % urls.length];
  } else {
    // Fallback cực hiếm khi gặp (cardKey lạ không có trong danh sách 20 card
    // ở trên) — vẫn dùng ảnh Unsplash chủ đề ngân hàng chung, không quay lại
    // picsum/loremflickr nữa.
    imageUrl = `${'https://images.unsplash.com/photo-1554224155-6726b3ff858f'}?${UNSPLASH_PARAMS}`;
  }

  return { ...p, imageUrl };
});

async function seed() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('✔ Đã kết nối MongoDB:', MONGO_URI);

    await Promotion.deleteMany({});
    console.log('✔ Đã xóa dữ liệu Promotion cũ');

    const inserted = await Promotion.insertMany(promotionsWithImages);
    console.log(`✔ Đã tạo ${inserted.length} ưu đãi mẫu`);

    await mongoose.disconnect();
    console.log('✔ Hoàn tất, đã ngắt kết nối.');
    process.exit(0);
  } catch (err) {
    console.error('✘ Lỗi khi seed dữ liệu:', err);
    process.exit(1);
  }
}

seed();