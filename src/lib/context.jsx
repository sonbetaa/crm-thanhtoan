import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { loadData, saveData, uid } from './store.js'
import { syncToBackend, getToken, setToken, tokenValid, decodeToken } from './api.js'

const AppContext = createContext(null)

export function AppProvider({ children }) {
  const [data, setData] = useState(loadData)
  const syncTimer = useRef(null)

  // --- Phiên đăng nhập ---
  const initialToken = getToken()
  const [token, setTok] = useState(tokenValid(initialToken) ? initialToken : '')
  const authed = !!token
  const user = authed ? decodeToken(token)?.username || null : null

  const setSession = (t) => {
    setToken(t || '')
    setTok(t && tokenValid(t) ? t : '')
  }
  const logout = () => setSession('')

  useEffect(() => {
    saveData(data)
    if (!authed) return // chưa đăng nhập thì không đồng bộ lên server
    // Đồng bộ lên server (debounce 800ms) để cron có dữ liệu mới nhất.
    clearTimeout(syncTimer.current)
    syncTimer.current = setTimeout(() => syncToBackend(data), 800)
    return () => clearTimeout(syncTimer.current)
  }, [data, authed])

  const api = useMemo(() => {
    // --- Khách hàng ---
    const addCustomer = (c) =>
      setData((d) => ({ ...d, customers: [...d.customers, { id: uid(), ...c }] }))
    const updateCustomer = (id, patch) =>
      setData((d) => ({
        ...d,
        customers: d.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      }))
    const deleteCustomer = (id) =>
      setData((d) => ({
        ...d,
        customers: d.customers.filter((c) => c.id !== id),
        invoices: d.invoices.filter((inv) => inv.customerId !== id),
      }))

    // --- Hoá đơn ---
    const addInvoice = (inv) =>
      setData((d) => ({ ...d, invoices: [...d.invoices, { id: uid(), paid: false, ...inv }] }))
    const updateInvoice = (id, patch) =>
      setData((d) => ({
        ...d,
        invoices: d.invoices.map((i) => (i.id === id ? { ...i, ...patch } : i)),
      }))
    const deleteInvoice = (id) =>
      setData((d) => ({ ...d, invoices: d.invoices.filter((i) => i.id !== id) }))

    // Đánh dấu đã thanh toán + tự sinh kỳ kế tiếp nếu là hoá đơn định kỳ
    const markPaid = (id) =>
      setData((d) => {
        const inv = d.invoices.find((i) => i.id === id)
        if (!inv) return d
        const updated = d.invoices.map((i) =>
          i.id === id ? { ...i, paid: true, paidDate: new Date().toISOString().slice(0, 10) } : i
        )
        let newInvoices = updated
        if (inv.recurring) {
          const due = new Date(inv.dueDate)
          due.setMonth(due.getMonth() + (inv.cycleMonths || 1))
          newInvoices = [
            ...updated,
            {
              ...inv,
              id: uid(),
              paid: false,
              paidDate: null,
              dueDate: due.toISOString().slice(0, 10),
            },
          ]
        }
        return { ...d, invoices: newInvoices }
      })

    // --- Tài khoản ngân hàng ---
    const addBank = (b) =>
      setData((d) => {
        const id = uid()
        const bankAccounts = [...d.bankAccounts, { id, ...b }]
        // Tài khoản đầu tiên tự đặt làm mặc định
        const settings = d.settings.defaultBankId
          ? d.settings
          : { ...d.settings, defaultBankId: id }
        return { ...d, bankAccounts, settings }
      })
    const updateBank = (id, patch) =>
      setData((d) => ({
        ...d,
        bankAccounts: d.bankAccounts.map((b) => (b.id === id ? { ...b, ...patch } : b)),
      }))
    const deleteBank = (id) =>
      setData((d) => ({ ...d, bankAccounts: d.bankAccounts.filter((b) => b.id !== id) }))

    // --- Cài đặt ---
    const updateSettings = (patch) =>
      setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }))

    // Giữ nguyên cấu hình kết nối/Lark khi nạp mẫu hoặc xoá dữ liệu.
    const seedDemo = () =>
      setData((d) => ({ ...buildDemoData(), settings: { ...buildDemoData().settings, lark: d.settings.lark, backendUrl: d.settings.backendUrl } }))
    const clearAll = () =>
      setData((d) => ({
        customers: [],
        invoices: [],
        bankAccounts: [],
        settings: {
          companyName: 'Công ty của tôi',
          reminderDaysBefore: 3,
          defaultBankId: null,
          backendUrl: d.settings.backendUrl,
          lark: d.settings.lark,
        },
      }))

    return {
      addCustomer, updateCustomer, deleteCustomer,
      addInvoice, updateInvoice, deleteInvoice, markPaid,
      addBank, updateBank, deleteBank,
      updateSettings, seedDemo, clearAll,
    }
  }, [])

  return (
    <AppContext.Provider value={{ data, authed, user, setSession, logout, ...api }}>
      {children}
    </AppContext.Provider>
  )
}

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp phải dùng bên trong AppProvider')
  return ctx
}

// Dữ liệu mẫu để dùng thử nhanh
function buildDemoData() {
  const iso = (offsetDays) => {
    const d = new Date()
    d.setDate(d.getDate() + offsetDays)
    return d.toISOString().slice(0, 10)
  }
  const bankId = uid()
  const c1 = uid(), c2 = uid(), c3 = uid()
  return {
    customers: [
      { id: c1, name: 'Công ty TNHH An Phát', phone: '0901234567', email: 'ketoan@anphat.vn', note: 'Gói phần mềm kế toán' },
      { id: c2, name: 'Nhà hàng Biển Đông', phone: '0912345678', email: 'lienhe@biendong.vn', note: 'Gói POS theo tháng' },
      { id: c3, name: 'Anh Nguyễn Văn B', phone: '0987654321', email: '', note: 'Thuê hosting' },
    ],
    invoices: [
      { id: uid(), customerId: c1, title: 'Phí phần mềm tháng', amount: 2500000, dueDate: iso(-2), recurring: true, cycleMonths: 1, paid: false, message: 'AnPhat phi phan mem' },
      { id: uid(), customerId: c2, title: 'Phí POS tháng', amount: 1200000, dueDate: iso(2), recurring: true, cycleMonths: 1, paid: false, message: 'BienDong phi POS' },
      { id: uid(), customerId: c3, title: 'Phí hosting năm', amount: 1800000, dueDate: iso(15), recurring: true, cycleMonths: 12, paid: false, message: 'Hosting NguyenVanB' },
      { id: uid(), customerId: c1, title: 'Phí phần mềm tháng', amount: 2500000, dueDate: iso(-35), recurring: false, cycleMonths: 1, paid: true, paidDate: iso(-34), message: '' },
    ],
    bankAccounts: [
      { id: bankId, bankBin: '970436', accountNo: '0123456789', accountName: 'CONG TY ABC', label: 'TK chính Vietcombank' },
    ],
    settings: { companyName: 'Công ty ABC', reminderDaysBefore: 3, defaultBankId: bankId },
  }
}
