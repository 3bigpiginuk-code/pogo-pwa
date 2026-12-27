<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import {
  Calendar,
  Clock,
  Copy,
  Check,
  Swords,
  Sparkles,
  Plus,
  Trash2,
  X,
  RefreshCw
} from 'lucide-vue-next'

const CUSTOM_STORAGE_KEY = 'pogo-pwa-custom-events-v1'
const REMOTE_CACHE_KEY = 'pogo-pwa-remote-events-v1'
const TRANSLATION_CACHE_KEY = 'pogo-pwa-translation-cache-v1'
const REMOTE_EVENTS_URL = 'https://raw.githubusercontent.com/bigfoott/ScrapedDuck/data/events.json'

// 第一層：香港繁體中文常用活動名稱對照表（由長至短配對，避免誤替換）
const EVENT_TRANSLATIONS_HK = [
  ['Community Day Classic', '經典社群日'],
  ['Community Day', '社群日'],
  ['Spotlight Hour', '聚焦時刻'],
  ['Raid Hour', '團體戰約會'],
  ['Raid Day', '團體戰日'],
  ['Raid Battles', '團體戰輪替'],
  ['Five-Star Raids', '5 星團體戰'],
  ['5-Star Raids', '5 星團體戰'],
  ['Mega Raids', '超級團體戰'],
  ['Shadow Raids', '暗影團體戰'],
  ['Primal Raids', '原始團體戰'],
  ['Max Battles', '極巨對戰'],
  ['Max Monday', '極巨星期一'],
  ['Research Day', '田野調查日'],
  ['Hatch Day', '孵蛋日'],
  ['GO Battle League', 'GO 對戰聯盟'],
  ['GO Battle Weekend', 'GO 對戰週末'],
  ['GO Battle Day', 'GO 對戰日'],
  ['Special Research', '特殊調查'],
  ['Timed Research', '限時調查'],
  ['Collection Challenge', '收藏家挑戰'],
  ['PokéStop Showcases', '補給站選秀會'],
  ['Team GO Rocket', 'GO 火箭隊'],
  ['Pokémon GO Fest', 'Pokémon GO Fest'],
  ['Pokémon GO Tour', 'Pokémon GO Tour'],
  ['Season', '季節活動'],
  ['Event', '特別活動'],
  ['Featuring', '主角：'],
  ['Stardust', '星塵'],
  ['Candy', '糖果'],
  ['XP', 'XP'],
  ['Hatch Distance', '孵蛋距離']
]

// 翻譯快取（記憶體 + localStorage）
const translationCache = ref({})

function loadTranslationCache() {
  try {
    const raw = localStorage.getItem(TRANSLATION_CACHE_KEY)
    if (raw) translationCache.value = JSON.parse(raw)
  } catch {
    translationCache.value = {}
  }
}

function saveTranslationCache() {
  try {
    localStorage.setItem(TRANSLATION_CACHE_KEY, JSON.stringify(translationCache.value))
  } catch {
    // 忽略儲存空間限制
  }
}

function applyHKDictionary(rawText) {
  if (!rawText || typeof rawText !== 'string') return ''
  let text = rawText
  for (const [en, zh] of EVENT_TRANSLATIONS_HK) {
    const regex = new RegExp(en, 'gi')
    text = text.replace(regex, zh)
  }
  return text.trim()
}

// 判斷文字是否仲包含明顯英文單字（超過 3 個連續英文字母）
function needsAutoTranslate(text) {
  if (!text) return false
  // 排除品牌固定英文詞
  const cleaned = text
    .replace(/Pokémon GO Fest/gi, '')
    .replace(/Pokémon GO Tour/gi, '')
    .replace(/Pokémon GO/gi, '')
    .replace(/LeekDuck/gi, '')
  return /[a-zA-Z]{4,}/.test(cleaned)
}

