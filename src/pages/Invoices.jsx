import { useState } from 'react'
import { useApp } from '../lib/context.jsx'
import {
  formatVND, formatDate, invoiceStatus, STATUS_LABEL, daysUntil, todayISO,
} from '../lib/store.js'
import { buildVietQRPayload, findBank } from '../lib/vietqr.js'
import Modal from '../components/Modal.jsx'
import QRCanvas from '../components/QRCode.jsx'

const EMPTY = {
  customerId: '', title: 'Phí dịch vụ tháng', amount: '', dueDate: todayISO(),
  recurring: true, cycleMonths: 1, message: '',
}

export default function Invoices() {
  const { data, addInvoice, updateInvoice, deleteInvoice, markPaid } = useApp()
  const [modal, setModal] = useState(null)
  const [qrInvoice, setQrInvoice] = useState(null)
  const [filter, setFilter] = useState('all')

  const customerName = (id) => data.customers.find((c) => c.id === id)?.name || '—'

  const list = data.invoices
    .filter((i) => (filter === 'all' ? true : invoiceStatus(i) === filter))
    .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''))

  const save = () => {
    if (!modal.customerId) return alert('Chọn khách hàng')
    if (!modal.amount || Number(modal.amount) <= 0) return alert('Nhập số tiền hợp lệ')
    const { id, ...fields } = modal
    fields.amount = Number(fields.amount)
    fields.cycleMonths = Number(fields.cycleMonths) || 1
    if (id) updateInvoice(id, fields)
    else addInvoice(fields)
    setModal(null)
  }

  const openNew = () => {
    if (data.customers.length === 0) return alert('Hãy thêm khách hàng trước.')
    setModal({ ...EMPTY, customerId: data.customers[0].id })
  }

  return (
    <>
      <div className="toolbar">
        <select className="search-input" style={{ flex: '0 0 200px' }} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">Tất cả trạng thái</option>
          <option value="overdue">Quá hạn</option>
          <option value="due-soon">Sắp đến hạn</option>
          <option value="pending">Chờ thanh toán</option>
          <option value="paid">Đã thanh toán</option>
        </select>
        <div style={{ flex: 1 }} />
        <button className="btn btn-primary" onClick={openNew}>➕ Tạo hoá đơn</button>
      </div>

      <div className="card">
        <div className="card-body tight">
          {list.length === 0 ? (
            <div className="empty">
              <div className="ico">🧾</div>
              Chưa có hoá đơn nào.
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Khách hàng</th>
                  <th>Nội dung</th>
                  <th>Số tiền</th>
                  <th>Hạn TT</th>
                  <th>Chu kỳ</th>
                  <th>Trạng thái</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {list.map((inv) => {
                  const st = invoiceStatus(inv)
                  const d = daysUntil(inv.dueDate)
                  return (
                    <tr key={inv.id}>
                      <td className="t-strong">{customerName(inv.customerId)}</td>
                      <td>{inv.title}</td>
                      <td className="amount">{formatVND(inv.amount)}</td>
                      <td>
                        {formatDate(inv.dueDate)}
                        {!inv.paid && (
                          <div className="t-muted">
                            {d < 0 ? `Quá ${Math.abs(d)} ngày` : d === 0 ? 'Hôm nay' : `Còn ${d} ngày`}
                          </div>
                        )}
                      </td>
                      <td>
                        {inv.recurring ? (
                          <span className="tag">🔁 {inv.cycleMonths === 12 ? 'Hằng năm' : inv.cycleMonths + ' tháng'}</span>
                        ) : (
                          <span className="tag">1 lần</span>
                        )}
                      </td>
                      <td><span className={'badge-status s-' + st}>{STATUS_LABEL[st]}</span></td>
                      <td>
                        <div className="row-actions">
                          <button className="btn btn-sm" onClick={() => setQrInvoice(inv)}>QR</button>
                          {!inv.paid && (
                            <button className="btn btn-sm btn-success" onClick={() => markPaid(inv.id)}>
                              ✓ Đã thu
                            </button>
                          )}
                          <button className="btn btn-sm" onClick={() => setModal({ id: inv.id, ...inv })}>Sửa</button>
                          <button
                            className="btn btn-sm btn-danger"
                            onClick={() => window.confirm('Xoá hoá đơn này?') && deleteInvoice(inv.id)}
                          >Xoá</button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {modal && (
        <Modal
          title={modal.id ? 'Sửa hoá đơn' : 'Tạo hoá đơn'}
          onClose={() => setModal(null)}
          footer={
            <>
              <button className="btn" onClick={() => setModal(null)}>Huỷ</button>
              <button className="btn btn-primary" onClick={save}>Lưu</button>
            </>
          }
        >
          <div className="form-grid">
            <div className="field full">
              <label>Khách hàng *</label>
              <select value={modal.customerId} onChange={(e) => setModal({ ...modal, customerId: e.target.value })}>
                {data.customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="field full">
              <label>Nội dung khoản phí *</label>
              <input value={modal.title} onChange={(e) => setModal({ ...modal, title: e.target.value })} />
            </div>
            <div className="field">
              <label>Số tiền (VND) *</label>
              <input type="number" value={modal.amount} onChange={(e) => setModal({ ...modal, amount: e.target.value })} placeholder="VD: 2500000" />
            </div>
            <div className="field">
              <label>Hạn thanh toán *</label>
              <input type="date" value={modal.dueDate} onChange={(e) => setModal({ ...modal, dueDate: e.target.value })} />
            </div>
            <div className="field full">
              <div className="checkbox-row">
                <input
                  type="checkbox"
                  id="rec"
                  checked={modal.recurring}
                  onChange={(e) => setModal({ ...modal, recurring: e.target.checked })}
                />
                <label htmlFor="rec" style={{ margin: 0 }}>Khoản phí định kỳ (tự tạo kỳ kế tiếp khi đánh dấu đã thu)</label>
              </div>
            </div>
            {modal.recurring && (
              <div className="field">
                <label>Chu kỳ lặp lại</label>
                <select value={modal.cycleMonths} onChange={(e) => setModal({ ...modal, cycleMonths: Number(e.target.value) })}>
                  <option value={1}>Hằng tháng</option>
                  <option value={3}>3 tháng / lần</option>
                  <option value={6}>6 tháng / lần</option>
                  <option value={12}>Hằng năm</option>
                </select>
              </div>
            )}
            <div className="field full">
              <label>Nội dung chuyển khoản (cho QR)</label>
              <input
                value={modal.message}
                onChange={(e) => setModal({ ...modal, message: e.target.value })}
                placeholder="VD: ANPHAT thang 6"
              />
              <span className="hint">Sẽ tự bỏ dấu &amp; giới hạn 25 ký tự khi tạo QR.</span>
            </div>
          </div>
        </Modal>
      )}

      {qrInvoice && (
        <InvoiceQRModal invoice={qrInvoice} onClose={() => setQrInvoice(null)} />
      )}
    </>
  )
}

function InvoiceQRModal({ invoice, onClose }) {
  const { data } = useApp()
  const banks = data.bankAccounts
  const defaultId = data.settings.defaultBankId
  const [bankId, setBankId] = useState(
    banks.find((b) => b.id === defaultId)?.id || banks[0]?.id || ''
  )
  const bank = banks.find((b) => b.id === bankId)
  const customer = data.customers.find((c) => c.id === invoice.customerId)

  const payload = bank
    ? buildVietQRPayload({
        bankBin: bank.bankBin,
        accountNo: bank.accountNo,
        amount: invoice.amount,
        message: invoice.message || invoice.title,
      })
    : ''

  return (
    <Modal title={`Mã QR thu tiền · ${customer?.name || ''}`} onClose={onClose}
      footer={<button className="btn btn-primary" onClick={onClose}>Đóng</button>}>
      {banks.length === 0 ? (
        <div className="empty">
          🏦 Chưa có tài khoản ngân hàng. Vào mục “Tài khoản &amp; VietQR” để thêm.
        </div>
      ) : (
        <>
          <div className="field full" style={{ marginBottom: 18 }}>
            <label>Tài khoản nhận tiền</label>
            <select value={bankId} onChange={(e) => setBankId(e.target.value)}>
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label || findBank(b.bankBin)?.shortName} · {b.accountNo}
                </option>
              ))}
            </select>
          </div>
          <div className="qr-box">
            <div className="qr-canvas-wrap">
              <div className="qr-vietqr-head">VietQR</div>
              <QRCanvas value={payload} size={220} />
            </div>
            <dl className="qr-info">
              <dt>Ngân hàng</dt>
              <dd>{findBank(bank.bankBin)?.shortName} ({findBank(bank.bankBin)?.bin})</dd>
              <dt>Số tài khoản</dt>
              <dd>{bank.accountNo}</dd>
              <dt>Chủ tài khoản</dt>
              <dd>{bank.accountName}</dd>
              <dt>Số tiền</dt>
              <dd>{formatVND(invoice.amount)}</dd>
              <dt>Nội dung</dt>
              <dd>{invoice.message || invoice.title}</dd>
            </dl>
          </div>
        </>
      )}
    </Modal>
  )
}
