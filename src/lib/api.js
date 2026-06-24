// Gọi backend nhắc thanh toán. Mọi lỗi mạng được bắt để app vẫn chạy khi server tắt.

// Để trống = gọi cùng origin (qua proxy của Vite khi dev, hoặc server tĩnh khi chạy thật).
function base(settings) {
  return (settings.backendUrl || '').replace(/\/$/, '')
}

// Đồng bộ dữ liệu + cấu hình lên server (gọi mỗi khi data đổi).
export async function syncToBackend(data) {
  const s = data.settings
  try {
    const res = await fetch(base(s) + '/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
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
    const res = await fetch(base(settings) + '/api/health')
    return await res.json()
  } catch {
    return null
  }
}

export async function sendTest(settings) {
  const res = await fetch(base(settings) + '/api/lark/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ webhookUrl: settings.lark.webhookUrl, secret: settings.lark.secret }),
  })
  return await res.json()
}

export async function runRemindersNow(settings, force = true) {
  const res = await fetch(base(settings) + '/api/reminders/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ force }),
  })
  return await res.json()
}
