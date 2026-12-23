<script setup>
import { ref, computed, onMounted } from 'vue'
import {
  Sparkles,
  Search,
  Download,
  Upload,
  Plus,
  Trash2,
  X,
  Check,
  RotateCcw
} from 'lucide-vue-next'

const STORAGE_KEY = 'pogo-pwa-shiny-dex-v1'

// 預設熱門追蹤清單（涵蓋御三家、傳說與高人氣色違）
const DEFAULT_POKEMON = [
  { dex: 1, name: '妙蛙種子', gen: 1 },
  { dex: 4, name: '小火龍', gen: 1 },
  { dex: 7, name: '傑尼龜', gen: 1 },
  { dex: 25, name: '皮卡丘', gen: 1 },
  { dex: 94, name: '耿鬼', gen: 1 },
  { dex: 130, name: '暴鯉龍', gen: 1 },
  { dex: 133, name: '伊布', gen: 1 },
  { dex: 149, name: '快龍', gen: 1 },
  { dex: 150, name: '超夢', gen: 1 },
  { dex: 248, name: '班基拉斯', gen: 2 },
  { dex: 249, name: '洛奇亞', gen: 2 },
  { dex: 250, name: '鳳王', gen: 2 },
  { dex: 282, name: '沙奈朵', gen: 3 },
  { dex: 376, name: '巨金怪', gen: 3 },
  { dex: 384, name: '烈空坐', gen: 3 },
  { dex: 445, name: '烈咬陸鯊', gen: 4 },
  { dex: 448, name: '路卡利歐', gen: 4 },
  { dex: 483, name: '帝牙盧卡', gen: 4 },
  { dex: 484, name: '帕路奇亞', gen: 4 },
  { dex: 487, name: '騎拉帝納', gen: 4 }
]

// 追蹤標籤定義
const TRACK_TAGS = [
  { key: 'normal', label: '一般', activeClass: 'border-slate-400/50 bg-slate-500/25 text-white' },
  { key: 'shiny', label: '色違', activeClass: 'border-amber-400/60 bg-amber-500/25 text-amber-300' },
  { key: 'lucky', label: '亮晶晶', activeClass: 'border-yellow-400/60 bg-yellow-500/20 text-yellow-200' },
  { key: 'shadow', label: '暗影', activeClass: 'border-purple-400/60 bg-purple-500/25 text-purple-300' },
  { key: 'costume', label: '服裝', activeClass: 'border-pink-400/60 bg-pink-500/25 text-pink-300' }
]

const searchQuery = ref('')
const activeFilter = ref('all') // 'all' | 'shiny' | 'lucky' | 'shadow' | 'costume' | 'missing_shiny'
const showAddForm = ref(false)
const showBackupModal = ref(false)
const backupText = ref('')
const statusMessage = ref('')

// records: { [dexNumber]: { normal, shiny, lucky, shadow, costume } }
const records = ref({})
const customPokemon = ref([])

const newEntry = ref({
  dex: '',
  name: ''
})

function emptyFlags() {
  return { normal: false, shiny: false, lucky: false, shadow: false, costume: false }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    if (parsed.records && typeof parsed.records === 'object') {
      records.value = parsed.records
    }
    if (Array.isArray(parsed.customPokemon)) {
      customPokemon.value = parsed.customPokemon
    }
  } catch {
    records.value = {}
    customPokemon.value = []
  }
}

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        records: records.value,
        customPokemon: customPokemon.value
      })
    )
  } catch {
    // 忽略儲存容量限制
  }
}

function getFlags(dex) {
  return records.value[dex] || emptyFlags()
}

function toggleFlag(dex, key) {
  const current = { ...emptyFlags(), ...records.value[dex] }
  current[key] = !current[key]
  records.value = {
    ...records.value,
    [dex]: current
  }
  saveState()
}

function showToast(msg) {
  statusMessage.value = msg
  setTimeout(() => {
    if (statusMessage.value === msg) statusMessage.value = ''
  }, 2200)
}

const allPokemon = computed(() => {
  const map = new Map()
  for (const p of DEFAULT_POKEMON) {
    map.set(p.dex, p)
  }
  for (const p of customPokemon.value) {
    map.set(p.dex, p)
  }
  return Array.from(map.values()).sort((a, b) => a.dex - b.dex)
})

const stats = computed(() => {
  const total = allPokemon.value.length
  let normal = 0
  let shiny = 0
  let lucky = 0
  let shadow = 0
  let costume = 0
  for (const p of allPokemon.value) {
    const f = getFlags(p.dex)
    if (f.normal) normal++
    if (f.shiny) shiny++
    if (f.lucky) lucky++
    if (f.shadow) shadow++
    if (f.costume) costume++
  }
  return { total, normal, shiny, lucky, shadow, costume }
})

