// ===========================================================================
//  Server chạy LOCAL (npm run dev / npm start).
//  - Express bọc các API; dùng chung logic & lưu trữ với serverless (api/_lib).
//  - node-cron mô phỏng Vercel Cron khi chạy ở máy/VPS.
//  - Phục vụ luôn frontend đã build (1 tiến trình duy nhất).
//  Trên Vercel KHÔNG dùng file này — các function trong api/ đảm nhiệm.
// ===========================================================================
import express from 'express'
import cors from 'cors'
import cron from 'node-cron'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import QRCode from 'qrcode'
import { getState, saveState, getAuth, saveAuth } from '../api/_lib/store.js'
import { collectDue, runReminders, todayISO, TZ } from '../api/_lib/core.js'
import { sendToLark, buildTestMessage } from '../api/_lib/lark.js'
import { buildVietQRPayload } from '../api/_lib/vietqr.js'
import {
  authUser, checkLogin, signToken, setupRequired, hasEnvAdmin, hashPassword,
} from '../api/_lib/auth.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = process.env.PORT || 8787

const app = express()
app.use(cors())
app.use(express.json({ limit: '2mb' }))

// --- Auth ---
const requireAuth = (req, res, next) => {
  if (!authUser(req)) return res.status(401).json({ ok: false, message: 'Chưa đăng nhập.' })
  next()
}

app.get('/api/auth/status', async (req, res) => {
  const auth = await getAuth()
  const me = authUser(req)
  res.json({ ok: true, setupRequired: setupRequired(auth), hasEnvAdmin, authed: !!me, user: me?.username || null })
})

app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body || {}
  if (!username || !password) return res.status(400).json({ ok: false, message: 'Thiếu tài khoản/mật khẩu.' })
  const auth = await getAuth()
  const u = checkLogin(auth, username, password)
  if (!u) return res.status(401).json({ ok: false, message: 'Sai tài khoản hoặc mật khẩu.' })
  res.json({ ok: true, token: signToken({ username: u.username }), user: u.username })
})

app.post('/api/auth/setup', async (req, res) => {
  const { username, password } = req.body || {}
  if (!username || !password) return res.status(400).json({ ok: false, message: 'Thiếu tài khoản/mật khẩu.' })
  if (String(password).length < 6) return res.status(400).json({ ok: false, message: 'Mật khẩu tối thiểu 6 ký tự.' })
  const auth = await getAuth()
  if (!setupRequired(auth)) return res.status(409).json({ ok: false, message: 'Đã có tài khoản.' })
  const { salt, hash } = hashPassword(password)
  auth.users = [{ username: String(username).trim(), salt, hash, createdAt: new Date().toISOString() }]
  await saveAuth(auth)
  res.json({ ok: true, token: signToken({ username: auth.users[0].username }), user: auth.users[0].username })
})

app.post('/api/auth/change-password', requireAuth, async (req, res) => {
  const me = authUser(req)
  const { oldPassword, newPassword } = req.body || {}
  if (!newPassword || String(newPassword).length < 6) return res.status(400).json({ ok: false, message: 'Mật khẩu mới tối thiểu 6 ký tự.' })
  const auth = await getAuth()
  if (!checkLogin(auth, me.username, oldPassword)) return res.status(403).json({ ok: false, message: 'Mật khẩu hiện tại không đúng.' })
  const { salt, hash } = hashPassword(newPassword)
  const users = auth.users || []
  const idx = users.findIndex((u) => u.username === me.username)
  if (idx >= 0) users[idx] = { ...users[idx], salt, hash }
  else users.push({ username: me.username, salt, hash, createdAt: new Date().toISOString() })
  auth.users = users
  await saveAuth(auth)
  res.json({ ok: true, message: 'Đã đổi mật khẩu.' })
})

app.get('/api/health', async (req, res) => {
  const state = await getState()
  res.json({
    ok: true,
    timezone: TZ,
    larkConfigured: !!(state.lark.enabled && state.lark.webhookUrl),
    sendTime: state.lark.sendTime,
    lastRunDate: state.lastRunDate,
    lastResult: state.lastResult,
    dueCount: collectDue(state).length,
  })
})

app.post('/api/sync', requireAuth, async (req, res) => {
  const { data, lark, companyName, reminderDaysBefore, defaultBankId, baseUrl } = req.body || {}
  const state = await getState()
  if (data) state.snapshot = {
    customers: data.customers || [],
    invoices: data.invoices || [],
    bankAccounts: data.bankAccounts || [],
  }
  if (lark) state.lark = { ...state.lark, ...lark }
  if (companyName != null) state.companyName = companyName
  if (reminderDaysBefore != null) state.reminderDaysBefore = reminderDaysBefore
  if (defaultBankId !== undefined) state.defaultBankId = defaultBankId
  if (baseUrl) state.baseUrl = baseUrl
  await saveState(state)
  res.json({ ok: true, dueCount: collectDue(state).length })
})

app.post('/api/lark/test', requireAuth, async (req, res) => {
  const state = await getState()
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

app.post('/api/reminders/run', requireAuth, async (req, res) => {
  try {
    const state = await getState()
    const { state: next, result } = await runReminders(state, req.body?.force === true)
    await saveState(next)
    res.json(result)
  } catch (e) {
    res.status(500).json({ ok: false, message: e.message })
  }
})

app.get('/api/qr', async (req, res) => {
  const { bin, acc, amount, msg } = req.query || {}
  if (!bin || !acc) return res.status(400).send('Thiếu tham số bin/acc')
  const payload = buildVietQRPayload({
    bankBin: String(bin), accountNo: String(acc),
    amount: amount ? Number(amount) : undefined, message: msg ? String(msg) : '',
  })
  try {
    const png = await QRCode.toBuffer(payload, { width: 420, margin: 2, errorCorrectionLevel: 'M' })
    res.setHeader('Content-Type', 'image/png')
    res.send(png)
  } catch (e) {
    res.status(500).send('Lỗi tạo QR: ' + e.message)
  }
})

// --- Phục vụ frontend đã build (1 tiến trình duy nhất) ----------------------
const DIST = path.join(__dirname, '..', 'dist')
if (fs.existsSync(DIST)) {
  app.use(express.static(DIST))
  app.get(/^\/(?!api\/).*/, (req, res) => res.sendFile(path.join(DIST, 'index.html')))
}

// --- Cron local: mỗi phút kiểm tra; tới giờ sendTime thì chạy 1 lần/ngày -----
cron.schedule(
  '* * * * *',
  async () => {
    const state = await getState()
    if (!state.lark.enabled || !state.lark.webhookUrl) return
    const now = new Date().toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })
    const today = todayISO()
    if (now === (state.lark.sendTime || '08:00') && state.lastRunDate !== today) {
      console.log(`[cron] ${today} ${now} — chạy nhắc thanh toán...`)
      const { state: next, result } = await runReminders(state, false)
      next.lastRunDate = today
      await saveState(next)
      console.log('[cron] kết quả:', result.message)
    }
  },
  { timezone: TZ }
)

app.listen(PORT, () => {
  console.log(`Server nhắc thanh toán chạy tại http://localhost:${PORT} (TZ: ${TZ})`)
})
