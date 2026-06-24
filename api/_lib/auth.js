// ===========================================================================
//  Xác thực: băm mật khẩu (scrypt) + token phiên (JWT ký HMAC-SHA256).
//  Dùng chung cho serverless (api/) lẫn express (server/).
// ===========================================================================
import crypto from 'node:crypto'

const SECRET = process.env.AUTH_SECRET || 'crm-thanhtoan-dev-secret-doi-trong-production'
const TTL_SEC = 7 * 24 * 3600 // phiên hết hạn sau 7 ngày

// Tài khoản khôi phục qua biến môi trường (luôn đăng nhập được, tránh khoá cứng).
const ENV_USER = process.env.ADMIN_USERNAME
const ENV_PASS = process.env.ADMIN_PASSWORD

// --- Mật khẩu ---
export function hashPassword(password, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex')
  return { salt, hash }
}

export function verifyPassword(password, salt, hash) {
  if (!salt || !hash) return false
  const h = crypto.scryptSync(String(password), salt, 64).toString('hex')
  const a = Buffer.from(h)
  const b = Buffer.from(hash)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

// --- Token (JWT HS256 tối giản, không cần thư viện) ---
const b64u = (buf) => Buffer.from(buf).toString('base64url')

export function signToken(payload) {
  const header = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const body = b64u(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + TTL_SEC }))
  const data = `${header}.${body}`
  const sig = crypto.createHmac('sha256', SECRET).update(data).digest('base64url')
  return `${data}.${sig}`
}

export function verifyToken(token) {
  try {
    const [h, p, sig] = String(token).split('.')
    if (!h || !p || !sig) return null
    const expect = crypto.createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url')
    const a = Buffer.from(sig)
    const b = Buffer.from(expect)
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
    const body = JSON.parse(Buffer.from(p, 'base64url').toString('utf-8'))
    if (body.exp && body.exp < Math.floor(Date.now() / 1000)) return null
    return body
  } catch {
    return null
  }
}

// Lấy Bearer token từ request (Vercel & express đều dùng req.headers).
export function bearer(req) {
  const h = req.headers?.authorization || req.headers?.Authorization || ''
  return h.startsWith('Bearer ') ? h.slice(7) : ''
}

// Trả payload nếu hợp lệ, ngược lại null.
export function authUser(req) {
  return verifyToken(bearer(req))
}

// --- Kiểm tra đăng nhập theo auth blob (KV) + tài khoản env ---
export function checkLogin(authBlob, username, password) {
  username = String(username || '').trim()
  if (ENV_USER && ENV_PASS && username === ENV_USER && password === ENV_PASS) {
    return { username, via: 'env' }
  }
  const user = (authBlob?.users || []).find((u) => u.username === username)
  if (user && verifyPassword(password, user.salt, user.hash)) {
    return { username, via: 'kv' }
  }
  return null
}

// Có cần màn hình tạo tài khoản lần đầu không?
export function setupRequired(authBlob) {
  if (ENV_USER && ENV_PASS) return false
  return !(authBlob?.users && authBlob.users.length > 0)
}

export const hasEnvAdmin = !!(ENV_USER && ENV_PASS)