const filteredPokemon = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  return allPokemon.value.filter((p) => {
    const matchesSearch =
      !q || p.name.toLowerCase().includes(q) || String(p.dex).includes(q)
    if (!matchesSearch) return false
    const f = getFlags(p.dex)
    if (activeFilter.value === 'all') return true
    if (activeFilter.value === 'missing_shiny') return !f.shiny
    return Boolean(f[activeFilter.value])
  })
})

function addCustomPokemon() {
  const dexNum = Number(newEntry.value.dex)
  const name = newEntry.value.name.trim()
  if (!dexNum || dexNum < 1 || !name) return
  const exists = customPokemon.value.some((p) => p.dex === dexNum)
  if (exists) {
    customPokemon.value = customPokemon.value.map((p) =>
      p.dex === dexNum ? { dex: dexNum, name, custom: true } : p
    )
  } else {
    customPokemon.value.push({ dex: dexNum, name, custom: true })
  }
  saveState()
  newEntry.value = { dex: '', name: '' }
  showAddForm.value = false
  showToast(`已加入 #${dexNum} ${name}`)
}

function removeCustomPokemon(dex) {
  customPokemon.value = customPokemon.value.filter((p) => p.dex !== dex)
  saveState()
  showToast(`已移除自訂圖鑑 #${dex}`)
}

function openExport() {
  backupText.value = JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      records: records.value,
      customPokemon: customPokemon.value
    },
    null,
    2
  )
  showBackupModal.value = true
}

async function copyBackup() {
  try {
    await navigator.clipboard.writeText(backupText.value)
  } catch {
    const ta = document.createElement('textarea')
    ta.value = backupText.value
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
  }
  showToast('已複製備份 JSON')
}

function importBackup() {
  try {
    const parsed = JSON.parse(backupText.value)
    if (!parsed || typeof parsed !== 'object' || !parsed.records) {
      showToast('格式錯誤：找不到 records 欄位')
      return
    }
    records.value = parsed.records
    if (Array.isArray(parsed.customPokemon)) {
      customPokemon.value = parsed.customPokemon
    }
    saveState()
    showBackupModal.value = false
    showToast('已成功還原圖鑑進度')
  } catch {
    showToast('JSON 解析失敗，請檢查內容')
  }
}

function clearAllProgress() {
  if (!confirm('確定要清除所有圖鑑勾選紀錄嗎？此動作無法復原（建議先匯出備份）。')) return
  records.value = {}
  saveState()
  showToast('已清除勾選紀錄')
}

