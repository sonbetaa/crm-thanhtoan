// ===========================================================================
//  Lớp lưu trữ dữ liệu — dùng localStorage, không cần backend.
//  Quản lý: khách hàng, hoá đơn định kỳ, tài khoản ngân hàng, cài đặt.
// ===========================================================================

const KEY = 'crm-thanhtoan:v1'

const DEFAULT_DATA = {
  customers: [],
  invoices: [],
  bankAccounts: [],
  settings: {
    companyName: 'Công ty của tôi',
    reminderDaysBefore: 3, // nhắc trước hạn N ngày
    defaultBankId: null,
    backendUrl: '', // để trống = dùng cùng địa chỉ web (khuyến nghị)
    lark: {
      enabled: false,
      webhookUrl: '',
      secret: '',
      sendTime: '08:00', // giờ server gửi nhắc hằng ngày (HH:MM)
    },
  },
}

export function loadData() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return structuredClone(DEFAULT_DATA)
    const parsed = JSON.parse(raw)
    return {
      ...structuredClone(DEFAULT_DATA),
      ...parsed,
      settings: {
        ...DEFAULT_DATA.settings,
        ...(parsed.settings || {}),
        lark: { ...DEFAULT_DATA.settings.lark, ...((parsed.settings || {}).lark || {}) },
      },
    }
  } catch {
    return structuredClone(DEFAULT_DATA)
  }
}

export function saveData(data) {
  localStorage.setItem(KEY, JSON.stringify(data))
}

export function uid() {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

// --- Tiện ích ngày tháng & tiền tệ -----------------------------------------

export function formatVND(n) {
  if (n == null || n === '') return '—'
  return Number(n).toLocaleString('vi-VN') + ' ₫'
}

export function formatDate(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10)
}

// Số ngày còn lại tới hạn (âm = đã quá hạn)
export function daysUntil(iso) {
  if (!iso) return null
  const today = new Date(new Date().toISOString().slice(0, 10))
  const due = new Date(iso)
  return Math.round((due - today) / 86400000)
}

// Tính hạn thanh toán kỳ kế tiếp dựa trên ngày bắt đầu + chu kỳ tháng
export function nextDueDate(startDate, cycleMonths = 1) {
  const start = new Date(startDate)
  const now = new Date(new Date().toISOString().slice(0, 10))
  let due = new Date(start)
  while (due < now) {
    due.setMonth(due.getMonth() + cycleMonths)
  }
  return due.toISOString().slice(0, 10)
}

// Trạng thái hoá đơn dựa trên ngày tới hạn + đã thanh toán hay chưa
export function invoiceStatus(invoice) {
  if (invoice.paid) return 'paid'
  const d = daysUntil(invoice.dueDate)
  if (d == null) return 'pending'
  if (d < 0) return 'overdue'
  if (d <= 7) return 'due-soon'
  return 'pending'
}

export const STATUS_LABEL = {
  paid: 'Đã thanh toán',
  overdue: 'Quá hạn',
  'due-soon': 'Sắp đến hạn',
  pending: 'Chờ thanh toán',
}
