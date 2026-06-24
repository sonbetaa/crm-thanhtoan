// Đổi mật khẩu tài khoản đang đăng nhập (yêu cầu token hợp lệ + mật khẩu cũ đúng).
import { getAuth, saveAuth } from '../_lib/store.js'
import { authUser, checkLogin, hashPassword } from '../_lib/auth.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'Method not allowed' })
  const me = authUser(req)
  if (!me) return res.status(401).json({ ok: false, message: 'Chưa đăng nhập.' })

  const { oldPassword, newPassword } = req.body || {}
  if (!newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ ok: false, message: 'Mật khẩu mới tối thiểu 6 ký tự.' })
  }
  const auth = await getAuth()
  if (!checkLogin(auth, me.username, oldPassword)) {
    return res.status(403).json({ ok: false, message: 'Mật khẩu hiện tại không đúng.' })
  }

  const { salt, hash } = hashPassword(newPassword)
  const users = auth.users || []
  const idx = users.findIndex((u) => u.username === me.username)
  if (idx >= 0) users[idx] = { ...users[idx], salt, hash }
  else users.push({ username: me.username, salt, hash, createdAt: new Date().toISOString() })
  auth.users = users
  await saveAuth(auth)
  res.json({ ok: true, message: 'Đã đổi mật khẩu.' })
}
