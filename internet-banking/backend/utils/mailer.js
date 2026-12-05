const nodemailer = require('nodemailer');

// ⚠️ npm install nodemailer (backend) nếu chưa có.
//
// Dự án là đồ án/thử nghiệm nên không dùng SMTP thật (Gmail, SendGrid...).
// Ethereal Email (https://ethereal.email) tự tạo ra 1 hộp thư giả lập
// MIỄN PHÍ, KHÔNG cần đăng ký, KHÔNG cần cấu hình .env gì cả — mỗi khi
// server khởi động sẽ tự tạo 1 tài khoản test mới. Email "gửi đi" không
// đến hộp thư thật nào, nhưng nodemailer sẽ trả về 1 link xem trước
// (preview URL) ngay trên Ethereal — bạn mở link đó trên trình duyệt là
// xem được y hệt một email thật, kể cả khi email người nhận là email tự
// tạo/giả lập không tồn tại.
//
// => Đây chính là cách để "lấy mã OTP" trong môi trường test: mỗi lần
//    gọi sendOTPEmail()/sendTransferOTPEmail(), console sẽ in ra 1 dòng
//    "Xem email tại: ...", mở link đó ra là thấy được mã OTP.

let transporterPromise = null;

// Tạo transporter 1 lần duy nhất (singleton) và tái sử dụng cho các lần gửi
// sau — tránh phải tạo tài khoản Ethereal mới mỗi lần gửi email.
function getTransporter() {
  if (!transporterPromise) {
    transporterPromise = nodemailer.createTestAccount().then((testAccount) => {
      console.log('📧 Đã tạo hộp thư thử nghiệm Ethereal:', testAccount.user);
      return nodemailer.createTransport({
        host: testAccount.smtp.host,
        port: testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass,
        },
      });
    });
  }
  return transporterPromise;
}

// Gửi email chứa mã OTP đặt lại mật khẩu.
// toEmail: email người dùng đã đăng ký (có thể là email tự tạo/giả lập).
// otp: mã 6 số dạng thô (chưa hash) — CHỈ dùng để đưa vào nội dung email,
//      không được lưu dạng thô vào DB (xem models/User.js: resetOTP đã hash).
async function sendOTPEmail(toEmail, otp, fullName) {
  const transporter = await getTransporter();

  const info = await transporter.sendMail({
    from: '"YN Banking" <no-reply@ynbanking.test>',
    to: toEmail,
    subject: 'Mã xác thực đặt lại mật khẩu - YN Banking',
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #E2E6EC;border-radius:12px;">
        <h2 style="color:#16233D;margin:0 0 12px;">Đặt lại mật khẩu</h2>
        <p style="color:#5B6678;font-size:14px;line-height:1.6;">
          Xin chào ${fullName || 'bạn'},<br/>
          Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản YN Banking của bạn.
          Vui lòng sử dụng mã xác thực (OTP) bên dưới để tiếp tục:
        </p>
        <div style="text-align:center;margin:24px 0;">
          <span style="display:inline-block;padding:14px 28px;background:#F6F7FA;border:1px dashed #95753C;border-radius:10px;font-size:28px;font-weight:700;letter-spacing:8px;color:#16233D;">
            ${otp}
          </span>
        </div>
        <p style="color:#8A93A3;font-size:12.5px;line-height:1.6;">
          Mã có hiệu lực trong 10 phút. Không chia sẻ mã này với bất kỳ ai,
          kể cả nhân viên ngân hàng. Nếu bạn không yêu cầu đặt lại mật khẩu,
          vui lòng bỏ qua email này.
        </p>
      </div>
    `,
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  console.log('✅ Đã "gửi" email OTP (quên mật khẩu) tới', toEmail);
  console.log('👉 Xem email (và mã OTP) tại:', previewUrl);

  return { previewUrl };
}

// Gửi email chứa mã OTP xác thực GIAO DỊCH CHUYỂN TIỀN lớn.
// toEmail: email của người GỬI tiền (chủ tài khoản đang thực hiện giao dịch).
// otp: mã 6 số dạng thô — cũng được hash trước khi lưu (xem models/PendingTransfer.js).
async function sendTransferOTPEmail(toEmail, otp, fullName, { amount, toAccountMasked }) {
  const transporter = await getTransporter();

  const formattedAmount = Math.round(amount || 0).toLocaleString('vi-VN');

  const info = await transporter.sendMail({
    from: '"YN Banking" <no-reply@ynbanking.test>',
    to: toEmail,
    subject: 'Mã xác thực giao dịch chuyển khoản - YN Banking',
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #E2E6EC;border-radius:12px;">
        <h2 style="color:#16233D;margin:0 0 12px;">Xác thực giao dịch chuyển khoản</h2>
        <p style="color:#5B6678;font-size:14px;line-height:1.6;">
          Xin chào ${fullName || 'bạn'},<br/>
          Bạn vừa yêu cầu chuyển <b>${formattedAmount} ₫</b> đến tài khoản
          <b>${toAccountMasked || '••••'}</b>. Vì đây là giao dịch có giá trị lớn,
          vui lòng nhập mã xác thực (OTP) bên dưới để hoàn tất:
        </p>
        <div style="text-align:center;margin:24px 0;">
          <span style="display:inline-block;padding:14px 28px;background:#F6F7FA;border:1px dashed #95753C;border-radius:10px;font-size:28px;font-weight:700;letter-spacing:8px;color:#16233D;">
            ${otp}
          </span>
        </div>
        <p style="color:#8A93A3;font-size:12.5px;line-height:1.6;">
          Mã có hiệu lực trong 10 phút. Nếu bạn không thực hiện giao dịch này,
          vui lòng đổi mật khẩu chuyển tiền ngay lập tức và liên hệ hỗ trợ.
        </p>
      </div>
    `,
  });

  const previewUrl = nodemailer.getTestMessageUrl(info);
  console.log('✅ Đã "gửi" email OTP (xác thực chuyển khoản) tới', toEmail);
  console.log('👉 Xem email (và mã OTP) tại:', previewUrl);

  return { previewUrl };
}

module.exports = { sendOTPEmail, sendTransferOTPEmail };