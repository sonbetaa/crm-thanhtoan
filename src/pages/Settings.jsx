import { useApp } from '../lib/context.jsx'
import { findBank } from '../lib/vietqr.js'

export default function Settings() {
  const { data, updateSettings, seedDemo, clearAll } = useApp()
  const s = data.settings

  return (
    <>
      <div className="card">
        <div className="card-head"><h3>Thông tin doanh nghiệp</h3></div>
        <div className="card-body">
          <div className="form-grid">
            <div className="field full">
              <label>Tên doanh nghiệp / cá nhân</label>
              <input value={s.companyName} onChange={(e) => updateSettings({ companyName: e.target.value })} />
              <span className="hint">Dùng trong nội dung tin nhắn nhắc thanh toán.</span>
            </div>
            <div className="field">
              <label>Nhắc trước hạn (số ngày)</label>
              <input
                type="number"
                min={0}
                value={s.reminderDaysBefore}
                onChange={(e) => updateSettings({ reminderDaysBefore: Number(e.target.value) })}
              />
            </div>
            <div className="field">
              <label>Tài khoản nhận tiền mặc định</label>
              <select
                value={s.defaultBankId || ''}
                onChange={(e) => updateSettings({ defaultBankId: e.target.value || null })}
              >
                <option value="">— Chưa chọn —</option>
                {data.bankAccounts.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label || findBank(b.bankBin)?.shortName} · {b.accountNo}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>Dữ liệu</h3></div>
        <div className="card-body">
          <p className="t-muted" style={{ marginBottom: 14 }}>
            Toàn bộ dữ liệu được lưu cục bộ ngay trên trình duyệt này (localStorage). Không gửi lên máy chủ.
          </p>
          <div className="flex">
            <button className="btn" onClick={seedDemo}>✨ Nạp dữ liệu mẫu</button>
            <button
              className="btn btn-danger"
              onClick={() => window.confirm('Xoá toàn bộ dữ liệu? Hành động không thể hoàn tác.') && clearAll()}
            >
              🗑️ Xoá toàn bộ dữ liệu
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>Về phần mềm</h3></div>
        <div className="card-body t-muted">
          <p><b>Thu Phí Pro</b> — phần mềm quản lý &amp; nhắc lịch thanh toán cho khách hàng dùng dịch vụ theo tháng.</p>
          <p style={{ marginTop: 8 }}>Mã QR tạo theo chuẩn VietQR / NAPAS 247, tương thích app ngân hàng &amp; ví điện tử tại Việt Nam.</p>
        </div>
      </div>
    </>
  )
}
