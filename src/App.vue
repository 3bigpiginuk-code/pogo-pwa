<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import { Calculator, Shield, Wifi, WifiOff, Download } from 'lucide-vue-next'
import IvCalculator from './components/IvCalculator.vue'
import TypeChart from './components/TypeChart.vue'

// 分頁設定（未來新增圖鑑或巢穴分頁可直接在此擴充）
const TABS = [
  {
    key: 'iv',
    label: 'IV 試算',
    icon: Calculator,
    activeClass: 'text-sky-400',
    indicatorClass: 'bg-sky-400'
  },
  {
    key: 'type',
    label: '屬性相剋',
    icon: Shield,
    activeClass: 'text-amber-400',
    indicatorClass: 'bg-amber-400'
  }
]

const activeTab = ref('iv')
const typeChartRef = ref(null)

// 網路連線狀態（PWA 離線指示）
const isOnline = ref(typeof navigator !== 'undefined' ? navigator.onLine : true)

// PWA 安裝提示狀態
const deferredInstallPrompt = ref(null)
const canInstallPwa = ref(false)

function updateOnlineStatus() {
  isOnline.value = navigator.onLine
}

function handleBeforeInstallPrompt(event) {
  event.preventDefault()
  deferredInstallPrompt.value = event
  canInstallPwa.value = true
}

function handleAppInstalled() {
  deferredInstallPrompt.value = null
  canInstallPwa.value = false
}

async function promptInstallPwa() {
  if (!deferredInstallPrompt.value) return
  deferredInstallPrompt.value.prompt()
  const { outcome } = await deferredInstallPrompt.value.userChoice
  if (outcome === 'accepted') {
    canInstallPwa.value = false
  }
  deferredInstallPrompt.value = null
}

function switchTab(tabKey) {
  if (activeTab.value === tabKey) return
  activeTab.value = tabKey
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

onMounted(() => {
  window.addEventListener('online', updateOnlineStatus)
  window.addEventListener('offline', updateOnlineStatus)
  window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
  window.addEventListener('appinstalled', handleAppInstalled)
})

onBeforeUnmount(() => {
  window.removeEventListener('online', updateOnlineStatus)
  window.removeEventListener('offline', updateOnlineStatus)
  window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt)
  window.removeEventListener('appinstalled', handleAppInstalled)
})
</script>

<template>
  <div class="min-h-screen bg-slate-950 text-slate-100 antialiased">
    <!-- 頂部固定狀態列 -->
    <header
      class="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md"
    >
      <div class="mx-auto flex h-14 max-w-2xl items-center justify-between px-3">
        <div class="flex items-center gap-2.5">
          <div
            class="flex h-8 w-8 items-center justify-center rounded-xl border border-sky-500/30 bg-gradient-to-br from-sky-500/20 to-indigo-500/20 text-sky-400 shadow-inner"
          >
            <Calculator v-if="activeTab === 'iv'" class="h-4 w-4" />
            <Shield v-else class="h-4 w-4 text-amber-400" />
          </div>
          <div>
            <h1 class="text-sm font-bold leading-none tracking-tight text-white">
              PoGO 隨身助手
            </h1>
            <p class="mt-0.5 text-[10px] text-slate-400">
              {{ activeTab === 'iv' ? 'IV / CP 試算・PvP 排名' : '18 屬性相剋・雙招打擊面' }}
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <!-- PWA 安裝按鈕（支援瀏覽器才顯示） -->
          <button
            v-if="canInstallPwa"
            type="button"
            @click="promptInstallPwa"
            class="inline-flex items-center gap-1 rounded-full border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[10px] font-bold text-sky-300 transition active:scale-95 hover:bg-sky-500/25"
          >
            <Download class="h-3 w-3" />
            <span>安裝</span>
          </button>

          <!-- 離線 / 連線狀態徽章 -->
          <span
            :class="isOnline
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-amber-500/35 bg-amber-500/15 text-amber-300'"
            class="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-medium"
            :title="isOnline ? '目前已連線' : '目前為離線模式，核心功能仍可使用'"
          >
            <Wifi v-if="isOnline" class="h-3 w-3" />
            <WifiOff v-else class="h-3 w-3" />
            <span>{{ isOnline ? '離線就緒' : '離線中' }}</span>
          </span>
        </div>
      </div>
    </header>

    <!-- 主內容區（使用 KeepAlive 保留各分頁查詢狀態） -->
    <main class="pt-1">
      <KeepAlive>
        <IvCalculator v-if="activeTab === 'iv'" key="iv" />
        <TypeChart v-else-if="activeTab === 'type'" ref="typeChartRef" key="type" />
      </KeepAlive>
    </main>

    <!-- 底部固定導覽列（支援 iOS safe-area） -->
    <nav
      aria-label="主功能導覽"
      class="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-800/90 bg-slate-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
    >
      <div class="mx-auto grid h-16 max-w-2xl grid-cols-2">
        <button
          v-for="tab in TABS"
          :key="tab.key"
          type="button"
          :aria-current="activeTab === tab.key ? 'page' : undefined"
          @click="switchTab(tab.key)"
          :class="activeTab === tab.key
            ? tab.activeClass
            : 'text-slate-400 hover:text-slate-200'"
          class="relative flex flex-col items-center justify-center gap-1 transition active:scale-95"
        >
          <!-- 頂部作用中指示條 -->
          <span
            v-if="activeTab === tab.key"
            :class="tab.indicatorClass"
            class="absolute top-0 h-0.5 w-12 rounded-full"
          />
          <component :is="tab.icon" class="h-5 w-5" />
          <span class="text-[11px] font-bold tracking-wide">{{ tab.label }}</span>
        </button>
      </div>
    </nav>
  </div>
</template>