// 第二層：背景呼叫免費 MyMemory API 自動翻譯並快取
async function fetchAutoTranslation(rawText) {
  const key = rawText.trim()
  if (!key) return ''
  if (translationCache.value[key]) return translationCache.value[key]

  const dictResult = applyHKDictionary(key)
  if (!needsAutoTranslate(dictResult)) {
    translationCache.value[key] = dictResult
    saveTranslationCache()
    return dictResult
  }

  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(key)}&langpair=en|zh-TW`
    const res = await fetch(url)
    if (!res.ok) return dictResult
    const json = await res.json()
    const translated = json?.responseData?.translatedText
    if (translated && typeof translated === 'string' && !translated.includes('MYMEMORY WARNING')) {
      // 再跑一次香港詞彙微調
      const polished = applyHKDictionary(translated)
      translationCache.value[key] = polished
      saveTranslationCache()
      return polished
    }
  } catch {
    // 離線或超額時靜默回退至香港字典
  }
  return dictResult
}

function getDisplayTitle(rawTitle) {
  if (!rawTitle) return ''
  if (translationCache.value[rawTitle.trim()]) {
    return translationCache.value[rawTitle.trim()]
  }
  return applyHKDictionary(rawTitle)
}

// 預設後備範例活動（僅在未有快取且初次離線時顯示）
const FALLBACK_EVENTS = [
  {
    id: 'evt-comm-day',
    title: '社群日（離線範例）',
    category: 'event',
    startTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(),
    endTime: new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString(),
    bonuses: ['捕捉星塵 3 倍', '糖果加倍', '進化取得限定招式'],
    searchString: '異色,4*,3*&年齡0',
    note: '目前未能連線至活動 JSON，連線後可按右上角「更新」同步最新活動。'
  },
  {
    id: 'evt-raid-5star',
    title: '5 星團體戰（離線範例）',
    category: 'raid',
    startTime: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    endTime: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
    bonuses: ['5 星團戰頭目', '有機會遇見異色', '週三 18:00 團體戰約會'],
    searchString: '傳說的寶可夢&年齡0-7',
    note: '可搭配「屬性相剋」分頁查詢雙剋打手。'
  }
]

// 常用一鍵複製搜尋字串
const QUICK_SEARCH_STRINGS = [
  {
    id: 'clean-trash',
    label: '清理背包（安全刪除）',
    desc: '0~2星且排除異色/神獸/暗影/亮晶晶/4*',
    query: '0*,1*,2*&!異色&!傳說的寶可夢&!幻之寶可夢&!究極異獸&!暗影&!亮晶晶&!4*'
  },
  {
    id: 'pvp-candidates',
    label: 'PvP 潛力篩選',
    desc: '低攻擊、高防禦與體力（超級/高級聯盟）',
    query: '0-1攻擊&3-4防禦&3-4HP'
  },
  {
    id: 'perfect-shiny',
    label: '4* 與異色',
    desc: '快速檢視高價值寶可夢',
    query: '4*,異色'
  },
  {
    id: 'lucky-trade',
    label: '今日捕捉 / 可交換',
    desc: '適合跟朋友互換拼亮晶晶或 XL 糖果',
    query: '年齡0&!異色&!傳說的寶可夢&!4*'
  }
]

const nowMs = ref(Date.now())
let timerId = null

const activeFilter = ref('all') // 'all' | 'live' | 'upcoming' | 'raid'
const copiedId = ref(null)
const showAddForm = ref(false)
const customEvents = ref([])
const remoteEvents = ref([])
const isSyncing = ref(false)
const syncStatus = ref('idle') // 'idle' | 'ok' | 'cache' | 'error'
const lastSyncedAt = ref('')

// 新增活動表單
const newEvent = ref({
  title: '',
  category: 'event',
  startTime: '',
  endTime: '',
  searchString: '',
  note: ''
})

// 自動偵測手機本地時區
const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone

const timeFormatter = new Intl.DateTimeFormat('zh-HK', {
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
})

function loadCustomEvents() {
  try {
    const raw = localStorage.getItem(CUSTOM_STORAGE_KEY)
    if (raw) customEvents.value = JSON.parse(raw)
  } catch {
    customEvents.value = []
  }
}

function saveCustomEvents() {
  try {
    localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(customEvents.value))
  } catch {
    // 忽略儲存限制錯誤
  }
}

function loadRemoteCache() {
  try {
    const raw = localStorage.getItem(REMOTE_CACHE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed.events) && parsed.events.length > 0) {
        remoteEvents.value = parsed.events
        lastSyncedAt.value = parsed.updatedAt || ''
        syncStatus.value = 'cache'
      }
    }
  } catch {
    // 忽略讀取錯誤
  }
}

function saveRemoteCache(events) {
  try {
    const updatedAt = new Date().toISOString()
    localStorage.setItem(
      REMOTE_CACHE_KEY,
      JSON.stringify({ updatedAt, events })
    )
    lastSyncedAt.value = updatedAt
  } catch {
    // 忽略寫入錯誤
  }
}

function normalizeRemoteEvent(raw, idx) {
  const originalName = raw.name || raw.title || 'Pokémon GO 活動'
  const translatedTitle = getDisplayTitle(originalName)
  const eventType = String(raw.eventType || '').toLowerCase()
  const isRaid =
    eventType.includes('raid') ||
    originalName.toLowerCase().includes('raid') ||
    originalName.toLowerCase().includes('max ')

  const rawBonuses = []
  if (raw.heading && raw.heading !== originalName) {
    rawBonuses.push(raw.heading)
  }
  if (raw.extraData?.communityday?.bonuses) {
    raw.extraData.communityday.bonuses.forEach((b) => {
      if (b?.text) rawBonuses.push(b.text)
    })
  }

  return {
    id: `remote-${raw.eventID || idx}`,
    isRemote: true,
    rawTitle: originalName,
    title: translatedTitle,
    originalTitle: translatedTitle !== originalName ? originalName : '',
    category: isRaid ? 'raid' : 'event',
    startTime: raw.start || new Date().toISOString(),
    endTime: raw.end || new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
    rawBonuses: rawBonuses.slice(0, 4),
    bonuses: rawBonuses.slice(0, 4).map((b) => getDisplayTitle(b)),
    searchString: isRaid ? '傳說的寶可夢&年齡0-7' : '異色,4*,3*&年齡0',
    note: raw.link ? '詳情來源：LeekDuck' : ''
  }
}

// 背景逐筆補齊未快取嘅自動翻譯（不阻塞畫面顯示）
async function hydrateTranslationsInBackground() {
  const targets = remoteEvents.value.filter(
    (evt) => evt.endMs > nowMs.value - 24 * 60 * 60 * 1000
  )
  // 限制最多前 12 個近期活動呼叫免費 API，避免超過配額
  const batch = targets.slice(0, 12)
  let changed = false

  for (const evt of batch) {
    if (evt.rawTitle && !translationCache.value[evt.rawTitle.trim()]) {
      const zh = await fetchAutoTranslation(evt.rawTitle)
      if (zh && zh !== evt.title) {
        evt.title = zh
        evt.originalTitle = zh !== evt.rawTitle ? evt.rawTitle : ''
        changed = true
      }
    }
    if (Array.isArray(evt.rawBonuses)) {
      const nextBonuses = []
      let bChanged = false
      for (const b of evt.rawBonuses) {
        const zhB = translationCache.value[b.trim()]
          ? translationCache.value[b.trim()]
          : await fetchAutoTranslation(b)
        if (zhB !== b) bChanged = true
        nextBonuses.push(zhB || b)
      }
      if (bChanged) {
        evt.bonuses = nextBonuses
        changed = true
      }
    }
  }

  if (changed) {
    saveRemoteCache(remoteEvents.value)
  }
}

async function fetchRemoteEvents() {
  if (isSyncing.value) return
  isSyncing.value = true
  try {
    const res = await fetch(`${REMOTE_EVENTS_URL}?t=${Date.now()}`, {
      cache: 'no-store'
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    if (!Array.isArray(data)) throw new Error('Invalid JSON')

    const valid = data
      .filter((item) => item.start && item.end)
      .map((item, idx) => normalizeRemoteEvent(item, idx))

    if (valid.length > 0) {
      remoteEvents.value = valid
      saveRemoteCache(valid)
      syncStatus.value = 'ok'
      // 畫面先即時顯示香港字典結果，背景自動補齊 API 翻譯
      hydrateTranslationsInBackground()
    } else {
      syncStatus.value = remoteEvents.value.length ? 'cache' : 'error'
    }
  } catch {
    syncStatus.value = remoteEvents.value.length ? 'cache' : 'error'
  } finally {
    isSyncing.value = false
  }
}

const syncLabel = computed(() => {
  if (isSyncing.value) return '同步中…'
  if (syncStatus.value === 'ok') return '已同步最新活動'
  if (syncStatus.value === 'cache') return '離線快取'
  if (syncStatus.value === 'error') return '連線失敗（顯示範例）'
  return '準備同步'
})

const allEvents = computed(() => {
  const sourceEvents = remoteEvents.value.length > 0 ? remoteEvents.value : FALLBACK_EVENTS
  return [...customEvents.value, ...sourceEvents]
    .map((evt) => {
      const startMs = new Date(evt.startTime).getTime()
      const endMs = new Date(evt.endTime).getTime()
      let status = 'upcoming'
      if (nowMs.value >= startMs && nowMs.value < endMs) {
        status = 'live'
      } else if (nowMs.value >= endMs) {
        status = 'ended'
      }
      return {
        ...evt,
        startMs,
        endMs,
        status
      }
    })
    .filter((evt) => {
      if (evt.isCustom) return true
      return evt.endMs > nowMs.value - 24 * 60 * 60 * 1000
    })
    .sort((a, b) => {
      const order = { live: 0, upcoming: 1, ended: 2 }
      if (order[a.status] !== order[b.status]) return order[a.status] - order[b.status]
      return a.startMs - b.startMs
    })
})

const filteredEvents = computed(() => {
  if (activeFilter.value === 'all') return allEvents.value
  if (activeFilter.value === 'raid') return allEvents.value.filter((e) => e.category === 'raid')
  return allEvents.value.filter((e) => e.status === activeFilter.value)
})

function formatDateRange(startMs, endMs) {
  return `${timeFormatter.format(startMs)} – ${timeFormatter.format(endMs)}`
}

function formatCountdown(targetMs) {
  const diff = Math.max(0, targetMs - nowMs.value)
  const totalSec = Math.floor(diff / 1000)
  const days = Math.floor(totalSec / 86400)
  const hours = Math.floor((totalSec % 86400) / 3600)
  const mins = Math.floor((totalSec % 3600) / 60)
  const secs = totalSec % 60
  if (days > 0) return `${days}天 ${hours}小時 ${mins}分`
  if (hours > 0) return `${hours}小時 ${mins}分 ${secs}秒`
  return `${mins}分 ${secs}秒`
}

async function copyText(id, text) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
  }
  copiedId.value = id
  setTimeout(() => {
    if (copiedId.value === id) copiedId.value = null
  }, 1800)
}

function submitCustomEvent() {
  if (!newEvent.value.title.trim() || !newEvent.value.startTime || !newEvent.value.endTime) return
  customEvents.value.unshift({
    id: `custom-${Date.now()}`,
    isCustom: true,
    title: newEvent.value.title.trim(),
    category: newEvent.value.category,
    startTime: new Date(newEvent.value.startTime).toISOString(),
    endTime: new Date(newEvent.value.endTime).toISOString(),
    bonuses: [],
    searchString: newEvent.value.searchString.trim(),
    note: newEvent.value.note.trim()
  })
  saveCustomEvents()
  newEvent.value = { title: '', category: 'event', startTime: '', endTime: '', searchString: '', note: '' }
  showAddForm.value = false
}

function deleteCustomEvent(id) {
  customEvents.value = customEvents.value.filter((e) => e.id !== id)
  saveCustomEvents()
}

onMounted(() => {
  loadTranslationCache()
  loadCustomEvents()
  loadRemoteCache()
  fetchRemoteEvents()
  timerId = setInterval(() => {
    nowMs.value = Date.now()
  }, 1000)
})

onBeforeUnmount(() => {
  if (timerId) clearInterval(timerId)
})
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-4 px-3 pb-24 pt-2">
    <!-- 時區、同步狀態與操作按鈕 -->
    <div class="flex flex-col gap-2 rounded-2xl border border-slate-800 bg-slate-900/70 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div class="space-y-0.5 text-xs text-slate-300">
        <div class="flex items-center gap-2">
          <Clock class="h-4 w-4 shrink-0 text-emerald-400" />
          <span>本地時區：<strong class="text-white">{{ localTimeZone }}</strong></span>
        </div>
        <p class="pl-6 text-[10px] text-slate-400">
          {{ syncLabel }}
          <span v-if="lastSyncedAt"> · 上次：{{ timeFormatter.format(new Date(lastSyncedAt).getTime()) }}</span>
        </p>
      </div>

      <div class="flex items-center gap-1.5 self-end sm:self-auto">
        <button
          type="button"
          :disabled="isSyncing"
          @click="fetchRemoteEvents"
          class="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 transition active:scale-95 hover:bg-slate-700 disabled:opacity-60"
        >
          <RefreshCw :class="isSyncing ? 'animate-spin' : ''" class="h-3.5 w-3.5" />
          <span>更新</span>
        </button>

        <button
          type="button"
          @click="showAddForm = !showAddForm"
          class="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-bold text-emerald-300 transition active:scale-95 hover:bg-emerald-500/25"
        >
          <X v-if="showAddForm" class="h-3.5 w-3.5" />
          <Plus v-else class="h-3.5 w-3.5" />
          <span>{{ showAddForm ? '取消' : '新增活動' }}</span>
        </button>
      </div>
    </div>

    <!-- 新增自訂活動表單 -->
    <form
      v-if="showAddForm"
      @submit.prevent="submitCustomEvent"
      class="space-y-3 rounded-2xl border border-emerald-500/30 bg-slate-900 p-4"
    >
      <h3 class="text-sm font-bold text-white">新增自訂活動 / 團戰提醒</h3>
      <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <input
          v-model="newEvent.title"
          required
          placeholder="活動名稱（例如：週末團體戰）"
          class="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
        />
        <select
          v-model="newEvent.category"
          class="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
        >
          <option value="event">一般活動</option>
          <option value="raid">團戰輪替</option>
        </select>
        <label class="space-y-1 text-[10px] text-slate-400">
          開始時間
          <input
            v-model="newEvent.startTime"
            type="datetime-local"
            required
            class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
          />
        </label>
        <label class="space-y-1 text-[10px] text-slate-400">
          結束時間
          <input
            v-model="newEvent.endTime"
            type="datetime-local"
            required
            class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
          />
        </label>
      </div>
      <input
        v-model="newEvent.searchString"
        placeholder="專屬搜尋字串（選填，例如：異色,4*）"
        class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
      />
      <input
        v-model="newEvent.note"
        placeholder="備註（選填）"
        class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
      />
      <button
        type="submit"
        class="w-full rounded-xl bg-emerald-500 py-2 text-xs font-bold text-slate-950 transition active:scale-[0.99] hover:bg-emerald-400"
      >
        儲存至本地裝置
      </button>
    </form>

    <!-- 篩選分頁 -->
    <div class="grid grid-cols-4 gap-1.5 rounded-2xl border border-slate-800 bg-slate-900/60 p-1">
      <button
        v-for="f in [
          { key: 'all', label: '全部' },
          { key: 'live', label: '進行中' },
          { key: 'upcoming', label: '即將開始' },
          { key: 'raid', label: '團戰' }
        ]"
        :key="f.key"
        type="button"
        @click="activeFilter = f.key"
        :class="activeFilter === f.key
          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
          : 'border-transparent text-slate-400 hover:text-slate-200'"
        class="rounded-xl border py-1.5 text-xs font-bold transition"
      >
        {{ f.label }}
      </button>
    </div>

    <!-- 活動列表 -->
    <section class="space-y-3">
      <div
        v-if="filteredEvents.length === 0"
        class="rounded-2xl border border-slate-800 bg-slate-900/50 py-8 text-center text-xs text-slate-400"
      >
        目前此分類沒有活動
      </div>

      <article
        v-for="evt in filteredEvents"
        :key="evt.id"
        class="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5 shadow-sm"
      >
        <div class="flex items-start justify-between gap-2.5">
          <div class="flex min-w-0 items-start gap-2">
            <div
              :class="evt.category === 'raid'
                ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                : 'bg-sky-500/15 text-sky-400 border-sky-500/30'"
              class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border"
            >
              <Swords v-if="evt.category === 'raid'" class="h-3.5 w-3.5" />
              <Calendar v-else class="h-3.5 w-3.5" />
            </div>
            <div class="min-w-0">
              <h3 class="text-sm font-bold leading-snug text-white break-words">{{ evt.title }}</h3>
              <p v-if="evt.originalTitle" class="truncate text-[10px] text-slate-500">
                {{ evt.originalTitle }}
              </p>
              <p class="mt-0.5 text-[11px] text-slate-400">
                {{ formatDateRange(evt.startMs, evt.endMs) }}
              </p>
            </div>
          </div>

          <div class="flex shrink-0 items-center gap-1.5">
            <span
              v-if="evt.status === 'live'"
              class="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300"
            >
              <span class="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-emerald-400" />
              剩 {{ formatCountdown(evt.endMs) }}
            </span>
            <span
              v-else-if="evt.status === 'upcoming'"
              class="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-sky-500/35 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold text-sky-300"
            >
              {{ formatCountdown(evt.startMs) }} 後
            </span>
            <span
              v-else
              class="shrink-0 whitespace-nowrap rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-[10px] font-medium text-slate-400"
            >
              已結束
            </span>

            <button
              v-if="evt.isCustom"
              type="button"
              @click="deleteCustomEvent(evt.id)"
              class="shrink-0 rounded-lg p-1 text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-400"
              title="刪除此活動"
            >
              <Trash2 class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div v-if="evt.bonuses && evt.bonuses.length" class="flex flex-wrap gap-1.5">
          <span
            v-for="b in evt.bonuses"
            :key="b"
            class="inline-flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-950/60 px-2 py-0.5 text-[10px] text-slate-300"
          >
            <Sparkles class="h-2.5 w-2.5 shrink-0 text-amber-400" />
            {{ b }}
          </span>
        </div>

        <p v-if="evt.note" class="text-[11px] leading-relaxed text-slate-400">
          {{ evt.note }}
        </p>

        <!-- 活動專屬搜尋字串一鍵複製 -->
        <div
          v-if="evt.searchString"
          class="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-2.5 py-2"
        >
          <code class="truncate text-[11px] text-sky-300">{{ evt.searchString }}</code>
          <button
            type="button"
            @click="copyText(evt.id, evt.searchString)"
            :class="copiedId === evt.id
              ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
              : 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'"
            class="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[10px] font-bold transition active:scale-95"
          >
            <Check v-if="copiedId === evt.id" class="h-3 w-3" />
            <Copy v-else class="h-3 w-3" />
            <span>{{ copiedId === evt.id ? '已複製' : '複製' }}</span>
          </button>
        </div>
      </article>
    </section>

    <!-- 常用搜尋字串速查區 -->
    <section class="space-y-2.5 pt-2">
      <h2 class="px-1 text-xs font-bold tracking-wide text-slate-300">常用搜尋字串（一鍵複製）</h2>
      <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <div
          v-for="item in QUICK_SEARCH_STRINGS"
          :key="item.id"
          class="flex flex-col justify-between gap-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-3"
        >
          <div>
            <div class="flex items-center justify-between gap-2">
              <h3 class="text-xs font-bold text-white">{{ item.label }}</h3>
              <button
                type="button"
                @click="copyText(item.id, item.query)"
                :class="copiedId === item.id
                  ? 'border-emerald-500/40 bg-emerald-500/20 text-emerald-300'
                  : 'border-sky-500/35 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'"
                class="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-0.5 text-[10px] font-bold transition active:scale-95"
              >
                <Check v-if="copiedId === item.id" class="h-3 w-3" />
                <Copy v-else class="h-3 w-3" />
                <span>{{ copiedId === item.id ? '已複製' : '複製' }}</span>
              </button>
            </div>
            <p class="mt-0.5 text-[10px] text-slate-400">{{ item.desc }}</p>
          </div>
          <code class="block truncate rounded-lg bg-slate-950 px-2 py-1 text-[10px] text-slate-300">
            {{ item.query }}
          </code>
        </div>
      </div>
    </section>
  </div>
</template>
