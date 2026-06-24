import { useMemo } from 'react'
import { useApp } from '../lib/context.jsx'
import {
  formatVND, formatDate, invoiceStatus, daysUntil,
} from '../lib/store.js'

export default function Reminders() {
  const { data, markPaid } = useApp()
  const customer = (id) => data.customers.find((c) => c.id === id)

  const groups = useMemo(() => {
    const unpaid = data.invoices.filter((i) => !i.paid)
    const overdue = [], dueSoon = [], later = []
    for (const inv of unpaid) {
      const st = invoiceStatus(inv)
      if (st === 'overdue') overdue.push(inv)
      else if (st === 'due-soon') dueSoon.push(inv)
      else later.push(inv)
    }
    const byDate = (a, b) => (a.dueDate || '').localeCompare(b.dueDate || '')
    return {
      overdue: overdue.sort(byDate),
      dueSoon: dueSoon.sort(byDate),
      later: later.sort(byDate),
    }
  }, [data.invoices])

  // Soạn nội dung tin nhắn nhắc khách (copy gửi Zalo/SMS/email)
  const buildMessage = (inv) => {
    const c = customer(inv.customerId)
    const d = daysUntil(inv.dueDate)
    const when = d < 0 ? `đã quá hạn ${Math.abs(d)} ngày` : d === 0 ? 'đến hạn hôm nay' : `đến hạn sau ${d} ngày`
    return (
      `Kính gửi ${c?.name || 'Quý khách'},\n` +
      `${data.settings.companyName} xin thông báo khoản "${inv.title}" số tiền ${formatVND(inv.amount)} ${when} (hạn ${formatDate(inv.dueDate)}).\n` +
      `Vui lòng thanh toán đúng hạn. Xin cảm ơn!`
    )
  }

  const copyMessage = async (inv) => {
    try {
      await navigator.clipboard.writeText(buildMessage(inv))
      alert('Đã copy nội dung nhắc thanh toán. Bạn có thể dán vào Zalo/SMS/Email.')
    } catch {
      prompt('Sao chép nội dung dưới đây:', buildMessage(inv))
    }
  }

  const Section = ({ title, items, cls, icon }) => {
    if (items.length === 0) return null
    return (
      <div className="card">
        <div className="card-head">
          <h3>{icon} {title} <span className="tag" style={{ marginLeft: 6 }}>{items.length}</span></h3>
          <div className="t-muted">{formatVND(items.reduce((s, i) => s + Number(i.amount || 0), 0))}</div>
        </div>
        <div className="card-body tight">
          <table>
            <tbody>
              {items.map((inv) => {
                const c = customer(inv.customerId)
                const d = daysUntil(inv.dueDate)
                return (
                  <tr key={inv.id}>
                    <td style={{ width: 44 }}>
                      <div className={'avatar'} style={cls}>{(c?.name || '?').charAt(0).toUpperCase()}</div>
                    </td>
                    <td>
                      <div className="t-strong">{c?.name || '—'}</div>
                      <div className="t-muted">{inv.title} · {c?.phone || 'chưa có SĐT'}</div>
                    </td>
                    <td className="amount">{formatVND(inv.amount)}</td>
                    <td>
                      <div>{formatDate(inv.dueDate)}</div>
                      <div className="t-muted">
                        {d < 0 ? `Quá ${Math.abs(d)} ngày` : d === 0 ? 'Hôm nay' : `Còn ${d} ngày`}
                      </div>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button className="btn btn-sm" onClick={() => copyMessage(inv)}>📋 Copy lời nhắc</button>
                        <button className="btn btn-sm btn-success" onClick={() => markPaid(inv.id)}>✓ Đã thu</button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    )
  }

  const total = groups.overdue.length + groups.dueSoon.length + groups.later.length
  if (total === 0) {
    return (
      <div className="card">
        <div className="card-body">
          <div className="empty">
            <div className="ico">🎉</div>
            Tuyệt vời! Không có khoản nào cần nhắc thanh toán.
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      <Section title="Đã quá hạn" items={groups.overdue} icon="🚨" cls={{ background: 'var(--red-bg)', color: 'var(--red)' }} />
      <Section title="Sắp đến hạn (trong 7 ngày)" items={groups.dueSoon} icon="⏰" cls={{ background: 'var(--amber-bg)', color: 'var(--amber)' }} />
      <Section title="Khoản thu sắp tới" items={groups.later} icon="📅" cls={{}} />
    </>
  )
}
