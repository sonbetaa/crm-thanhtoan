import { useMemo, useState } from 'react'
import { useApp } from './lib/context.jsx'
import { invoiceStatus } from './lib/store.js'
import Dashboard from './pages/Dashboard.jsx'
import Customers from './pages/Customers.jsx'
import Invoices from './pages/Invoices.jsx'
import Reminders from './pages/Reminders.jsx'
import BankAccounts from './pages/BankAccounts.jsx'
import Settings from './pages/Settings.jsx'
import Login from './pages/Login.jsx'

const NAV = [
  { id: 'dashboard', label: 'Tổng quan', group: 'CHÍNH' },
  { id: 'customers', label: 'Khách hàng', group: 'CHÍNH' },
  { id: 'invoices', label: 'Hoá đơn', group: 'CHÍNH' },
  { id: 'reminders', label: 'Nhắc lịch thanh toán', group: 'CHÍNH' },
  { id: 'banks', label: 'Tài khoản & VietQR', group: 'HỆ THỐNG' },
  { id: 'settings', label: 'Cài đặt', group: 'HỆ THỐNG' },
]

const TITLES = {
  dashboard: ['Tổng quan', 'Tình hình thu phí và công nợ khách hàng'],
  customers: ['Khách hàng', 'Quản lý danh sách khách hàng sử dụng dịch vụ'],
  invoices: ['Hoá đơn', 'Các khoản phí định kỳ theo tháng của khách hàng'],
  reminders: ['Nhắc lịch thanh toán', 'Những khoản sắp đến hạn và đã quá hạn'],
  banks: ['Tài khoản ngân hàng & VietQR', 'Khai báo tài khoản để tạo mã QR thu tiền tự động'],
  settings: ['Cài đặt', 'Thông tin doanh nghiệp và tùy chọn nhắc lịch'],
}

export default function App() {
  const [page, setPage] = useState('dashboard')
  const { data, authed, user, logout } = useApp()

  if (!authed) return <Login />

  // Số khoản quá hạn -> hiển thị badge ở menu Nhắc lịch
  const overdueCount = useMemo(
    () => data.invoices.filter((i) => invoiceStatus(i) === 'overdue').length,
    [data.invoices]
  )

  const groups = [...new Set(NAV.map((n) => n.group))]
  const [title, sub] = TITLES[page]

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="logo">TP</div>
          <div>
            <h1>Thu Phí Pro</h1>
            <p>Nhắc lịch &amp; VietQR</p>
          </div>
        </div>
        <nav className="nav">
          {groups.map((g) => (
            <div key={g}>
              <div className="nav-label">{g}</div>
              {NAV.filter((n) => n.group === g).map((n) => (
                <button
                  key={n.id}
                  className={'nav-item' + (page === n.id ? ' active' : '')}
                  onClick={() => setPage(n.id)}
                >
                  <span>{n.label}</span>
                  {n.id === 'reminders' && overdueCount > 0 && (
                    <span className="badge">{overdueCount}</span>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <div className="flex-between" style={{ marginBottom: 8 }}>
            <span style={{ fontWeight: 600, color: '#cbd5e1' }}>{user || 'Đăng nhập'}</span>
            <button className="logout-btn" onClick={logout}>Đăng xuất</button>
          </div>
          {data.settings.companyName}
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div>
            <h2>{title}</h2>
            <div className="sub">{sub}</div>
          </div>
        </header>
        <div className="content">
          {page === 'dashboard' && <Dashboard goTo={setPage} />}
          {page === 'customers' && <Customers />}
          {page === 'invoices' && <Invoices />}
          {page === 'reminders' && <Reminders />}
          {page === 'banks' && <BankAccounts />}
          {page === 'settings' && <Settings />}
        </div>
      </div>
    </div>
  )
}
