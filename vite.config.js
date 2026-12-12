import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * 每次构建给 sw.js 打一个唯一构建号。
 * sw.js 字节一变，浏览器就会更新 Service Worker → 新 SW 激活时清掉旧 SHELL 缓存，
 * 这样部署新版本后不会再拿「上一次的 index.html」去请求已经被删掉的哈希包（白屏）。
 */
function swBuildId() {
  const buildId = Date.now().toString(36)
  return {
    name: 'sw-build-id',
    apply: 'build',
    closeBundle() {
      const file = path.resolve('dist/sw.js')
      if (!fs.existsSync(file)) return
      const src = fs.readFileSync(file, 'utf8')
      fs.writeFileSync(file, src.replace(/__BUILD_ID__/g, buildId))
    }
  }
}

export default defineConfig({
  plugins: [react(), swBuildId()],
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