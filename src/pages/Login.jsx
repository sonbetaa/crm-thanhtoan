import { useEffect, useState } from 'react'
import { useApp } from '../lib/context.jsx'
import { authStatus, login, setupAdmin } from '../lib/api.js'

export default function Login() {
  const { data, setSession } = useApp()
  const s = data.settings

  const [mode, setMode] = useState('login') // 'login' | 'setup'
  const [status, setStatus] = useState(null)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  useEffect(() => {
    authStatus(s).then((st) => {
      setStatus(st)
      if (st?.setupRequired) setMode('setup')
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const submit = async (e) => {
    e.preventDefault()
    setErr(''); setBusy(true)
    try {
      const r = mode === 'setup'
        ? await setupAdmin(s, username, password)
        : await login(s, username, password)
      if (r?.ok && r.token) setSession(r.token)
      else setErr(r?.message || 'Không kết nối được server.')
    } catch {
      setErr('Không kết nối được server. Hãy chắc chắn backend đang chạy.')
    }
    setBusy(false)
  }

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="login-brand">
          <div className="logo">TP</div>
          <div>
            <h1>Thu Phí Pro</h1>
            <p>Quản lý &amp; nhắc lịch thanh toán</p>
          </div>
        </div>

        <h2 className="login-title">
          {mode === 'setup' ? 'Tạo tài khoản quản trị' : 'Đăng nhập'}
        </h2>
        {mode === 'setup' && (
          <p className="login-hint">Lần đầu sử dụng — hãy đặt tài khoản và mật khẩu quản trị.</p>
        )}

        <div className="field">
          <label>Tài khoản</label>
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus autoComplete="username" />
        </div>
        <div className="field">
          <label>Mật khẩu</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'setup' ? 'new-password' : 'current-password'} />
          {mode === 'setup' && <span className="hint">Tối thiểu 6 ký tự.</span>}
        </div>

        {err && <div className="login-err">{err}</div>}

        <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={busy}>
          {busy ? 'Đang xử lý...' : mode === 'setup' ? 'Tạo & đăng nhập' : 'Đăng nhập'}
        </button>

        {status && !status.setupRequired && mode === 'setup' && (
          <button type="button" className="btn btn-ghost" style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}
            onClick={() => setMode('login')}>Đã có tài khoản? Đăng nhập</button>
        )}
      </form>
    </div>
  )
}
