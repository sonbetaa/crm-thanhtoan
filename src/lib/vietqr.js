// ===========================================================================
//  VietQR / NAPAS 247 — Trình tạo chuỗi QR chuyển khoản theo chuẩn EMVCo
//  Tạo trực tiếp trên trình duyệt, không cần gọi API bên ngoài.
// ===========================================================================

// Danh sách ngân hàng phổ biến tại VN kèm mã BIN (Acquirer ID) dùng cho VietQR.
export const BANKS = [
  { bin: '970415', shortName: 'VietinBank', name: 'Ngân hàng TMCP Công Thương Việt Nam' },
  { bin: '970436', shortName: 'Vietcombank', name: 'Ngân hàng TMCP Ngoại Thương Việt Nam' },
  { bin: '970418', shortName: 'BIDV', name: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam' },
  { bin: '970405', shortName: 'Agribank', name: 'Ngân hàng NN&PTNT Việt Nam' },
  { bin: '970407', shortName: 'Techcombank', name: 'Ngân hàng TMCP Kỹ Thương Việt Nam' },
  { bin: '970422', shortName: 'MB Bank', name: 'Ngân hàng TMCP Quân Đội' },
  { bin: '970432', shortName: 'VPBank', name: 'Ngân hàng TMCP Việt Nam Thịnh Vượng' },
  { bin: '970416', shortName: 'ACB', name: 'Ngân hàng TMCP Á Châu' },
  { bin: '970423', shortName: 'TPBank', name: 'Ngân hàng TMCP Tiên Phong' },
  { bin: '970403', shortName: 'Sacombank', name: 'Ngân hàng TMCP Sài Gòn Thương Tín' },
  { bin: '970437', shortName: 'HDBank', name: 'Ngân hàng TMCP Phát triển TP.HCM' },
  { bin: '970441', shortName: 'VIB', name: 'Ngân hàng TMCP Quốc tế Việt Nam' },
  { bin: '970443', shortName: 'SHB', name: 'Ngân hàng TMCP Sài Gòn - Hà Nội' },
  { bin: '970448', shortName: 'OCB', name: 'Ngân hàng TMCP Phương Đông' },
  { bin: '970426', shortName: 'MSB', name: 'Ngân hàng TMCP Hàng Hải' },
  { bin: '970454', shortName: 'VietCapitalBank', name: 'Ngân hàng TMCP Bản Việt' },
  { bin: '970429', shortName: 'SCB', name: 'Ngân hàng TMCP Sài Gòn' },
  { bin: '970409', shortName: 'BacABank', name: 'Ngân hàng TMCP Bắc Á' },
  { bin: '970412', shortName: 'PVcomBank', name: 'Ngân hàng TMCP Đại Chúng Việt Nam' },
  { bin: '970414', shortName: 'Oceanbank', name: 'Ngân hàng TM TNHH MTV Đại Dương' },
  { bin: '970419', shortName: 'NCB', name: 'Ngân hàng TMCP Quốc Dân' },
  { bin: '970424', shortName: 'ShinhanBank', name: 'Ngân hàng TNHH MTV Shinhan Việt Nam' },
  { bin: '970425', shortName: 'ABBANK', name: 'Ngân hàng TMCP An Bình' },
  { bin: '970427', shortName: 'VietABank', name: 'Ngân hàng TMCP Việt Á' },
  { bin: '970428', shortName: 'NamABank', name: 'Ngân hàng TMCP Nam Á' },
  { bin: '970430', shortName: 'PGBank', name: 'Ngân hàng TMCP Xăng dầu Petrolimex' },
  { bin: '970431', shortName: 'Eximbank', name: 'Ngân hàng TMCP Xuất Nhập Khẩu Việt Nam' },
  { bin: '970433', shortName: 'VietBank', name: 'Ngân hàng TMCP Việt Nam Thương Tín' },
  { bin: '970438', shortName: 'BaoVietBank', name: 'Ngân hàng TMCP Bảo Việt' },
  { bin: '970440', shortName: 'SeABank', name: 'Ngân hàng TMCP Đông Nam Á' },
  { bin: '970442', shortName: 'HongLeong', name: 'Ngân hàng TNHH MTV Hong Leong VN' },
  { bin: '970446', shortName: 'COOPBANK', name: 'Ngân hàng Hợp tác xã Việt Nam' },
  { bin: '970449', shortName: 'LienVietPostBank', name: 'Ngân hàng TMCP Bưu điện Liên Việt' },
  { bin: '970452', shortName: 'KienLongBank', name: 'Ngân hàng TMCP Kiên Long' },
  { bin: '546034', shortName: 'CAKE', name: 'CAKE by VPBank' },
  { bin: '546035', shortName: 'Ubank', name: 'Ubank by VPBank' },
  { bin: '963388', shortName: 'Timo', name: 'Timo by Ban Viet Bank' },
]

export function findBank(bin) {
  return BANKS.find((b) => b.bin === bin)
}

// --- EMVCo TLV helpers -----------------------------------------------------
// Mỗi trường có dạng: ID (2 ký tự) + LENGTH (2 ký tự) + VALUE
function tlv(id, value) {
  const len = String(value.length).padStart(2, '0')
  return `${id}${len}${value}`
}

// CRC16-CCITT (XModem) — chuẩn dùng cho trường 63 của VietQR
function crc16(str) {
  let crc = 0xffff
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1
      crc &= 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0')
}

/**
 * Tạo chuỗi payload VietQR theo chuẩn EMVCo.
 * @param {Object} p
 * @param {string} p.bankBin   - Mã BIN ngân hàng (vd: 970436)
 * @param {string} p.accountNo - Số tài khoản thụ hưởng
 * @param {number} [p.amount]  - Số tiền (VND). Bỏ trống = QR động/không số tiền.
 * @param {string} [p.message] - Nội dung chuyển khoản.
 * @returns {string} chuỗi để encode thành QR ảnh.
 */
export function buildVietQRPayload({ bankBin, accountNo, amount, message }) {
  if (!bankBin || !accountNo) return ''

  // Trường 38: Thông tin tài khoản thụ hưởng (GUID A000000727)
  const beneficiary =
    tlv('00', bankBin) + // Acquirer / BIN ngân hàng
    tlv('01', accountNo) // Số tài khoản
  const merchantAccountInfo =
    tlv('00', 'A000000727') +
    tlv('01', beneficiary) +
    tlv('02', 'QRIBFTTA') // Chuyển nhanh tới tài khoản

  const hasAmount = amount != null && Number(amount) > 0

  let payload =
    tlv('00', '01') + // Payload Format Indicator
    tlv('01', hasAmount ? '12' : '11') + // 12 = QR động (1 lần), 11 = QR tĩnh
    tlv('38', merchantAccountInfo) +
    tlv('53', '704') + // Mã tiền tệ VND
    (hasAmount ? tlv('54', String(Math.round(Number(amount)))) : '') +
    tlv('58', 'VN') // Mã quốc gia

  if (message && message.trim()) {
    // Trường 62: dữ liệu bổ sung — 08 = nội dung chuyển khoản
    const cleaned = removeVietnameseTones(message.trim()).slice(0, 25)
    payload += tlv('62', tlv('08', cleaned))
  }

  // Trường 63: CRC — tính trên toàn bộ chuỗi (gồm "6304")
  payload += '6304'
  payload += crc16(payload)
  return payload
}

// Nội dung CK nên không dấu để tránh lỗi ở một số app ngân hàng.
export function removeVietnameseTones(str) {
  return str
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
}
