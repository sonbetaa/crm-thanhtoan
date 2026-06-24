// ===========================================================================
//  Backend nhắc lịch thanh toán.
//  - Nhận snapshot dữ liệu + cấu hình Lark từ frontend (POST /api/sync).
//  - Cron chạy mỗi phút, tới giờ đã đặt thì kiểm tra khoản đến hạn/quá hạn
//    và đẩy webhook về Lark — kể cả khi không ai mở app.
//  - Persist ra file data.json để không mất khi restart.
// ===========================================================================
import express from 'express'
import cors from 'cors'
import cron from 'node-cron'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { sendToLark, buildReminderCard, buildTestMessage } from './lark.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DATA_FILE = path.join(__dirname, 'data.json')
const PORT = process.env.PORT || 8787
const TZ = process.env.TZ || 'Asia/Ho_Chi_Minh'

// --- Trạng thái lưu trữ -----------------------------------------------------
let state = {
  snapshot: { customers: [], invoices: [] }, // dữ liệu mới nhất từ frontend
  lark: { enabled: false, webhookUrl: '', secret: '', sendTime: '08:00' },
  companyName: 'Công ty của tôi',
  reminderDaysBefore: 3,
  notified: {}, // { invoiceId: 'YYYY-MM-DD' } — chống gửi trùng trong ngày
  lastRunDate: null, // 'YYYY-MM-DD' lần cron tự chạy gần nhất
  lastResult: null,
}

function load() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      state = { ...state, ...JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8')) }
    }
  } catch (e) {
    console.error('Không đọc được data.json:', e.message)
  }
}
function persist() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2))
}

// --- Tiện ích ngày / trạng thái (độc lập với frontend) ----------------------
function todayISO() {
  // Theo múi giờ TZ
  const d = new Date().toLocaleDateString('en-CA', { timeZone: TZ }) // YYYY-MM-DD
  return d
}
function daysUntil(iso) {
  if (!iso) return null
  const today = new Date(todayISO() + 'T00:00:00')
  const due = new Date(iso + 'T00:00:00')
  return Math.round((due - today) / 86400000)
}

// Lọc các khoản cần nhắc: chưa thanh toán & (quá hạn hoặc còn <= reminderDaysBefore ngày)
function collectDue() {
  const { snapshot, reminderDaysBefore } = state
  const customers = snapshot.customers || []
  const nameOf = (id) => customers.find((c) => c.id === id) || {}
  return (snapshot.invoices || [])
    .filter((inv) => !inv.paid && inv.dueDate)
    .map((inv) => ({ ...inv, daysLeft: daysUntil(inv.dueDate) }))
    .filter((inv) => inv.daysLeft != null && inv.daysLeft <= (reminderDaysBefore ?? 3))
    .map((inv) => {
      const c = nameOf(inv.customerId)
      return {
        id: inv.id,
        title: inv.title,
        amount: inv.amount,
        dueDate: inv.dueDate,
        daysLeft: inv.daysLeft,
        customerName: c.name || 'Khách hàng',
        phone: c.phone || '',
      }
    })
    .sort((a, b) => a.daysLeft - b.daysLeft)
}

/**
 * Chạy quy trình nhắc: gom khoản đến hạn rồi gửi 1 card tổng hợp về Lark.
 * @param {boolean} force - true: bỏ qua chống trùng trong ngày (dùng cho "Gửi ngay").
 */
