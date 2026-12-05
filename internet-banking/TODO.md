# TODO - Transfer password riêng

- [x] Update `backend/models/User.js` thêm trường `transferPassword` (hashed).
- [x] Update `backend/routes/authRoutes.js` (register) nhận thêm `transferPassword` và hash lưu vào `transferPassword`.
- [x] Update `backend/routes/userRoutes.js` profile loại bỏ `-password -transferPassword`.
- [x] Update `backend/routes/transactionRoutes.js` yêu cầu `transferPassword` trong body và verify trước khi trừ/cộng số dư + tạo Transaction.

- [ ] Chạy server và test 3 case: register, transfer sai mật khẩu chuyển tiền, transfer đúng mật khẩu chuyển tiền.


