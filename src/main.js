import { createApp } from 'vue'
import './style.css'
import App from './App.vue'

// 捕捉 PWA 更新後舊版 JS chunk 404 載入失敗，自動重新整理取得最新版
window.addEventListener('vite:preloadError', () => {
  window.location.reload()
})

createApp(App).mount('#app')
