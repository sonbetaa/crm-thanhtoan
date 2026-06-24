import { getAuth } from '../_lib/store.js'
import { checkLogin, signToken } from '../_lib/auth.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'Method not allowed' })
  const { username, password } = req.body || {}
  if (!username || !password) return res.status(400).json({ ok: false, message: 'Thiếu tài khoản/mật khẩu.' })
  const auth = await getAuth()
  const u = checkLogin(auth, username, password)
  if (!u) return res.status(401).json({ ok: false, message: 'Sai tài khoản hoặc mật khẩu.' })
  res.json({ ok: true, token: signToken({ username: u.username }), user: u.username })
}
