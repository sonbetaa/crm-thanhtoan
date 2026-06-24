import { getState } from '../_lib/store.js'
import { sendToLark, buildTestMessage } from '../_lib/lark.js'
import { authUser } from '../_lib/auth.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'Method not allowed' })
  if (!authUser(req)) return res.status(401).json({ ok: false, message: 'Chưa đăng nhập.' })
  const state = await getState()
  const webhookUrl = req.body?.webhookUrl || state.lark.webhookUrl
  const secret = req.body?.secret ?? state.lark.secret
  const companyName = req.body?.companyName || state.companyName || 'Công ty'
  if (!webhookUrl) return res.status(400).json({ ok: false, message: 'Thiếu webhook URL.' })
  try {
    const r = await sendToLark(webhookUrl, buildTestMessage(companyName), secret)
    res.json({ ok: r.ok, status: r.status, body: r.body, message: r.ok ? 'Đã gửi tin nhắn test.' : 'Gửi thất bại.' })
  } catch (e) {
    res.status(500).json({ ok: false, message: e.message })
  }
}
