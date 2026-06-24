import { useState } from 'react'
import { useApp } from '../lib/context.jsx'
import { formatVND } from '../lib/store.js'
import Modal from '../components/Modal.jsx'

const EMPTY = { name: '', phone: '', email: '', note: '' }

export default function Customers() {
  const { data, addCustomer, updateCustomer, deleteCustomer } = useApp()
  const [modal, setModal] = useState(null) // null | {id?, ...fields}
  const [q, setQ] = useState('')

  const list = data.customers.filter((c) =>
    (c.name + ' ' + (c.phone || '') + ' ' + (c.email || '')).toLowerCase().includes(q.toLowerCase())
  )

  const unpaidOf = (id) =>
    data.invoices
      .filter((i) => i.customerId === id && !i.paid)
      .reduce((s, i) => s + Number(i.amount || 0), 0)

  const save = () => {
    if (!modal.name.trim()) return alert('Vui lòng nhập tên khách hàng')
    const { id, ...fields } = modal
    if (id) updateCustomer(id, fields)
    else addCustomer(fields)
    setModal(null)
  }

  return (
    <>
      <div className="toolbar">
        <input
          className="search-input"
          placeholder="🔍 Tìm theo tên, SĐT, email..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button className="btn btn-primary" onClick={() => setModal({ ...EMPTY })}>
          ➕ Thêm khách hàng
        </button>
      </div>

      <div className="card">
        <div className="card-body tight">
          {list.length === 0 ? (
            <div className="empty">
              <div className="ico">👥</div>
              Chưa có khách hàng. Bấm “Thêm khách hàng” để bắt đầu.
            </div>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Khách hàng</th>
                  <th>Liên hệ</th>
                  <th>Ghi chú</th>
                  <th>Công nợ</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {list.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="flex">
                        <div className="avatar">{c.name.charAt(0).toUpperCase()}</div>
                        <div className="t-strong">{c.name}</div>
                      </div>
                    </td>
                    <td>
                      <div>{c.phone || '—'}</div>
                      <div className="t-muted">{c.email || ''}</div>
                    </td>
                    <td className="t-muted">{c.note || '—'}</td>
                    <td className="amount">{unpaidOf(c.id) > 0 ? formatVND(unpaidOf(c.id)) : '—'}</td>
                    <td>
                      <div className="row-actions">
                        <button className="btn btn-sm" onClick={() => setModal({ id: c.id, ...c })}>
                          Sửa
                        </button>
                        <button
                          className="btn btn-sm btn-danger"
                          onClick={() => window.confirm(`Xoá khách hàng "${c.name}"? Mọi hoá đơn liên quan cũng bị xoá.`) && deleteCustomer(c.id)}
                        >
                          Xoá
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {modal && (
        <Modal
          title={modal.id ? 'Sửa khách hàng' : 'Thêm khách hàng'}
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
              <label>Tên khách hàng / công ty *</label>
              <input
                value={modal.name}
                onChange={(e) => setModal({ ...modal, name: e.target.value })}
                placeholder="VD: Công ty TNHH An Phát"
                autoFocus
              />
            </div>
            <div className="field">
              <label>Số điện thoại</label>
              <input value={modal.phone} onChange={(e) => setModal({ ...modal, phone: e.target.value })} />
            </div>
            <div className="field">
              <label>Email</label>
              <input value={modal.email} onChange={(e) => setModal({ ...modal, email: e.target.value })} />
            </div>
            <div className="field full">
              <label>Ghi chú</label>
              <textarea
                rows={2}
                value={modal.note}
                onChange={(e) => setModal({ ...modal, note: e.target.value })}
                placeholder="Gói dịch vụ đang dùng, điều khoản..."
              />
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
