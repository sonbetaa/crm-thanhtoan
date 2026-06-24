// ===========================================================================
//  Lớp lưu trữ trạng thái dùng chung cho cả local (file) lẫn Vercel (KV).
//  - Có biến môi trường KV_REST_API_URL  -> dùng Vercel KV (Redis).
//  - Ngược lại                            -> ghi file server/data.json (chạy local).
// ===========================================================================
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const KEY = 'crm-thanhtoan:state'

// Hỗ trợ cả tên biến của Vercel KV lẫn Upstash Redis.
const KV_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL
const KV_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN
const useKV = !!(KV_URL && KV_TOKEN)

export const DEFAULT_STATE = {
  snapshot: { customers: [], invoices: [] },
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
    _kv = createClient({ url: KV_URL, token: KV_TOKEN })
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
  fs.writeFileSync(FILE, JSON.stringify(state, null, 2))
}

export const storeKind = useKV ? 'kv' : 'file'
