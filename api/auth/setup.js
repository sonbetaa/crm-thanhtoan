// Tạo tài khoản quản trị lần đầu (chỉ khi chưa có tài khoản nào).
import { getAuth, saveAuth } from '../_lib/store.js'
import { setupRequired, hashPassword, signToken } from '../_lib/auth.js'

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, message: 'Method not allowed' })
  const { username, password } = req.body || {}
  if (!username || !password) return res.status(400).json({ ok: false, message: 'Thiếu tài khoản/mật khẩu.' })
  if (String(password).length < 6) return res.status(400).json({ ok: false, message: 'Mật khẩu tối thiểu 6 ký tự.' })

  const auth = await getAuth()
  if (!setupRequired(auth)) return res.status(409).json({ ok: false, message: 'Đã có tài khoản, không thể tạo lần đầu.' })

  const { salt, hash } = hashPassword(password)
  auth.users = [{ username: String(username).trim(), salt, hash, createdAt: new Date().toISOString() }]
  await saveAuth(auth)
  res.json({ ok: true, token: signToken({ username: auth.users[0].username }), user: auth.users[0].username })
}
