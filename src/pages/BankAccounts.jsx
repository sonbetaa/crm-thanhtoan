import { useState } from 'react'
import { useApp } from '../lib/context.jsx'
import { BANKS, findBank, buildVietQRPayload } from '../lib/vietqr.js'
import { formatVND } from '../lib/store.js'
import Modal from '../components/Modal.jsx'
import QRCanvas from '../components/QRCode.jsx'

const EMPTY = { bankBin: '970436', accountNo: '', accountName: '', label: '' }

export default function BankAccounts() {
  const { data, addBank, updateBank, deleteBank, updateSettings } = useApp()
  const [modal, setModal] = useState(null)
  // Cấu hình QR thử nghiệm (số tiền + nội dung) cho từng tài khoản
  const [preview, setPreview] = useState({}) // {bankId: {amount, message}}

  const save = () => {
    if (!modal.accountNo.trim()) return alert('Nhập số tài khoản')
    if (!modal.accountName.trim()) return alert('Nhập tên chủ tài khoản')
    const { id, ...fields } = modal
    fields.accountName = fields.accountName.toUpperCase()
    if (id) updateBank(id, fields)
    else addBank(fields)
    setModal(null)
  }

  const setDefault = (id) => updateSettings({ defaultBankId: id })

  const cfg = (id) => preview[id] || { amount: '', message: '' }
  const setCfg = (id, patch) =>
    setPreview((p) => ({ ...p, [id]: { ...cfg(id), ...patch } }))

  return (
    <>
      <div className="toolbar">
        <div className="t-muted" style={{ flex: 1 }}>
          Khai báo tài khoản ngân hàng để hệ thống <b>tự sinh mã VietQR</b> cho từng hoá đơn.
          Khách quét QR là chuyển khoản đúng số tiền &amp; nội dung.
        </div>
        <button className="btn btn-primary" onClick={() => setModal({ ...EMPTY })}>➕ Thêm tài khoản</button>
      </div>

      {data.bankAccounts.length === 0 ? (
        <div className="card">
          <div className="card-body">
            <div className="empty">
              <div className="ico">🏦</div>
              Chưa có tài khoản ngân hàng nào. Thêm tài khoản để tạo mã QR thu tiền.
            </div>
          </div>
        </div>
      ) : (
        data.bankAccounts.map((b) => {
          const bank = findBank(b.bankBin)
          const c = cfg(b.id)
          const payload = buildVietQRPayload({
            bankBin: b.bankBin,
            accountNo: b.accountNo,
            amount: c.amount,
            message: c.message,
          })
          const isDefault = data.settings.defaultBankId === b.id
          return (
            <div className="card" key={b.id}>
              <div className="card-head">
                <h3>
                  {b.label || bank?.shortName}
                  {isDefault && <span className="tag" style={{ marginLeft: 8, background: 'var(--blue-bg)', color: 'var(--primary)' }}>Mặc định</span>}
                </h3>
                <div className="row-actions">
                  {!isDefault && <button className="btn btn-sm" onClick={() => setDefault(b.id)}>Đặt mặc định</button>}
                  <button className="btn btn-sm" onClick={() => setModal({ id: b.id, ...b })}>Sửa</button>
                  <button className="btn btn-sm btn-danger" onClick={() => window.confirm('Xoá tài khoản này?') && deleteBank(b.id)}>Xoá</button>
                </div>
              </div>
              <div className="card-body">
                <div className="qr-box">
                  <div className="qr-canvas-wrap">
                    <div className="qr-vietqr-head">VietQR</div>
                    <QRCanvas value={payload} size={210} />
                  </div>
                  <div className="qr-info">
                    <dl style={{ marginBottom: 8 }}>
                      <dt>Ngân hàng</dt><dd>{bank?.name}</dd>
                      <dt>Số tài khoản</dt><dd>{b.accountNo}</dd>
                      <dt>Chủ tài khoản</dt><dd>{b.accountName}</dd>
                    </dl>
                    <div className="form-grid">
                      <div className="field">
                        <label>Số tiền QR thử (tùy chọn)</label>
                        <input
                          type="number"
                          placeholder="Để trống = QR không số tiền"
                          value={c.amount}
                          onChange={(e) => setCfg(b.id, { amount: e.target.value })}
                        />
                        {c.amount > 0 && <span className="hint">{formatVND(c.amount)}</span>}
                      </div>
                      <div className="field">
                        <label>Nội dung CK</label>
                        <input
                          placeholder="VD: Thanh toan thang 6"
                          value={c.message}
                          onChange={(e) => setCfg(b.id, { message: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )
        })
      )}

      {modal && (
        <Modal
          title={modal.id ? 'Sửa tài khoản ngân hàng' : 'Thêm tài khoản ngân hàng'}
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
              <label>Ngân hàng *</label>
              <select value={modal.bankBin} onChange={(e) => setModal({ ...modal, bankBin: e.target.value })}>
                {BANKS.map((b) => (
                  <option key={b.bin} value={b.bin}>{b.shortName} — {b.name}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Số tài khoản *</label>
              <input value={modal.accountNo} onChange={(e) => setModal({ ...modal, accountNo: e.target.value.replace(/\s/g, '') })} placeholder="VD: 0123456789" />
            </div>
            <div className="field">
              <label>Tên chủ tài khoản *</label>
              <input value={modal.accountName} onChange={(e) => setModal({ ...modal, accountName: e.target.value })} placeholder="VD: NGUYEN VAN A" />
            </div>
            <div className="field full">
              <label>Nhãn gợi nhớ</label>
              <input value={modal.label} onChange={(e) => setModal({ ...modal, label: e.target.value })} placeholder="VD: TK chính thu phí" />
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
