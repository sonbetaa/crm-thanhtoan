import { useEffect, useRef } from 'react'
import QRCode from 'qrcode'

// Vẽ chuỗi VietQR thành mã QR trên canvas.
export default function QRCanvas({ value, size = 220 }) {
  const ref = useRef(null)

  useEffect(() => {
    if (!ref.current || !value) return
    QRCode.toCanvas(ref.current, value, {
      width: size,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    }).catch(() => {})
  }, [value, size])

  if (!value) return null
  return <canvas ref={ref} />
}
