import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: '/physics-lab/',

  build: {
    /* 微信内置浏览器/X5、旧版 Android WebView 的语法支持偏老，
       target 抬高会让整页 SyntaxError（表现为白屏）。压到 chrome70 更保险 */
    target: ['chrome70', 'safari13'],
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        advancedChunks: {
          groups: [
            { name: 'lab-core', test: /src[\\/]lab[\\/](renderers|instruments|ui|core|utils)[\\/]/ }
          ]
        },
        manualChunks(id) {
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom') || id.includes('node_modules/scheduler') || id.includes('node_modules/zustand') || id.includes('node_modules/framer-motion')) {
            return 'vendor'
          }
          if (id.includes('node_modules/recharts') || id.includes('node_modules/d3') || id.includes('node_modules/victory')) {
            return 'charts'
          }
        }
      }
    }
  }
})



