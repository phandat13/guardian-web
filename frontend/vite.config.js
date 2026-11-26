import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Khi dev: FE chạy ở 5173, mọi request /api/* được chuyển sang Spring Boot ở 8080
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8080',
    },
  },
})
