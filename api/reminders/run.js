import { getState, saveState } from '../_lib/store.js'
import { runReminders } from '../_lib/core.js'
import { authUser } from '../_lib/auth.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'Method not allowed' })
  if (!authUser(req)) return res.status(401).json({ ok: false, message: 'Chưa đăng nhập.' })
  try {
    const state = await getState()
    const { state: next, result } = await runReminders(state, req.body?.force === true)
    await saveState(next)
    res.json(result)
  } catch (e) {
    res.status(500).json({ ok: false, message: e.message })
  }
}
