// ===========================================================================
//  Gửi tin nhắn tới Lark / Feishu qua Custom Bot Webhook (phía server).
//  Hỗ trợ ký chữ ký (signature verification) nếu bot bật bảo mật bằng secret.
// ===========================================================================
import crypto from 'node:crypto'

// Lark yêu cầu: sign = base64( HMAC-SHA256( key = `${timestamp}\n${secret}`, data = '' ) )
function genSign(secret, timestamp) {
  const key = `${timestamp}\n${secret}`
  const hmac = crypto.createHmac('sha256', key)
  hmac.update('')
  return hmac.digest('base64')
}

/**
 * Gửi payload tới webhook Lark.
 * @returns {Promise<{ok:boolean, status:number, body:any}>}
 */
export async function sendToLark(webhookUrl, payload, secret) {
  const body = { ...payload }
  if (secret) {
    const timestamp = Math.floor(Date.now() / 1000)
    body.timestamp = String(timestamp)
    body.sign = genSign(secret, timestamp)
  }
  const res = await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  let json = null
  try {
    json = await res.json()
  } catch {
    json = null
  }
  // Lark trả code === 0 khi thành công
  const ok = res.ok && (json == null || json.code === 0 || json.StatusCode === 0)
  return { ok, status: res.status, body: json }
}

const VND = (n) => Number(n || 0).toLocaleString('vi-VN') + ' ₫'
const fmtDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—'

// Link ảnh mã QR (do /api/qr tạo) cho 1 khoản — cần có tài khoản ngân hàng + baseUrl.
function qrUrl(baseUrl, bank, item) {
  if (!baseUrl || !bank?.bankBin || !bank?.accountNo) return ''
  const p = new URLSearchParams({
    bin: bank.bankBin,
    acc: bank.accountNo,
    amount: String(item.amount || ''),
    msg: item.message || item.title || '',
  })
  return `${baseUrl.replace(/\/$/, '')}/api/qr?${p.toString()}`
}

// Card thông báo tổng hợp các khoản cần nhắc trong ngày.
export function buildReminderCard({ companyName, items, bank, baseUrl }) {
  const overdue = items.filter((i) => i.daysLeft < 0)
  const dueSoon = items.filter((i) => i.daysLeft >= 0)
  const total = items.reduce((s, i) => s + Number(i.amount || 0), 0)

  const line = (i) => {
    const when =
      i.daysLeft < 0
        ? `Quá hạn ${Math.abs(i.daysLeft)} ngày`
        : i.daysLeft === 0
        ? 'Đến hạn hôm nay'
        : `Còn ${i.daysLeft} ngày`
    const qr = qrUrl(baseUrl, bank, i)
    return (
      `**${i.customerName}** — ${i.title}\n` +
      `Số tiền: **${VND(i.amount)}** · Hạn: ${fmtDate(i.dueDate)} · ${when}` +
      (i.phone ? `\nLiên hệ: ${i.phone}` : '') +
      (qr ? `\n[Mã QR thu tiền](${qr})` : '')
    )
  }

  const elements = [
    {
      tag: 'div',
      text: {
        tag: 'lark_md',
        content: `**${companyName}** có **${items.length}** khoản cần thu — tổng **${VND(total)}**`,
      },
    },
    { tag: 'hr' },
  ]

  if (!bank || !baseUrl) {
    elements.push({
      tag: 'note',
      elements: [{ tag: 'plain_text', content: 'Chưa có mã QR (thiếu tài khoản ngân hàng hoặc địa chỉ app).' }],
    })
  }

  if (overdue.length) {
    elements.push({ tag: 'div', text: { tag: 'lark_md', content: `**QUÁ HẠN (${overdue.length})**` } })
    overdue.forEach((i) => elements.push({ tag: 'div', text: { tag: 'lark_md', content: line(i) } }))
    if (dueSoon.length) elements.push({ tag: 'hr' })
  }
  if (dueSoon.length) {
    elements.push({ tag: 'div', text: { tag: 'lark_md', content: `**SẮP ĐẾN HẠN (${dueSoon.length})**` } })
    dueSoon.forEach((i) => elements.push({ tag: 'div', text: { tag: 'lark_md', content: line(i) } }))
  }

  elements.push({ tag: 'hr' })
  elements.push({
    tag: 'note',
    elements: [{ tag: 'plain_text', content: `Nhắc tự động lúc ${new Date().toLocaleString('vi-VN')}` }],
  })

  return {
    msg_type: 'interactive',
    card: {
      config: { wide_screen_mode: true },
      header: {
        title: { tag: 'plain_text', content: 'Nhắc lịch thanh toán' },
        template: overdue.length ? 'red' : 'orange',
      },
      elements,
    },
  }
}

// Tin nhắn test đơn giản.
export function buildTestMessage(companyName) {
  return {
    msg_type: 'interactive',
    card: {
      config: { wide_screen_mode: true },
      header: {
        title: { tag: 'plain_text', content: 'Kết nối Lark thành công' },
        template: 'green',
      },
      elements: [
        {
          tag: 'div',
          text: {
            tag: 'lark_md',
            content: `Webhook nhắc thanh toán của **${companyName}** đã hoạt động.\nBạn sẽ nhận thông báo khi có khoản đến hạn.`,
          },
        },
      ],
    },
  }
}
