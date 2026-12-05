# 🏦 YN Banking – Hệ thống Internet Banking & Kiểm thử phần mềm

> **Đồ án tốt nghiệp** – Đề tài: *Xây dựng hệ thống Internet Banking để thực hiện các chức năng kiểm thử phần mềm*

| | |
|---|---|
| **Sinh viên thực hiện** | Nguyễn Thị Yến Nhi |
| **MSSV** | 2251220218 |
| **Lớp** | 22CT5 |
| **Giảng viên hướng dẫn** | TS. Trương Ngọc Châu |
| **Đơn vị** | Khoa Công nghệ Thông tin – Trường Đại học Kiến trúc Đà Nẵng |

---

## 📖 Giới thiệu

**YN Banking** là một hệ thống ngân hàng số (Internet Banking) mô phỏng đầy đủ nghiệp vụ, được xây dựng làm **đối tượng để nghiên cứu và thực hành kiểm thử phần mềm** một cách toàn diện. Hệ thống gồm đầy đủ các chức năng của một ứng dụng ngân hàng trực tuyến (đăng ký, chuyển tiền có xác thực OTP, quản trị…), đồng thời đi kèm bộ tài liệu và kịch bản kiểm thử **chức năng** lẫn **phi chức năng**.

---

## 🛠️ Công nghệ sử dụng

| Nhóm | Công nghệ |
|------|-----------|
| **Frontend** | React 19 (SPA), React Router, Axios, Tailwind CSS |
| **Backend** | Node.js, Express 5, REST API, Socket.IO (thời gian thực) |
| **Cơ sở dữ liệu** | MongoDB + Mongoose (8 collection) |
| **Bảo mật** | JWT, bcrypt, mã hóa AES-256 (số tài khoản), rate limiting, OTP qua email |
| **Dịch vụ tích hợp** | Google Gemini (trợ lý AI), Nodemailer/SMTP (gửi OTP) |
| **Kiểm thử** | Postman, Selenium WebDriver, node:test, k6 |

---

## ✨ Tính năng chính

### 👤 Khách hàng
- Đăng ký, đăng nhập, quên/đặt lại mật khẩu
- Chuyển tiền (xác thực **OTP** khi giao dịch ≥ 20 triệu)
- Xem lịch sử giao dịch, thống kê chi tiêu, thanh toán QR
- Thông báo biến động số dư thời gian thực
- Trợ lý AI hỗ trợ trực tuyến (Google Gemini)

### 🛡️ Quản trị viên
- Quản lý người dùng (khóa/mở tài khoản)
- Quản lý & tra cứu giao dịch
- Nạp / trừ tiền tài khoản người dùng
- Quản lý hội thoại hỗ trợ
- Nhật ký hoạt động (Audit Log)

---

## 🧪 Kiểm thử phần mềm (trọng tâm đề tài)

| Loại kiểm thử | Công cụ | Kết quả |
|---|---|---|
| **Chức năng – Thủ công** | Postman + trình duyệt | 130 test case, **129 đạt (99,2%)** |
| **Chức năng – Tự động** | Selenium + node:test | 30 kịch bản – 100% đạt |
| **Phi chức năng – Bảo mật** | JWT, bcrypt, AES-256, rate limit | 10/10 kịch bản đạt |
| **Phi chức năng – Hiệu năng** | k6 (20 người dùng ảo) | 2073 request, **lỗi 0%** |

📂 Toàn bộ tài liệu kiểm thử (RTM, kế hoạch, test case, báo cáo, bug list, tổng kết) nằm trong thư mục [`testing/`](./testing).

---

## 📁 Cấu trúc dự án

```
DATN_InternetBanking_YenNhi/
├── frontend/              # Giao diện người dùng & quản trị (React)
├── internet-banking/
│   └── backend/           # Máy chủ API (Node.js + Express + MongoDB)
└── testing/               # Tài liệu & kịch bản kiểm thử
```

---

## 🚀 Hướng dẫn cài đặt & chạy

> Yêu cầu: **Node.js 18+**, **MongoDB**, trình quản lý gói **npm**.

### 1. Clone dự án
```bash
git clone https://github.com/nhi2251220218-alt/DATN_InternetBanking_YenNhi.git
cd DATN_InternetBanking_YenNhi
```

### 2. Cấu hình biến môi trường
Vì lý do bảo mật, file `.env` **không** được đưa lên GitHub. Hãy tạo file `.env` trong thư mục `internet-banking/backend/` với nội dung mẫu:
```env
PORT=5000
MONGO_URI=<đường_dẫn_kết_nối_MongoDB>
JWT_SECRET=<chuỗi_bí_mật_jwt>
GEMINI_API_KEY=<khóa_api_google_gemini>
EMAIL_USER=<email_gửi_OTP>
EMAIL_PASS=<mật_khẩu_ứng_dụng_email>
```

### 3. Chạy Backend
```bash
cd internet-banking/backend
npm install
npm start          # chạy ở http://localhost:5000
```

### 4. Chạy Frontend (mở terminal khác)
```bash
cd frontend
npm install
npm start          # chạy ở http://localhost:3000
```

### 5. (Tùy chọn) Tạo dữ liệu mẫu & tài khoản admin
```bash
cd internet-banking/backend
node seed.js          # tạo dữ liệu mẫu
node createAdmin.js   # tạo tài khoản quản trị
```

---

## 🔒 Lưu ý bảo mật
- File `.env` chứa khóa bí mật (API key, JWT, kết nối DB) đã được loại khỏi mã nguồn công khai.
- Khi triển khai thực tế, cần sử dụng khóa riêng và không chia sẻ công khai.

---

## 📬 Liên hệ
**Nguyễn Thị Yến Nhi** – Lớp 22CT5 – Khoa CNTT, Trường Đại học Kiến trúc Đà Nẵng.

---

*Đồ án tốt nghiệp – Đà Nẵng, 2026.*