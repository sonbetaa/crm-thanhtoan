// Endpoint cho Vercel Cron gọi hằng ngày (xem vercel.json).
// Gửi nhắc 1 lần/ngày; chống chạy trùng bằng lastRunDate.
import { getState, saveState } from './_lib/store.js'
import { runReminders, todayISO } from './_lib/core.js'

export default async function handler(req, res) {
  // Vercel Cron tự gắn header Authorization: Bearer <CRON_SECRET> nếu có cấu hình.
  if (process.env.CRON_SECRET) {
    if (req.headers['authorization'] !== `Bearer ${process.env.CRON_SECRET}`) {
      return res.status(401).json({ ok: false, message: 'Unauthorized' })
    }
  }

  const state = await getState()
  const today = todayISO()
  if (state.lastRunDate === today) {
    return res.json({ ok: true, skipped: true, message: 'Hôm nay đã chạy nhắc.' })
  }

  const { state: next, result } = await runReminders(state, false)
  next.lastRunDate = today
  await saveState(next)
  res.json(result)
}
