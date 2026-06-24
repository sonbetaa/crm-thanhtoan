# 💳 Thu Phí Pro — Phần mềm nhắc lịch thanh toán & VietQR

Phần mềm quản lý hoá đơn định kỳ và nhắc lịch thanh toán cho khách hàng dùng dịch vụ theo tháng. Tự động tạo mã **VietQR** để khách quét chuyển khoản đúng số tiền & nội dung.

## Tính năng (phân hệ ở cột trái)

- 📊 **Tổng quan** — công nợ chưa thu, số khoản sắp đến hạn / quá hạn.
- 👥 **Khách hàng** — quản lý danh sách khách dùng dịch vụ.
- 🧾 **Hoá đơn** — khoản phí định kỳ (tháng / quý / 6 tháng / năm). Đánh dấu "Đã thu" sẽ **tự sinh kỳ kế tiếp**.
- 🔔 **Nhắc lịch thanh toán** — nhóm theo Quá hạn / Sắp đến hạn / Sắp tới; copy sẵn lời nhắc gửi Zalo/SMS/Email.
- 🏦 **Tài khoản & VietQR** — khai báo số tài khoản ngân hàng, **tự tạo mã QR** theo chuẩn NAPAS 247.
- ⚙️ **Cài đặt** — thông tin doanh nghiệp, tài khoản nhận tiền mặc định, dữ liệu mẫu.

## Công nghệ

- React + Vite (không cần backend).
- Dữ liệu lưu cục bộ trên trình duyệt (localStorage).
- Mã QR VietQR/EMVCo tạo trực tiếp client-side (CRC16-CCITT), **chạy offline**, không gọi API bên ngoài.

## Chạy thử

```bash
npm install
npm run dev      # mở http://localhost:5173
```

Build production:

```bash
npm run build
npm run preview
```

> Lần đầu mở, bấm **"Nạp dữ liệu mẫu"** ở Tổng quan để xem demo.

## Lưu ý về VietQR

Mã QR theo chuẩn VietQR (NAPAS 247) tương thích app ngân hàng & ví điện tử tại Việt Nam. Vui lòng kiểm tra lại số tài khoản trước khi gửi cho khách. Danh sách BIN ngân hàng nằm trong `src/lib/vietqr.js`.
