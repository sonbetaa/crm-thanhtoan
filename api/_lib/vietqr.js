// VietQR / NAPAS 247 — tạo chuỗi payload phía server (dùng cho endpoint /api/qr).
// Bản rút gọn của src/lib/vietqr.js, không phụ thuộc React.

function tlv(id, value) {
  const len = String(value.length).padStart(2, '0')
  return `${id}${len}${value}`
}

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

export function removeVietnameseTones(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
}

export function buildVietQRPayload({ bankBin, accountNo, amount, message }) {
  if (!bankBin || !accountNo) return ''
  const beneficiary = tlv('00', bankBin) + tlv('01', accountNo)
  const merchantAccountInfo =
    tlv('00', 'A000000727') + tlv('01', beneficiary) + tlv('02', 'QRIBFTTA')

  const hasAmount = amount != null && Number(amount) > 0

  let payload =
    tlv('00', '01') +
    tlv('01', hasAmount ? '12' : '11') +
    tlv('38', merchantAccountInfo) +
    tlv('53', '704') +
    (hasAmount ? tlv('54', String(Math.round(Number(amount)))) : '') +
    tlv('58', 'VN')

  if (message && String(message).trim()) {
    const cleaned = removeVietnameseTones(String(message).trim()).slice(0, 25)
    payload += tlv('62', tlv('08', cleaned))
  }

  payload += '6304'
  payload += crc16(payload)
  return payload
}
