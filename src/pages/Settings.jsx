import { useEffect, useState } from 'react'
import { useApp } from '../lib/context.jsx'
import { findBank } from '../lib/vietqr.js'
import { checkHealth, sendTest, runRemindersNow, syncToBackend } from '../lib/api.js'

export default function Settings() {
  const { data, updateSettings, seedDemo, clearAll } = useApp()
  const s = data.settings

  const setLark = (patch) => updateSettings({ lark: { ...s.lark, ...patch } })

  const [health, setHealth] = useState(null)
  const [busy, setBusy] = useState('')
  const [msg, setMsg] = useState(null) // {ok, text}

  const refreshHealth = async () => {
    setHealth(await checkHealth(s))
  }
  useEffect(() => {
    refreshHealth()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.backendUrl])

  const doTest = async () => {
    if (!s.lark.webhookUrl) return setMsg({ ok: false, text: 'Hãy nhập Webhook URL của Lark trước.' })
    setBusy('test'); setMsg(null)
    try {
      await syncToBackend(data) // đảm bảo server có cấu hình mới nhất
      const r = await sendTest(s)
      setMsg({ ok: r.ok, text: r.ok ? 'Đã gửi tin nhắn test, kiểm tra nhóm Lark của bạn.' : (r.message || 'Gửi thất bại.') })
    } catch {
      setMsg({ ok: false, text: 'Không kết nối được server. Đảm bảo backend đang chạy.' })
    }
    setBusy(''); refreshHealth()
  }

  const doRunNow = async () => {
    setBusy('run'); setMsg(null)
    try {
      await syncToBackend(data) // đẩy dữ liệu + cấu hình mới nhất lên KV trước
      const r = await runRemindersNow(s, true)
      setMsg({ ok: r.ok, text: r.message || '' })
    } catch {
      setMsg({ ok: false, text: 'Không kết nối được server.' })
    }
    setBusy(''); refreshHealth()
  }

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
              <span className="hint">Khoản còn ≤ số ngày này (hoặc đã quá hạn) sẽ được nhắc.</span>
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

      {/* ---- Tích hợp Lark ---- */}
      <div className="card">
        <div className="card-head">
          <h3>Nhắc tự động qua Lark</h3>
          <span className={'badge-status ' + (health ? 's-paid' : 's-overdue')}>
            {health ? 'Server đang chạy' : 'Server chưa kết nối'}
          </span>
        </div>
        <div className="card-body">
          <p className="t-muted" style={{ marginBottom: 16 }}>
            Server sẽ tự kiểm tra hằng ngày vào giờ đã đặt và đẩy thông báo các khoản đến hạn / quá hạn
            về nhóm Lark qua <b>Custom Bot Webhook</b>. Cần chạy backend (xem hướng dẫn bên dưới).
          </p>

          <div className="form-grid">
            <div className="field full">
              <div className="checkbox-row">
                <input
                  type="checkbox"
                  id="lark-en"
                  checked={s.lark.enabled}
                  onChange={(e) => setLark({ enabled: e.target.checked })}
                />
                <label htmlFor="lark-en" style={{ margin: 0 }}>Bật gửi nhắc tự động qua Lark</label>
              </div>
            </div>
            <div className="field full">
              <label>Webhook URL (Lark Custom Bot)</label>
              <input
                value={s.lark.webhookUrl}
                onChange={(e) => setLark({ webhookUrl: e.target.value })}
                placeholder="https://open.larksuite.com/open-apis/bot/v2/hook/xxxxxxxx"
              />
              <span className="hint">Lấy ở Lark: nhóm chat → Cài đặt → Bots → Add Bot → Custom Bot → Webhook.</span>
            </div>
            <div className="field">
              <label>Secret (nếu bot bật ký chữ ký)</label>
              <input
                value={s.lark.secret}
                onChange={(e) => setLark({ secret: e.target.value })}
                placeholder="Để trống nếu không bật"
              />
            </div>
            <div className="field">
              <label>Giờ gửi nhắc hằng ngày</label>
              <input type="time" value={s.lark.sendTime} onChange={(e) => setLark({ sendTime: e.target.value })} />
            </div>
            <div className="field full">
              <label>Địa chỉ server backend</label>
              <input
                value={s.backendUrl}
                onChange={(e) => updateSettings({ backendUrl: e.target.value })}
                placeholder="Để trống nếu chạy chung 1 server (khuyến nghị)"
              />
              <span className="hint">Chỉ điền khi backend chạy ở máy/cổng khác, ví dụ http://localhost:8787</span>
            </div>
          </div>

          {msg && (
            <div
              style={{
                marginTop: 14, padding: '10px 14px', borderRadius: 9, fontSize: 13.5,
                background: msg.ok ? 'var(--green-bg)' : 'var(--red-bg)',
                color: msg.ok ? 'var(--green)' : 'var(--red)',
              }}
            >
              {msg.text}
            </div>
          )}

          <div className="flex" style={{ marginTop: 16, flexWrap: 'wrap' }}>
            <button className="btn" onClick={refreshHealth}>Kiểm tra server</button>
            <button className="btn btn-primary" disabled={busy === 'test'} onClick={doTest}>
              {busy === 'test' ? 'Đang gửi...' : 'Gửi tin nhắn thử'}
            </button>
            <button className="btn btn-success" disabled={busy === 'run'} onClick={doRunNow}>
              {busy === 'run' ? 'Đang gửi...' : 'Gửi nhắc ngay'}
            </button>
          </div>

          {health && (
            <div className="t-muted" style={{ marginTop: 14, fontSize: 12.5 }}>
              {health.store && (
                <>Kho dữ liệu: <b>{health.store === 'kv' ? 'KV (đã kết nối)' : 'file (CHƯA có KV)'}</b> · </>
              )}
              Múi giờ: {health.timezone} · Giờ gửi: {health.sendTime || s.lark.sendTime} ·
              {' '}Số khoản đang đến hạn: <b>{health.dueCount}</b>
              {health.lastResult && <> · Lần gửi gần nhất: {health.lastResult.message}</>}
              {health.store === 'file' && health.kv?.relatedKeys?.length > 0 && (
                <> · Biến KV đang có: {health.kv.relatedKeys.join(', ')}</>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>Dữ liệu</h3></div>
        <div className="card-body">
          <p className="t-muted" style={{ marginBottom: 14 }}>
            Dữ liệu lưu cục bộ trên trình duyệt (localStorage) và được đồng bộ lên server để phục vụ nhắc tự động.
          </p>
          <div className="flex">
            <button className="btn" onClick={seedDemo}>Nạp dữ liệu mẫu</button>
            <button
              className="btn btn-danger"
              onClick={() => window.confirm('Xoá toàn bộ dữ liệu? Hành động không thể hoàn tác.') && clearAll()}
            >
              Xoá toàn bộ dữ liệu
            </button>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-head"><h3>Về phần mềm</h3></div>
        <div className="card-body t-muted">
          <p><b>Thu Phí Pro</b> — phần mềm quản lý &amp; nhắc lịch thanh toán cho khách hàng dùng dịch vụ theo tháng.</p>
          <p style={{ marginTop: 8 }}>Mã QR theo chuẩn VietQR / NAPAS 247. Nhắc tự động qua webhook Lark.</p>
        </div>
      </div>
    </>
  )
}
