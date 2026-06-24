// ===========================================================================
//  Lớp lưu trữ trạng thái dùng chung cho cả local (file) lẫn Vercel (KV).
//  - Phát hiện biến môi trường KV/Upstash REST  -> dùng Redis (Vercel KV/Upstash).
//  - Ngược lại                                  -> ghi file server/data.json (local).
// ===========================================================================
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const KEY = 'crm-thanhtoan:state'
const AUTH_KEY = 'crm-thanhtoan:auth'

// Tự dò tên biến môi trường cho REST API của KV/Upstash/Redis (nhiều nhà cung cấp
// đặt tên khác nhau: KV_REST_API_URL, UPSTASH_REDIS_REST_URL, ...).
function detectKV(env) {
  const keys = Object.keys(env)
  const isRest = (k) => /(KV|UPSTASH|REDIS)/i.test(k) && /REST/i.test(k)
  const urlKey = keys.find((k) => isRest(k) && /_URL$/i.test(k))
  const tokenKey = keys.find((k) => isRest(k) && /_TOKEN$/i.test(k) && !/READ_ONLY/i.test(k))
  return {
    url: urlKey ? env[urlKey] : undefined,
    token: tokenKey ? env[tokenKey] : undefined,
    urlKey,
    tokenKey,
  }
}

const KV = detectKV(process.env)
const useKV = !!(KV.url && KV.token)
const onVercel = !!process.env.VERCEL

export const DEFAULT_STATE = {
  snapshot: { customers: [], invoices: [], bankAccounts: [] },
  defaultBankId: null,
  baseUrl: '', // origin của app (frontend gửi lên) để dựng link ảnh QR
  lark: { enabled: false, webhookUrl: '', secret: '', sendTime: '08:00' },
  companyName: 'Công ty của tôi',
  reminderDaysBefore: 3,
  notified: {}, // { invoiceId: 'YYYY-MM-DD' } — chống gửi trùng trong ngày
  lastRunDate: null,
  lastResult: null,
}

// --- Vercel KV / Upstash (nạp động để local không cần kết nối) ---
let _kv = null
async function kv() {
  if (!_kv) {
    const { createClient } = await import('@vercel/kv')
    _kv = createClient({ url: KV.url, token: KV.token })
  }
  return _kv
}

// --- File (local) ---
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const FILE = path.join(__dirname, '..', '..', 'server', 'data.json')

export async function getState() {
  if (useKV) {
    const k = await kv()
    const s = await k.get(KEY)
    return { ...structuredClone(DEFAULT_STATE), ...(s || {}) }
  }
  try {
    if (fs.existsSync(FILE)) {
      return { ...structuredClone(DEFAULT_STATE), ...JSON.parse(fs.readFileSync(FILE, 'utf-8')) }
    }
  } catch {
    /* bỏ qua, trả mặc định */
  }
  return structuredClone(DEFAULT_STATE)
}

export async function saveState(state) {
  if (useKV) {
    const k = await kv()
    await k.set(KEY, state)
    return
  }
  if (onVercel) {
    // Trên Vercel không ghi được file -> báo lỗi rõ ràng thay vì ENOENT khó hiểu.
    throw new Error(
      'Chưa kết nối kho dữ liệu KV. Hãy tạo Upstash Redis trên Vercel, Connect vào project rồi Redeploy.'
    )
  }
  fs.writeFileSync(FILE, JSON.stringify(state, null, 2))
}

export const storeKind = useKV ? 'kv' : 'file'

// --- Auth blob (tách riêng khỏi state đồng bộ) ---
const AUTH_FILE = path.join(__dirname, '..', '..', 'server', 'auth.json')

export async function getAuth() {
  if (useKV) {
    const k = await kv()
    return (await k.get(AUTH_KEY)) || { users: [] }
  }
  try {
    if (fs.existsSync(AUTH_FILE)) return JSON.parse(fs.readFileSync(AUTH_FILE, 'utf-8'))
  } catch {
    /* trả mặc định */
  }
  return { users: [] }
}

export async function saveAuth(auth) {
  if (useKV) {
    const k = await kv()
    await k.set(AUTH_KEY, auth)
    return
  }
  if (onVercel) throw new Error('Chưa kết nối kho dữ liệu KV.')
  fs.writeFileSync(AUTH_FILE, JSON.stringify(auth, null, 2))
}

// Danh sách tên biến môi trường liên quan KV/Redis (chỉ TÊN, không lộ giá trị) — để chẩn đoán.
export function kvDiagnostics() {
  const relatedKeys = Object.keys(process.env).filter((k) => /KV|UPSTASH|REDIS/i.test(k))
  return { useKV, onVercel, urlKey: KV.urlKey || null, tokenKey: KV.tokenKey || null, relatedKeys }
}