async function runReminders(force = false) {
  const { lark, companyName } = state
  if (!lark.enabled || !lark.webhookUrl) {
    return { ok: false, reason: 'lark-disabled', sent: 0, message: 'Lark chưa bật hoặc thiếu webhook URL.' }
  }

  const today = todayISO()
  let items = collectDue()
  if (!force) {
    // chỉ gửi những khoản chưa nhắc trong hôm nay
    items = items.filter((i) => state.notified[i.id] !== today)
  }

  if (items.length === 0) {
    const result = { ok: true, sent: 0, items: 0, at: new Date().toISOString(), message: 'Không có khoản cần nhắc.' }
    state.lastResult = result
    persist()
    return result
  }

  const card = buildReminderCard({ companyName, items })
  const res = await sendToLark(lark.webhookUrl, card, lark.secret)

  if (res.ok) {
    items.forEach((i) => { state.notified[i.id] = today })
  }
  const result = {
    ok: res.ok,
    sent: res.ok ? items.length : 0,
    items: items.length,
    at: new Date().toISOString(),
    larkStatus: res.status,
    larkBody: res.body,
    message: res.ok ? `Đã gửi nhắc ${items.length} khoản về Lark.` : 'Gửi Lark thất bại — kiểm tra webhook/secret.',
  }
  state.lastResult = result
  persist()
  return result
}

// --- HTTP API ---------------------------------------------------------------
const app = express()
app.use(cors())
app.use(express.json({ limit: '2mb' }))

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    timezone: TZ,
    larkConfigured: !!(state.lark.enabled && state.lark.webhookUrl),
    sendTime: state.lark.sendTime,
    lastRunDate: state.lastRunDate,
    lastResult: state.lastResult,
    dueCount: collectDue().length,
  })
})

// Frontend đẩy dữ liệu + cấu hình lên đây mỗi khi thay đổi
app.post('/api/sync', (req, res) => {
  const { data, lark, companyName, reminderDaysBefore } = req.body || {}
  if (data) state.snapshot = { customers: data.customers || [], invoices: data.invoices || [] }
  if (lark) state.lark = { ...state.lark, ...lark }
  if (companyName != null) state.companyName = companyName
  if (reminderDaysBefore != null) state.reminderDaysBefore = reminderDaysBefore
  persist()
  res.json({ ok: true, dueCount: collectDue().length })
})

// Gửi tin nhắn test
app.post('/api/lark/test', async (req, res) => {
  const webhookUrl = req.body?.webhookUrl || state.lark.webhookUrl
  const secret = req.body?.secret ?? state.lark.secret
  if (!webhookUrl) return res.status(400).json({ ok: false, message: 'Thiếu webhook URL.' })
  try {
    const r = await sendToLark(webhookUrl, buildTestMessage(state.companyName), secret)
    res.json({ ok: r.ok, status: r.status, body: r.body, message: r.ok ? 'Đã gửi tin nhắn test.' : 'Gửi thất bại.' })
  } catch (e) {
    res.status(500).json({ ok: false, message: e.message })
  }
})

// Chạy nhắc ngay (thủ công)
app.post('/api/reminders/run', async (req, res) => {
  try {
    const result = await runReminders(req.body?.force === true)
    res.json(result)
  } catch (e) {
    res.status(500).json({ ok: false, message: e.message })
  }
})

// --- Phục vụ frontend đã build (1 tiến trình duy nhất) ----------------------
const DIST = path.join(__dirname, '..', 'dist')
if (fs.existsSync(DIST)) {
  app.use(express.static(DIST))
  // SPA fallback: mọi route không phải /api trả về index.html
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(DIST, 'index.html')))
}

// --- Cron: mỗi phút kiểm tra; tới giờ sendTime thì chạy nhắc 1 lần/ngày ------
cron.schedule(
  '* * * * *',
  async () => {
    const { lark } = state
    if (!lark.enabled || !lark.webhookUrl) return
    const now = new Date().toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
    const today = todayISO()
    if (now === (lark.sendTime || '08:00') && state.lastRunDate !== today) {
      state.lastRunDate = today
      persist()
      console.log(`[cron] ${today} ${now} — chạy nhắc thanh toán...`)
      const r = await runReminders(false)
      console.log(`[cron] kết quả:`, r.message)
    }
  },
  { timezone: TZ }
)

load()
app.listen(PORT, () => {
  console.log(`Server nhắc thanh toán chạy tại http://localhost:${PORT} (TZ: ${TZ})`)
  console.log(`   Giờ gửi nhắc: ${state.lark.sendTime} · Lark: ${state.lark.enabled ? 'BẬT' : 'TẮT'}`)
})