onMounted(() => {
  loadState()
})
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-4 px-3 pb-24 pt-2">
    <!-- 提示訊息 -->
    <div
      v-if="statusMessage"
      class="fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-full border border-amber-500/40 bg-slate-900/95 px-4 py-1.5 text-xs font-bold text-amber-300 shadow-lg backdrop-blur"
    >
      {{ statusMessage }}
    </div>

    <!-- 進度統計與操作列 -->
    <section class="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-3.5">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <div class="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/15 text-amber-300">
            <Sparkles class="h-4 w-4" />
          </div>
          <div>
            <h2 class="text-sm font-bold text-white">色違與多維度圖鑑</h2>
            <p class="text-[10px] text-slate-400">
              色違已收錄 {{ stats.shiny }} / {{ stats.total }}・離線自動儲存
            </p>
          </div>
        </div>

        <div class="flex items-center gap-1.5">
          <button
            type="button"
            @click="showAddForm = !showAddForm"
            class="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-300 transition active:scale-95 hover:bg-amber-500/25"
          >
            <X v-if="showAddForm" class="h-3 w-3" />
            <Plus v-else class="h-3 w-3" />
            <span>{{ showAddForm ? '取消' : '新增' }}</span>
          </button>
          <button
            type="button"
            @click="openExport"
            class="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[10px] font-bold text-slate-200 transition active:scale-95 hover:bg-slate-700"
          >
            <Download class="h-3 w-3" />
            <span>備份</span>
          </button>
        </div>
      </div>

      <!-- 進度條 -->
      <div class="space-y-1">
        <div class="h-2 w-full overflow-hidden rounded-full bg-slate-950">
          <div
            class="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 transition-all duration-300"
            :style="{ width: stats.total ? `${Math.round((stats.shiny / stats.total) * 100)}%` : '0%' }"
          />
        </div>
        <div class="flex flex-wrap justify-between gap-1 text-[10px] text-slate-400">
          <span>一般 {{ stats.normal }}</span>
          <span class="text-amber-300">色違 {{ stats.shiny }}</span>
          <span class="text-yellow-200">亮晶晶 {{ stats.lucky }}</span>
          <span class="text-purple-300">暗影 {{ stats.shadow }}</span>
          <span class="text-pink-300">服裝 {{ stats.costume }}</span>
        </div>
      </div>
    </section>

    <!-- 新增自訂寶可夢表單 -->
    <form
      v-if="showAddForm"
      @submit.prevent="addCustomPokemon"
      class="flex flex-col gap-2 rounded-2xl border border-amber-500/30 bg-slate-900 p-3.5 sm:flex-row"
    >
      <input
        v-model="newEntry.dex"
        type="number"
        min="1"
        required
        placeholder="圖鑑編號（例：658）"
        class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none sm:w-36"
      />
      <input
        v-model="newEntry.name"
        type="text"
        required
        placeholder="寶可夢名稱（例：甲賀忍蛙）"
        class="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
      />
      <button
        type="submit"
        class="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition active:scale-95 hover:bg-amber-300"
      >
        加入清單
      </button>
    </form>

    <!-- 備份 / 還原 JSON 視窗 -->
    <section
      v-if="showBackupModal"
      class="space-y-2.5 rounded-2xl border border-sky-500/35 bg-slate-900 p-3.5"
    >
      <div class="flex items-center justify-between">
        <h3 class="text-xs font-bold text-white">JSON 備份與還原</h3>
        <button
          type="button"
          @click="showBackupModal = false"
          class="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <X class="h-4 w-4" />
        </button>
      </div>
      <textarea
        v-model="backupText"
        rows="6"
        class="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 font-mono text-[10px] text-slate-200 focus:border-sky-500 focus:outline-none"
      />
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          @click="copyBackup"
          class="inline-flex items-center gap-1 rounded-xl bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950 transition active:scale-95 hover:bg-sky-400"
        >
          <Check class="h-3.5 w-3.5" />
          複製備份
        </button>
        <button
          type="button"
          @click="importBackup"
          class="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 transition active:scale-95 hover:bg-emerald-500/25"
        >
          <Upload class="h-3.5 w-3.5" />
          匯入還原
        </button>
        <button
          type="button"
          @click="clearAllProgress"
          class="ml-auto inline-flex items-center gap-1 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-bold text-rose-300 transition active:scale-95 hover:bg-rose-500/20"
        >
          <RotateCcw class="h-3.5 w-3.5" />
          全部重置
        </button>
      </div>
    </section>

    <!-- 搜尋與篩選 -->
    <div class="space-y-2">
      <div class="relative">
        <Search class="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="搜尋編號或寶可夢名稱..."
          class="w-full rounded-xl border border-slate-800 bg-slate-900 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
        />
      </div>

      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="f in [
            { key: 'all', label: '全部' },
            { key: 'shiny', label: '已收色違' },
            { key: 'missing_shiny', label: '未收色違' },
            { key: 'lucky', label: '亮晶晶' },
            { key: 'shadow', label: '暗影' },
            { key: 'costume', label: '服裝' }
          ]"
          :key="f.key"
          type="button"
          @click="activeFilter = f.key"
          :class="activeFilter === f.key
            ? 'border-amber-400/50 bg-amber-500/20 text-amber-300'
            : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'"
          class="rounded-lg border px-2.5 py-1 text-[11px] font-bold transition"
        >
          {{ f.label }}
        </button>
      </div>
    </div>

    <!-- 圖鑑列表 -->
    <section class="space-y-2">
      <div
        v-if="filteredPokemon.length === 0"
        class="rounded-2xl border border-slate-800 bg-slate-900/50 py-8 text-center text-xs text-slate-400"
      >
        找不到符合條件的寶可夢
      </div>

      <article
        v-for="p in filteredPokemon"
        :key="p.dex"
        class="space-y-2 rounded-2xl border border-slate-800 bg-slate-900/75 p-3"
      >
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-baseline gap-2">
            <span class="font-mono text-xs text-slate-500">#{{ String(p.dex).padStart(3, '0') }}</span>
            <h3 class="text-sm font-bold text-white">{{ p.name }}</h3>
            <span v-if="p.custom" class="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] text-slate-400">自訂</span>
          </div>
          <button
            v-if="p.custom"
            type="button"
            @click="removeCustomPokemon(p.dex)"
            class="rounded-lg p-1 text-slate-500 hover:bg-rose-500/15 hover:text-rose-400"
            title="移除自訂項目"
          >
            <Trash2 class="h-3.5 w-3.5" />
          </button>
        </div>

        <div class="grid grid-cols-5 gap-1.5">
          <button
            v-for="tag in TRACK_TAGS"
            :key="tag.key"
            type="button"
            @click="toggleFlag(p.dex, tag.key)"
            :class="getFlags(p.dex)[tag.key]
              ? tag.activeClass
              : 'border-slate-800 bg-slate-950/60 text-slate-500 hover:text-slate-300'"
            class="rounded-lg border py-1.5 text-center text-[10px] font-bold transition active:scale-95"
          >
            {{ tag.label }}
          </button>
        </div>
      </article>
    </section>
  </div>
</template>
