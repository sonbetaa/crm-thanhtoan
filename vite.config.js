import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    proxy: {
      // Chuyển mọi gọi /api tới backend đang chạy ở cổng 8787.
      '/api': 'http://localhost:8787',
    },
  },
})
