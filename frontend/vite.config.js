import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Khi dev: FE chạy ở 5173, mọi request /api/* được chuyển sang Spring Boot ở 8080
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    allowedHosts: process.env.GUARDIAN_PREVIEW_HOST ? [process.env.GUARDIAN_PREVIEW_HOST] : [],
    proxy: {
      '/api': {
        target: process.env.GUARDIAN_API_PROXY || 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
})
