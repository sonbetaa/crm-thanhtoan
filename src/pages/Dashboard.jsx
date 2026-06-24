import { useMemo } from 'react'
import { useApp } from '../lib/context.jsx'
import { invoiceStatus, formatVND, formatDate, STATUS_LABEL, daysUntil } from '../lib/store.js'

export default function Dashboard({ goTo }) {
  const { data, seedDemo } = useApp()
  const { invoices, customers } = data

  const stats = useMemo(() => {
    const unpaid = invoices.filter((i) => !i.paid)
    const overdue = unpaid.filter((i) => invoiceStatus(i) === 'overdue')
    const dueSoon = unpaid.filter((i) => invoiceStatus(i) === 'due-soon')
    const sum = (arr) => arr.reduce((s, i) => s + Number(i.amount || 0), 0)
    return {
      customers: customers.length,
      outstanding: sum(unpaid),
      overdueAmount: sum(overdue),
      overdueCount: overdue.length,
      dueSoonCount: dueSoon.length,
      dueSoonAmount: sum(dueSoon),
    }
  }, [invoices, customers])

  const customerName = (id) => customers.find((c) => c.id === id)?.name || '—'

  const upcoming = useMemo(
    () =>
      invoices
        .filter((i) => !i.paid)
        .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''))
        .slice(0, 6),
    [invoices]
  )

  if (customers.length === 0 && invoices.length === 0) {
    return (
      <div className="card">
        <div className="card-body">
          <div className="empty">
            <div className="ico">👋</div>
            <h3 style={{ marginBottom: 8 }}>Chào mừng đến với Thu Phí Pro</h3>
            <p style={{ marginBottom: 20 }}>
              Phần mềm giúp bạn quản lý hoá đơn định kỳ, nhắc lịch thanh toán và tạo mã VietQR thu tiền tự động.
            </p>
            <button className="btn btn-primary" onClick={seedDemo}>
              ✨ Nạp dữ liệu mẫu để dùng thử
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      <div className="stat-grid">
        <div className="stat-card">
          <div className="label">👥 Khách hàng</div>
          <div className="value">{stats.customers}</div>
        </div>
        <div className="stat-card">
          <div className="label">💰 Tổng công nợ chưa thu</div>
          <div className="value">{formatVND(stats.outstanding)}</div>
        </div>
        <div className="stat-card">
          <div className="label">⏰ Sắp đến hạn (7 ngày)</div>
          <div className="value amber">{stats.dueSoonCount}</div>
          <div className="t-muted">{formatVND(stats.dueSoonAmount)}</div>
        </div>
        <div className="stat-card">
          <div className="label">🚨 Quá hạn</div>
          <div className="value red">{stats.overdueCount}</div>
          <div className="t-muted">{formatVND(stats.overdueAmount)}</div>
        </div>
      </div>

      <div className="card">
        <div className="card-head">
          <h3>Khoản thu sắp tới</h3>
          <button className="btn btn-sm" onClick={() => goTo('reminders')}>
            Xem nhắc lịch →
          </button>
        </div>
        <div className="card-body tight">
          {upcoming.length === 0 ? (
            <div className="empty">🎉 Không còn khoản nào chưa thanh toán.</div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Khách hàng</th>
                  <th>Nội dung</th>
                  <th>Số tiền</th>
                  <th>Hạn thanh toán</th>
                  <th>Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {upcoming.map((inv) => {
                  const st = invoiceStatus(inv)
                  const d = daysUntil(inv.dueDate)
                  return (
                    <tr key={inv.id}>
                      <td className="t-strong">{customerName(inv.customerId)}</td>
                      <td>{inv.title}</td>
                      <td className="amount">{formatVND(inv.amount)}</td>
                      <td>
                        {formatDate(inv.dueDate)}
                        <div className="t-muted">
                          {d < 0 ? `Quá ${Math.abs(d)} ngày` : d === 0 ? 'Hôm nay' : `Còn ${d} ngày`}
                        </div>
                      </td>
                      <td>
                        <span className={'badge-status s-' + st}>{STATUS_LABEL[st]}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </>
  )
}
