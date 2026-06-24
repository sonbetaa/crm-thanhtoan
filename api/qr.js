// Trả ảnh PNG mã VietQR theo tham số. Dùng cho link "Mã QR thu tiền" trong tin Lark.
// Ví dụ: /api/qr?bin=970436&acc=0123456789&amount=2500000&msg=ND
import QRCode from 'qrcode'
import { buildVietQRPayload } from './_lib/vietqr.js'

export default async function handler(req, res) {
  const { bin, acc, amount, msg } = req.query || {}
  if (!bin || !acc) return res.status(400).send('Thiếu tham số bin/acc')
  const payload = buildVietQRPayload({
    bankBin: String(bin),
    accountNo: String(acc),
    amount: amount ? Number(amount) : undefined,
    message: msg ? String(msg) : '',
  })
  try {
    const png = await QRCode.toBuffer(payload, { width: 420, margin: 2, errorCorrectionLevel: 'M' })
    res.setHeader('Content-Type', 'image/png')
    res.setHeader('Cache-Control', 'public, max-age=86400')
    return res.status(200).send(png)
  } catch (e) {
    return res.status(500).send('Lỗi tạo QR: ' + e.message)
  }
}
