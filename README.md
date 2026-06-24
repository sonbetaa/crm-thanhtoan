# 💳 Thu Phí Pro — Phần mềm nhắc lịch thanh toán & VietQR

Phần mềm quản lý hoá đơn định kỳ và nhắc lịch thanh toán cho khách hàng dùng dịch vụ theo tháng. Tự động tạo mã **VietQR** để khách quét chuyển khoản đúng số tiền & nội dung.

## Tính năng (phân hệ ở cột trái)

- 📊 **Tổng quan** — công nợ chưa thu, số khoản sắp đến hạn / quá hạn.
- 👥 **Khách hàng** — quản lý danh sách khách dùng dịch vụ.
- 🧾 **Hoá đơn** — khoản phí định kỳ (tháng / quý / 6 tháng / năm). Đánh dấu "Đã thu" sẽ **tự sinh kỳ kế tiếp**.
- 🔔 **Nhắc lịch thanh toán** — nhóm theo Quá hạn / Sắp đến hạn / Sắp tới; copy sẵn lời nhắc gửi Zalo/SMS/Email; **tự đẩy webhook về Lark** hằng ngày (xem bên dưới).
- 🏦 **Tài khoản & VietQR** — khai báo số tài khoản ngân hàng, **tự tạo mã QR** theo chuẩn NAPAS 247.
- ⚙️ **Cài đặt** — thông tin doanh nghiệp, tài khoản nhận tiền mặc định, dữ liệu mẫu.

## Công nghệ

- React + Vite (không cần backend).
- Dữ liệu lưu cục bộ trên trình duyệt (localStorage).
- Mã QR VietQR/EMVCo tạo trực tiếp client-side (CRC16-CCITT), **chạy offline**, không gọi API bên ngoài.

## Chạy thử

```bash
npm install      # cài cả frontend lẫn server (tự động)
npm run dev      # chạy CẢ app + backend, mở http://localhost:5173
```

`npm run dev` chạy đồng thời frontend (cổng 5173) và backend (cổng 8787); Vite tự proxy `/api` sang backend nên **không cần nhập địa chỉ server** trong phần Cài đặt.

Chạy thật (1 tiến trình duy nhất phục vụ cả giao diện lẫn API + cron):

```bash
npm start        # build rồi chạy tại http://localhost:8787
```

> Lần đầu mở, bấm **"Nạp dữ liệu mẫu"** ở Tổng quan để xem demo.

## Nhắc tự động qua Lark (webhook)

Backend (thư mục `server/`) tự kiểm tra hằng ngày và đẩy webhook về Lark — đã được `npm run dev` / `npm start` chạy kèm, không cần khởi động riêng. Backend làm gì:

- Nhận dữ liệu + cấu hình từ app (frontend tự đồng bộ mỗi khi thay đổi).
- **Cron chạy hằng ngày** vào giờ đã đặt (mặc định 08:00, múi giờ `Asia/Ho_Chi_Minh`), gom các khoản đến hạn/quá hạn và **gửi 1 thẻ thông báo (interactive card) về nhóm Lark**.
- Gửi từ phía server nên **không vướng CORS**; hỗ trợ ký chữ ký nếu bot Lark bật bảo mật bằng *secret*.
- Chống gửi trùng: mỗi khoản chỉ nhắc 1 lần/ngày.

Cấu hình trong app tại **Cài đặt → Nhắc tự động qua Lark**:

1. Tạo **Custom Bot** trong nhóm Lark: nhóm chat → *Settings → Bots → Add Bot → Custom Bot* rồi copy **Webhook URL**.
2. Dán Webhook URL vào app, bật công tắc, chọn giờ gửi (và *Secret* nếu bot bật ký chữ ký).
3. Bấm **Gửi tin nhắn thử** để kiểm tra, hoặc **Gửi nhắc ngay** để chạy thủ công.

| Biến môi trường | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `8787` | Cổng server |
| `TZ` | `Asia/Ho_Chi_Minh` | Múi giờ tính giờ gửi |

API chính: `POST /api/sync`, `POST /api/lark/test`, `POST /api/reminders/run`, `GET /api/health`.

## Deploy lên Vercel (serverless + Cron + KV)

Trên Vercel không có tiến trình chạy nền, nên phần nhắc tự động dùng:
- **Serverless functions** trong thư mục `api/` (cùng logic với server local, ở `api/_lib/`).
- **Vercel Cron** (`vercel.json`) gọi `GET /api/cron` mỗi ngày để gửi nhắc.
- **Vercel KV (Redis)** để lưu dữ liệu đã đồng bộ + cấu hình (vì filesystem serverless chỉ đọc).

Các bước:

1. Trên Vercel: **Storage → Create → KV / Upstash for Redis**, rồi **Connect** vào project.
   Vercel sẽ tự thêm biến môi trường `KV_REST_API_URL`, `KV_REST_API_TOKEN`
   (hoặc `UPSTASH_REDIS_REST_URL/TOKEN` — code nhận cả hai).
2. (Tùy chọn) Thêm env `TZ = Asia/Ho_Chi_Minh` và `CRON_SECRET` (chuỗi bất kỳ) để bảo vệ endpoint cron.
3. **Redeploy**. Xong: app gọi `/api/...` cùng tên miền (không cần điền địa chỉ server trong Cài đặt).

> **Giờ gửi trên Vercel** do `vercel.json` quyết định, không phải ô "Giờ gửi" trong app.
> Mặc định `0 1 * * *` (UTC) = **08:00 giờ VN**. Muốn đổi giờ, sửa `schedule` trong `vercel.json`.
> Gói **Hobby (miễn phí)** chỉ cho cron chạy **1 lần/ngày**.

Vẫn có thể chạy local song song bằng `npm run dev` (express + node-cron, lưu file).

## Đăng nhập & bảo mật

- Lần đầu mở app sẽ hiện màn hình **tạo tài khoản quản trị** (lưu trong KV, mật khẩu băm scrypt).
- Phiên đăng nhập dùng token JWT (HS256), hết hạn sau 7 ngày.
- Các API ghi dữ liệu / gửi Lark (`/api/sync`, `/api/reminders/run`, `/api/lark/test`) yêu cầu token.
  `/api/qr` (ảnh QR) và `/api/cron` (bảo vệ bằng `CRON_SECRET`) thì không.
- Đổi mật khẩu trong **Cài đặt → Tài khoản đăng nhập**.

Env nên đặt trên Vercel:

| Biến | Ý nghĩa |
|---|---|
| `AUTH_SECRET` | Khoá ký token phiên (**bắt buộc đổi** ở production; đổi sẽ đăng xuất mọi phiên) |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | (Tùy chọn) tài khoản khôi phục — luôn đăng nhập được, tránh khoá cứng nếu quên mật khẩu |

## Lưu ý về VietQR

Mã QR theo chuẩn VietQR (NAPAS 247) tương thích app ngân hàng & ví điện tử tại Việt Nam. Vui lòng kiểm tra lại số tài khoản trước khi gửi cho khách. Danh sách BIN ngân hàng nằm trong `src/lib/vietqr.js`.
