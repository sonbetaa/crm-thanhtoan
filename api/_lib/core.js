// ===========================================================================
//  Logic nhắc thanh toán dùng chung cho cả express (local) lẫn serverless (Vercel).
//  Các hàm thuần: nhận state, trả state mới + kết quả; phần lưu trữ do nơi gọi xử lý.
// ===========================================================================
import { sendToLark, buildReminderCard } from './lark.js'

// Múi giờ cho việc tính "hôm nay" / số ngày tới hạn.
// KHÔNG dùng process.env.TZ vì Vercel/Lambda đặt sẵn dạng ":UTC" (Intl không nhận).
// Mặc định giờ VN; chỉnh bằng env APP_TZ nếu cần (vd Asia/Bangkok).
function resolveTZ() {
  const raw = (process.env.APP_TZ || 'Asia/Ho_Chi_Minh').replace(/^:/, '')
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: raw })
    return raw
  } catch {
    return 'Asia/Ho_Chi_Minh'
  }
}

export const TZ = resolveTZ()

export function todayISO() {
  return new Date().toLocaleDateString('en-CA', { timeZone: TZ }) // YYYY-MM-DD
}

export function daysUntil(iso) {
  if (!iso) return null
  const today = new Date(todayISO() + 'T00:00:00')
  const due = new Date(iso + 'T00:00:00')
  return Math.round((due - today) / 86400000)
}

// Các khoản chưa thanh toán & (quá hạn hoặc còn <= reminderDaysBefore ngày)
export function collectDue(state) {
  const customers = state.snapshot?.customers || []
  const nameOf = (id) => customers.find((c) => c.id === id) || {}
  return (state.snapshot?.invoices || [])
    .filter((inv) => !inv.paid && inv.dueDate)
    .map((inv) => ({ ...inv, daysLeft: daysUntil(inv.dueDate) }))
    .filter((inv) => inv.daysLeft != null && inv.daysLeft <= (state.reminderDaysBefore ?? 3))
    .map((inv) => {
      const c = nameOf(inv.customerId)
      return {
        id: inv.id,
        title: inv.title,
        amount: inv.amount,
        dueDate: inv.dueDate,
        daysLeft: inv.daysLeft,
        message: inv.message || inv.title || '',
        customerName: c.name || 'Khách hàng',
        phone: c.phone || '',
      }
    })
    .sort((a, b) => a.daysLeft - b.daysLeft)
}

/**
 * Chạy quy trình nhắc. KHÔNG tự lưu — trả về { state, result } để nơi gọi persist.
 * @param {object} state
 * @param {boolean} force - bỏ qua chống trùng trong ngày (nút "Gửi ngay").
 */
export async function runReminders(state, force = false) {
  const { lark, companyName } = state
  if (!lark?.enabled || !lark?.webhookUrl) {
    return { state, result: { ok: false, reason: 'lark-disabled', sent: 0, message: 'Lark chưa bật hoặc thiếu webhook URL.' } }
  }

  const today = todayISO()
  let items = collectDue(state)
  if (!force) items = items.filter((i) => state.notified[i.id] !== today)

  if (items.length === 0) {
    const result = { ok: true, sent: 0, items: 0, at: new Date().toISOString(), message: 'Không có khoản cần nhắc.' }
    return { state: { ...state, lastResult: result }, result }
  }

  // Tài khoản nhận tiền để dựng mã QR (mặc định hoặc tài khoản đầu tiên).
  const banks = state.snapshot?.bankAccounts || []
  const bank = banks.find((b) => b.id === state.defaultBankId) || banks[0] || null
  const baseUrl = state.baseUrl || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : '')

  const card = buildReminderCard({ companyName, items, bank, baseUrl })
  const res = await sendToLark(lark.webhookUrl, card, lark.secret)

  const notified = { ...state.notified }
  if (res.ok) items.forEach((i) => { notified[i.id] = today })

  const result = {
    ok: res.ok,
    sent: res.ok ? items.length : 0,
    items: items.length,
    at: new Date().toISOString(),
    larkStatus: res.status,
    message: res.ok ? `Đã gửi nhắc ${items.length} khoản về Lark.` : 'Gửi Lark thất bại — kiểm tra webhook/secret.',
  }
  return { state: { ...state, notified, lastResult: result }, result }
}
