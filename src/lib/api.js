// Gọi backend nhắc thanh toán. Mọi lỗi mạng được bắt để app vẫn chạy khi server tắt.

const TOKEN_KEY = 'crm-thanhtoan:token'

// Để trống = gọi cùng origin (qua proxy của Vite khi dev, hoặc server tĩnh khi chạy thật).
function base(settings) {
  return (settings.backendUrl || '').replace(/\/$/, '')
}

// --- Token phiên ---
export function getToken() {
  try { return localStorage.getItem(TOKEN_KEY) || '' } catch { return '' }
}
export function setToken(t) {
  try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY) } catch { /* ignore */ }
}
function authHeaders(extra) {
  const t = getToken()
  return { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}), ...extra }
}

// Giải mã payload JWT phía client để kiểm tra hạn (chỉ để gate UI; server vẫn kiểm thật).
export function decodeToken(token) {
  try {
    const p = token.split('.')[1]
    return JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/')))
  } catch { return null }
}
export function tokenValid(token) {
  const p = decodeToken(token)
  return !!(p && (!p.exp || p.exp > Math.floor(Date.now() / 1000)))
}

// --- Auth API ---
export async function authStatus(settings) {
  try {
    const res = await fetch(base(settings) + '/api/auth/status', { headers: authHeaders() })
    return await res.json()
  } catch { return null }
}
export async function login(settings, username, password) {
  const res = await fetch(base(settings) + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  return await res.json()
}
export async function setupAdmin(settings, username, password) {
  const res = await fetch(base(settings) + '/api/auth/setup', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  return await res.json()
}
export async function changePassword(settings, oldPassword, newPassword) {
  const res = await fetch(base(settings) + '/api/auth/change-password', {
    method: 'POST', headers: authHeaders(),
    body: JSON.stringify({ oldPassword, newPassword }),
  })
  return await res.json()
}

// --- Dữ liệu / Lark ---
export async function syncToBackend(data) {
  const s = data.settings
  if (!getToken()) return null // chưa đăng nhập thì không đồng bộ
  try {
    const res = await fetch(base(s) + '/api/sync', {
      method: 'POST',
      headers: authHeaders(),
      body: JSON.stringify({
        data: {
          customers: data.customers,
          invoices: data.invoices,
          bankAccounts: data.bankAccounts,
        },
        defaultBankId: s.defaultBankId,
        baseUrl: typeof window !== 'undefined' ? window.location.origin : '',
        lark: s.lark,
        companyName: s.companyName,
        reminderDaysBefore: s.reminderDaysBefore,
      }),
    })
    return await res.json()
  } catch {
    return null // server có thể chưa bật
  }
}

export async function checkHealth(settings) {
  try {
    const res = await fetch(base(settings) + '/api/health', { headers: authHeaders() })
    return await res.json()
  } catch {
    return null
  }
}

export async function sendTest(settings) {
  const res = await fetch(base(settings) + '/api/lark/test', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ webhookUrl: settings.lark.webhookUrl, secret: settings.lark.secret }),
  })
  return await res.json()
}

export async function runRemindersNow(settings, force = true) {
  const res = await fetch(base(settings) + '/api/reminders/run', {
    method: 'POST',
    headers: authHeaders(),
    body: JSON.stringify({ force }),
  })
  return await res.json()
}
