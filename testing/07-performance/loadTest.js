// Kiểm thử hiệu năng bằng k6 — giả lập nhiều người dùng đăng nhập rồi xem lịch sử & thống kê.
// Cách chạy:  k6 run loadtest.js
//
// LƯU Ý: trước khi chạy, tạm NÂNG giới hạn rate limit trong backend/server.js
// (limit -> 1000000) nếu không mọi request sẽ bị chặn 429. Nhớ trả lại sau khi test.

import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = 'http://localhost:5000/api';

// ⬇️ SỬA 2 DÒNG NÀY cho khớp một tài khoản thật trên máy bạn
const EMAIL = 'Yennhine@gmail.com';
const PASSWORD = '111111';

export const options = {
  stages: [
    { duration: '30s', target: 20 },  // tăng dần lên 20 người dùng ảo
    { duration: '1m',  target: 20 },  // giữ 20 người trong 1 phút
    { duration: '20s', target: 0 },   // giảm về 0
  ],
  thresholds: {
    http_req_duration: ['p(95)<800'], // 95% request phải phản hồi dưới 800ms
    http_req_failed: ['rate<0.01'],   // tỉ lệ lỗi dưới 1%
  },
};

export default function () {
  // 1) Đăng nhập lấy token
  const loginRes = http.post(`${BASE}/auth/login`, JSON.stringify({
    email: EMAIL, password: PASSWORD,
  }), { headers: { 'Content-Type': 'application/json' } });

  check(loginRes, { 'đăng nhập 200': (r) => r.status === 200 });

  const token = loginRes.json('token');
  if (!token) { sleep(1); return; }

  const authHeaders = { headers: { Authorization: `Bearer ${token}` } };

  // 2) Xem lịch sử giao dịch
  const historyRes = http.get(`${BASE}/transaction/history`, authHeaders);
  check(historyRes, { 'lịch sử 200': (r) => r.status === 200 });

  // 3) Xem thống kê
  const statsRes = http.get(`${BASE}/transaction/stats`, authHeaders);
  check(statsRes, { 'thống kê 200': (r) => r.status === 200 });

  sleep(1); // mỗi người dùng nghỉ 1 giây giữa các vòng
}