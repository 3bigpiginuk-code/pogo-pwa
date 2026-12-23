<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import {
  Search,
  Calculator,
  Trophy,
  Sparkles,
  RefreshCw,
  SlidersHorizontal,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  AlertCircle,
  Wifi,
  WifiOff,
  Minus,
  Plus,
  Zap,
  Shield,
  Heart,
  Swords,
  Award,
  X,
  RotateCcw,
  TrendingUp
} from 'lucide-vue-next'
import {
  LEAGUE_CAPS,
  calculateRealStats,
  getIvPercentage,
  getHundoCPTable,
  rankPvPIVs,
  calculatePowerUpCost,
  estimateLevelsFromCP,
  formatLevelKey
} from '../utils/cpCalculator.js'
import { getTypeMeta } from '../utils/typeLogic.js'

const emit = defineEmits(['send-to-build'])

// ==========================================
// 本地離線預設資料庫（45 隻熱門團戰與 PvP 代表，種族值皆經遊戲常數核驗）
// ==========================================
const LOCAL_POKEMON_DB = [
  { id: '150', dex: 150, zh: '超夢', en: 'Mewtwo', types: ['psychic'], stats: { atk: 300, def: 182, sta: 214 }, hot: true },
  { id: '384', dex: 384, zh: '烈空坐', en: 'Rayquaza', types: ['dragon', 'flying'], stats: { atk: 284, def: 170, sta: 213 }, hot: true },
  { id: '445', dex: 445, zh: '烈咬陸鯊', en: 'Garchomp', types: ['dragon', 'ground'], stats: { atk: 261, def: 193, sta: 239 }, hot: true },
  { id: '483', dex: 483, zh: '帝牙盧卡', en: 'Dialga', types: ['steel', 'dragon'], stats: { atk: 275, def: 211, sta: 205 }, hot: true },
  { id: '484', dex: 484, zh: '帕路奇亞', en: 'Palkia', types: ['water', 'dragon'], stats: { atk: 280, def: 215, sta: 189 } },
  { id: '382', dex: 382, zh: '蓋歐卡', en: 'Kyogre', types: ['water'], stats: { atk: 270, def: 228, sta: 205 } },
  { id: '383', dex: 383, zh: '固拉多', en: 'Groudon', types: ['ground'], stats: { atk: 270, def: 228, sta: 205 } },
  { id: '487-altered', dex: 487, zh: '騎拉帝納（別種）', en: 'Giratina (Altered)', types: ['ghost', 'dragon'], stats: { atk: 187, def: 225, sta: 284 } },
  { id: '487-origin', dex: 487, zh: '騎拉帝納（起源）', en: 'Giratina (Origin)', types: ['ghost', 'dragon'], stats: { atk: 225, def: 187, sta: 284 } },
  { id: '249', dex: 249, zh: '洛奇亞', en: 'Lugia', types: ['psychic', 'flying'], stats: { atk: 193, def: 310, sta: 235 } },
  { id: '250', dex: 250, zh: '鳳王', en: 'Ho-Oh', types: ['fire', 'flying'], stats: { atk: 239, def: 244, sta: 214 } },
  { id: '643', dex: 643, zh: '萊希拉姆', en: 'Reshiram', types: ['dragon', 'fire'], stats: { atk: 275, def: 211, sta: 205 } },
  { id: '644', dex: 644, zh: '捷克羅姆', en: 'Zekrom', types: ['dragon', 'electric'], stats: { atk: 275, def: 211, sta: 205 } },
  { id: '646', dex: 646, zh: '酋雷姆', en: 'Kyurem', types: ['dragon', 'ice'], stats: { atk: 246, def: 170, sta: 245 } },
  { id: '491', dex: 491, zh: '達克萊伊', en: 'Darkrai', types: ['dark'], stats: { atk: 285, def: 198, sta: 172 } },
  { id: '809', dex: 809, zh: '美錄梅塔', en: 'Melmetal', types: ['steel'], stats: { atk: 226, def: 190, sta: 264 } },
  { id: '149', dex: 149, zh: '快龍', en: 'Dragonite', types: ['dragon', 'flying'], stats: { atk: 263, def: 198, sta: 209 } },
  { id: '248', dex: 248, zh: '班基拉斯', en: 'Tyranitar', types: ['rock', 'dark'], stats: { atk: 251, def: 207, sta: 225 } },
  { id: '376', dex: 376, zh: '巨金怪', en: 'Metagross', types: ['steel', 'psychic'], stats: { atk: 257, def: 228, sta: 190 } },
  { id: '464', dex: 464, zh: '超甲狂犀', en: 'Rhyperior', types: ['ground', 'rock'], stats: { atk: 241, def: 190, sta: 251 } },
  { id: '473', dex: 473, zh: '象牙豬', en: 'Mamoswine', types: ['ice', 'ground'], stats: { atk: 247, def: 146, sta: 242 } },
  { id: '468', dex: 468, zh: '波克基斯', en: 'Togekiss', types: ['fairy', 'flying'], stats: { atk: 225, def: 217, sta: 198 } },
  { id: '68', dex: 68, zh: '怪力', en: 'Machamp', types: ['fighting'], stats: { atk: 234, def: 159, sta: 207 } },
  { id: '448', dex: 448, zh: '路卡利歐', en: 'Lucario', types: ['fighting', 'steel'], stats: { atk: 236, def: 144, sta: 172 } },
  { id: '260', dex: 260, zh: '巨沼怪', en: 'Swampert', types: ['water', 'ground'], stats: { atk: 208, def: 175, sta: 225 } },
  { id: '6', dex: 6, zh: '噴火龍', en: 'Charizard', types: ['fire', 'flying'], stats: { atk: 223, def: 173, sta: 186 } },
  { id: '3', dex: 3, zh: '妙蛙花', en: 'Venusaur', types: ['grass', 'poison'], stats: { atk: 198, def: 189, sta: 190 } },
  { id: '9', dex: 9, zh: '水箭龜', en: 'Blastoise', types: ['water'], stats: { atk: 171, def: 207, sta: 188 } },
  { id: '94', dex: 94, zh: '耿鬼', en: 'Gengar', types: ['ghost', 'poison'], stats: { atk: 261, def: 149, sta: 155 } },
  { id: '282', dex: 282, zh: '沙奈朵', en: 'Gardevoir', types: ['psychic', 'fairy'], stats: { atk: 237, def: 195, sta: 169 } },
  { id: '635', dex: 635, zh: '三首惡龍', en: 'Hydreigon', types: ['dark', 'dragon'], stats: { atk: 256, def: 188, sta: 211 } },
  { id: '184', dex: 184, zh: '瑪力露麗', en: 'Azumarill', types: ['water', 'fairy'], stats: { atk: 112, def: 152, sta: 225 }, hot: true },
  { id: '308', dex: 308, zh: '恰雷姆', en: 'Medicham', types: ['fighting', 'psychic'], stats: { atk: 121, def: 152, sta: 155 }, hot: true },
  { id: '379', dex: 379, zh: '雷吉斯奇魯', en: 'Registeel', types: ['steel'], stats: { atk: 143, def: 285, sta: 190 }, hot: true },
  { id: '197', dex: 197, zh: '月亮伊布', en: 'Umbreon', types: ['dark'], stats: { atk: 126, def: 240, sta: 216 }, hot: true },
  { id: '663', dex: 663, zh: '烈箭鷹', en: 'Talonflame', types: ['fire', 'flying'], stats: { atk: 176, def: 155, sta: 186 } },
  { id: '618-galarian', dex: 618, zh: '伽勒爾泥巴魚', en: 'Galarian Stunfisk', types: ['ground', 'steel'], stats: { atk: 144, def: 171, sta: 240 } },
  { id: '227', dex: 227, zh: '盔甲鳥', en: 'Skarmory', types: ['steel', 'flying'], stats: { atk: 148, def: 226, sta: 163 } },
  { id: '334', dex: 334, zh: '七夕青鳥', en: 'Altaria', types: ['dragon', 'flying'], stats: { atk: 141, def: 201, sta: 181 } },
  { id: '108', dex: 108, zh: '大舌頭', en: 'Lickitung', types: ['normal'], stats: { atk: 108, def: 137, sta: 207 } },
  { id: '658', dex: 658, zh: '甲賀忍蛙', en: 'Greninja', types: ['water', 'dark'], stats: { atk: 223, def: 152, sta: 176 } },
  { id: '703', dex: 703, zh: '小碎鑽', en: 'Carbink', types: ['rock', 'fairy'], stats: { atk: 95, def: 285, sta: 137 } },
  { id: '144', dex: 144, zh: '急凍鳥', en: 'Articuno', types: ['ice', 'flying'], stats: { atk: 192, def: 236, sta: 207 } },
  { id: '145', dex: 145, zh: '閃電鳥', en: 'Zapdos', types: ['electric', 'flying'], stats: { atk: 253, def: 185, sta: 207 } },
  { id: '146', dex: 146, zh: '火焰鳥', en: 'Moltres', types: ['fire', 'flying'], stats: { atk: 251, def: 181, sta: 207 } }
]

const POKEDEX_API_URL = 'https://pokemon-go-api.github.io/pokemon-go-api/api/pokedex.json'
const LOCAL_ZH_BY_EN = Object.fromEntries(
  LOCAL_POKEMON_DB.map((p) => [p.en.toLowerCase(), p.zh])
)
const VALID_TYPE_KEYS = new Set([
  'normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison',
  'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark',
  'steel', 'fairy'
])

// ==========================================
// 響應式狀態
// ==========================================
const pokemonList = ref([...LOCAL_POKEMON_DB])
const dataSource = ref('local') // 'local' | 'api'
const isSyncing = ref(false)
const syncError = ref('')

const searchQuery = ref('')
const isDropdownOpen = ref(false)
const selectedId = ref('150') // 預設超夢

// 自訂種族值模式（適用新形態 / 尚未收錄寶可夢）
const useCustomStats = ref(false)
const customStats = ref({ atk: 300, def: 182, sta: 214 })

// 子分頁：'quick' (100% 速查與 IV 試算) | 'pvp' (PvP 聯盟排名)
const activeMode = ref('quick')

// IV 與等級狀態
const ivAtk = ref(15)
const ivDef = ref(15)
const ivSta = ref(15)
const level = ref(20)

// CP 反查等級小工具
const showCpLookup = ref(false)
const lookupCpInput = ref('')
const lookupLockIv = ref(false)

// PvP 篩選狀態
const selectedLeague = ref('great') // 'great' | 'ultra' | 'little'
const includeBestBuddy = ref(false)
const ivFloor = ref(0) // 0 | 5 | 10 | 12
const pvpBudgetFromLevel = ref(20)
const pvpBudgetVariant = ref('normal')

// Toast 訊息提示
const toastMessage = ref('')
const toastTimer = ref(null)

// ==========================================
// 常量選項
// ==========================================
const LEAGUE_OPTIONS = [
  { key: 'great', label: '超級聯盟', capLabel: '≤ 1500 CP', cap: LEAGUE_CAPS.great },
  { key: 'ultra', label: '高級聯盟', capLabel: '≤ 2500 CP', cap: LEAGUE_CAPS.ultra },
  { key: 'little', label: '小小盃', capLabel: '≤ 500 CP', cap: LEAGUE_CAPS.little }
]

const IV_FLOOR_OPTIONS = [
  { value: 0, label: '野生 0+' },
  { value: 5, label: '好友 5+' },
  { value: 10, label: '團戰/任務 10+' },
  { value: 12, label: '亮晶晶 12+' }
]

const BUDGET_VARIANTS = [
  { value: 'normal', label: '一般' },
  { value: 'shadow', label: '暗影 ×1.2' },
  { value: 'lucky', label: '亮晶晶 0.5×塵' },
  { value: 'purified', label: '淨化 ×0.9' }
]

const QUICK_LEVELS = [15, 20, 25, 40, 50, 51]

// ==========================================
// 工具函式
// ==========================================
function goToBuild() {
  emit('send-to-build', Number(level.value))
}

function showToast(msg) {
  toastMessage.value = msg
  if (toastTimer.value) clearTimeout(toastTimer.value)
  toastTimer.value = setTimeout(() => {
    toastMessage.value = ''
  }, 2200)
}

async function copyText(text, label = '內容') {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text)
    } else {
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
    }
    showToast(`已複製 ${label}`)
  } catch {
    showToast('複製失敗，請長按手動複製')
  }
}

function normalizeTypeKey(raw) {
  if (!raw) return null
  const val = typeof raw === 'string' ? raw : raw.type || raw.name || ''
  const cleaned = val.replace(/^POKEMON_TYPE_/i, '').trim().toLowerCase()
  return VALID_TYPE_KEYS.has(cleaned) ? cleaned : null
}

function normalizeApiEntry(entry) {
  const dex = Number(entry?.dexNr ?? entry?.dex ?? 0)
  const rawEn = entry?.names?.English || entry?.name || ''
  const atk = Number(entry?.stats?.attack ?? entry?.baseStats?.atk ?? 0)
  const def = Number(entry?.stats?.defense ?? entry?.baseStats?.def ?? 0)
  const sta = Number(entry?.stats?.stamina ?? entry?.baseStats?.sta ?? 0)
  if (!dex || !rawEn || !atk || !def || !sta) return null

  const t1 = normalizeTypeKey(entry?.primaryType)
  const t2 = normalizeTypeKey(entry?.secondaryType)
  const types = [t1, t2].filter((t, i, arr) => t && arr.indexOf(t) === i)
  if (!types.length) types.push('normal')

  const formId = entry?.formId ? String(entry.formId).toUpperCase() : ''
  let en = rawEn
  if (formId.includes('ALOLA') && !en.toLowerCase().includes('alola')) {
    en = `Alolan ${en}`
  } else if (formId.includes('GALAR') && !en.toLowerCase().includes('galar')) {
    en = `Galarian ${en}`
  } else if (formId.includes('HISUI') && !en.toLowerCase().includes('hisui')) {
    en = `Hisuian ${en}`
  } else if (formId.includes('PALDEA') && !en.toLowerCase().includes('paldea')) {
    en = `Paldean ${en}`
  } else if (formId.includes('ORIGIN') && !en.toLowerCase().includes('origin')) {
    en = `${en} (Origin)`
  } else if (formId.includes('ALTERED') && !en.toLowerCase().includes('altered')) {
    en = `${en} (Altered)`
  }

  const apiZh =
    entry?.names?.TraditionalChinese ||
    entry?.names?.ChineseTraditional ||
    LOCAL_ZH_BY_EN[en.toLowerCase()] ||
    ''

  const dedupeKey = `${dex}-${atk}-${def}-${sta}`
  return {
    id: `api-${formId ? formId.toLowerCase() : dex}`,
    dedupeKey,
    dex,
    zh: apiZh,
    en,
    types,
    stats: { atk, def, sta },
    hot: false
  }
}

async function syncOnlinePokedex() {
  if (isSyncing.value) return
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    syncError.value = '目前離線，已繼續使用本地資料庫'
    showToast('目前處於離線模式')
    return
  }

  isSyncing.value = true
  syncError.value = ''
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), 5000)

  try {
    const res = await fetch(POKEDEX_API_URL, { signal: controller.signal })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const rawList = await res.json()
    if (!Array.isArray(rawList) || rawList.length === 0) {
      throw new Error('回傳資料格式異常')
    }

    const mergedMap = new Map()
    // 優先保留經過核驗的本地中文資料（以 dex-atk-def-sta 避免同種族值重複列）
    for (const local of LOCAL_POKEMON_DB) {
      const key = `${local.dex}-${local.stats.atk}-${local.stats.def}-${local.stats.sta}`
      mergedMap.set(key, local)
    }

    for (const raw of rawList) {
      const normalized = normalizeApiEntry(raw)
      if (!normalized) continue
      if (!mergedMap.has(normalized.dedupeKey)) {
        const { dedupeKey, ...cleanEntry } = normalized
        void dedupeKey
        mergedMap.set(normalized.dedupeKey, cleanEntry)
      }
    }

    pokemonList.value = Array.from(mergedMap.values()).sort((a, b) => a.dex - b.dex)
    dataSource.value = 'api'
    showToast(`已同步線上圖鑑（共 ${pokemonList.value.length} 筆）`)
  } catch {
    syncError.value = '線上圖鑑暫時無法連線，已自動切換為本地資料'
    showToast('已退回本地離線資料庫')
  } finally {
    clearTimeout(timeoutId)
    isSyncing.value = false
  }
}

// ==========================================
// 計算屬性
// ==========================================
const hotPokemon = computed(() => LOCAL_POKEMON_DB.filter((p) => p.hot))

const selectedPokemon = computed(() => {
  return (
    pokemonList.value.find((p) => p.id === selectedId.value) ||
    LOCAL_POKEMON_DB[0]
  )
})

const activeBaseStats = computed(() => {
  if (useCustomStats.value) {
    return {
      atk: Math.max(1, Number(customStats.value.atk) || 1),
      def: Math.max(1, Number(customStats.value.def) || 1),
      sta: Math.max(1, Number(customStats.value.sta) || 1)
    }
  }
  return selectedPokemon.value.stats
})

const filteredPokemon = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return pokemonList.value.slice(0, 30)
  return pokemonList.value
    .filter((p) => {
      return (
        (p.zh && p.zh.toLowerCase().includes(q)) ||
        p.en.toLowerCase().includes(q) ||
        String(p.dex).includes(q) ||
        String(p.dex).padStart(3, '0').includes(q)
      )
    })
    .slice(0, 40)
})

const currentIVs = computed(() => ({
  atk: ivAtk.value,
  def: ivDef.value,
  sta: ivSta.value
}))

const ivPercent = computed(() => getIvPercentage(currentIVs.value))

const ivSum = computed(() => ivAtk.value + ivDef.value + ivSta.value)

const appraisalTier = computed(() => {
  const sum = ivSum.value
  if (sum === 45) return { stars: '4★', label: '完美滿分', color: 'text-rose-300 bg-rose-500/20 border-rose-500/40' }
  if (sum >= 37) return { stars: '3★', label: '極佳', color: 'text-amber-300 bg-amber-500/20 border-amber-500/40' }
  if (sum >= 30) return { stars: '2★', label: '良好', color: 'text-sky-300 bg-sky-500/20 border-sky-500/40' }
  if (sum >= 23) return { stars: '1★', label: '普通', color: 'text-emerald-300 bg-emerald-500/20 border-emerald-500/40' }
  return { stars: '0★', label: '一般', color: 'text-slate-300 bg-slate-700/40 border-slate-600/50' }
})

const hundoTable = computed(() => getHundoCPTable(activeBaseStats.value))

const realStats = computed(() =>
  calculateRealStats(activeBaseStats.value, currentIVs.value, level.value)
)

const matchedLookupLevels = computed(() => {
  const cp = Number(lookupCpInput.value)
  if (!Number.isFinite(cp) || cp < 10) return []
  return estimateLevelsFromCP(
    activeBaseStats.value,
    cp,
    lookupLockIv.value ? currentIVs.value : null
  )
})

// PvP 4096 排名表（僅於種族值 / 聯盟 / 夥伴 / IV下限 變動時重算）
const currentLeagueMeta = computed(
  () => LEAGUE_OPTIONS.find((l) => l.key === selectedLeague.value) || LEAGUE_OPTIONS[0]
)

const pvpTable = computed(() =>
  rankPvPIVs(activeBaseStats.value, {
    cpCap: currentLeagueMeta.value.cap,
    bestBuddy: includeBestBuddy.value,
    ivFloor: ivFloor.value,
    topN: 20
  })
)

const myPvPRank = computed(() =>
  pvpTable.value.findByIV(ivAtk.value, ivDef.value, ivSta.value)
)

const ivBelowFloor = computed(
  () => ivAtk.value < ivFloor.value || ivDef.value < ivFloor.value || ivSta.value < ivFloor.value
)

const pvpTargetEntry = computed(() => myPvPRank.value || pvpTable.value.rank1)

const pvpBudgetCost = computed(() => {
  const target = pvpTargetEntry.value
  if (!target) return null
  return calculatePowerUpCost(pvpBudgetFromLevel.value, target.level, pvpBudgetVariant.value)
})

// 同步目前選中寶可夢的自訂種族值輸入欄位
watch(selectedPokemon, (pk) => {
  if (!useCustomStats.value && pk) {
    customStats.value = { ...pk.stats }
  }
}, { immediate: true })

// ==========================================
// 互動操作
// ==========================================
function selectPokemon(pk) {
  useCustomStats.value = false
  selectedId.value = pk.id
  searchQuery.value = ''
  isDropdownOpen.value = false
}

function clampIv(val) {
  return Math.max(0, Math.min(15, Math.round(Number(val) || 0)))
}

function stepIv(stat, delta) {
  if (stat === 'atk') ivAtk.value = clampIv(ivAtk.value + delta)
  if (stat === 'def') ivDef.value = clampIv(ivDef.value + delta)
  if (stat === 'sta') ivSta.value = clampIv(ivSta.value + delta)
}

function stepLevel(delta) {
  const next = Math.round((level.value + delta) * 2) / 2
  level.value = Math.max(1, Math.min(51, next))
}

function applyIvPreset(atk, def, sta, targetLv = null) {
  ivAtk.value = clampIv(atk)
  ivDef.value = clampIv(def)
  ivSta.value = clampIv(sta)
  if (targetLv !== null) {
    level.value = Math.max(1, Math.min(51, Math.round(targetLv * 2) / 2))
  }
}

function applyPvpEntry(entry) {
  if (!entry) return
  applyIvPreset(entry.iv.atk, entry.iv.def, entry.iv.sta, entry.level)
  showToast(`已套用 Rank #${entry.rank} (${entry.ivKey}) Lv.${formatLevelKey(entry.level)}`)
}

function formatNumber(n) {
  return Number(n || 0).toLocaleString('zh-TW')
}

function getDisplayName(pk) {
  if (useCustomStats.value) return '自訂種族值'
  return pk.zh ? `${pk.zh}` : pk.en
}

function handleIvQuickSummaryCopy() {
  const name = useCustomStats.value
    ? `自訂(${activeBaseStats.value.atk}/${activeBaseStats.value.def}/${activeBaseStats.value.sta})`
    : `${getDisplayName(selectedPokemon.value)} (${selectedPokemon.value.en})`
  const rows = hundoTable.value.encounters
    .map((e) => `${e.shortLabel}: ${e.minCP}-${e.maxCP}`)
    .join(' | ')
  const summary = `${name} 100% IV 速查｜${rows}`
  copyText(summary, '100% CP 速查')
}

function handleSearchBlur() {
  setTimeout(() => {
    isDropdownOpen.value = false
  }, 180)
}

function resetCustomToSelected() {
  customStats.value = { ...selectedPokemon.value.stats }
}

function getRankBadgeClass(rank) {
  if (rank === 1) return 'bg-amber-400/20 text-amber-300 border-amber-400/50'
  if (rank <= 10) return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
  if (rank <= 50) return 'bg-sky-500/20 text-sky-300 border-sky-500/40'
  if (rank <= 200) return 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
  return 'bg-slate-800 text-slate-300 border-slate-700'
}

onMounted(() => {
  // 連線環境下靜默嘗試補充線上完整圖鑑，失敗自動維持本地資料
  if (typeof navigator !== 'undefined' && navigator.onLine) {
    syncOnlinePokedex()
  }
})

onBeforeUnmount(() => {
  if (toastTimer.value) clearTimeout(toastTimer.value)
})
</script>

<template>
  <section class="mx-auto w-full max-w-2xl space-y-4 px-3 pb-24 pt-2 text-slate-100">
    <!-- Toast 複製／狀態提示 -->
    <Transition
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="translate-y-2 opacity-0"
      enter-to-class="translate-y-0 opacity-100"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="translate-y-0 opacity-100"
      leave-to-class="translate-y-2 opacity-0"
    >
      <div
        v-if="toastMessage"
        class="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full border border-emerald-500/40 bg-slate-900/95 px-4 py-2 text-xs font-medium text-emerald-300 shadow-lg shadow-black/60 backdrop-blur"
      >
        <Check class="h-3.5 w-3.5" />
        <span>{{ toastMessage }}</span>
      </div>
    </Transition>

    <!-- 頂部標題與資料來源同步列 -->
    <div class="flex items-start justify-between gap-3">
      <div>
        <h2 class="flex items-center gap-2 text-lg font-bold tracking-tight text-white">
          <Calculator class="h-5 w-5 text-sky-400" />
          IV / CP 與 PvP 計算機
        </h2>
        <p class="mt-0.5 text-xs text-slate-400">
          團戰 100% 速查・4096 種 PvP Rank 排名・離線可用
        </p>
      </div>

      <button
        type="button"
        @click="syncOnlinePokedex"
        :disabled="isSyncing"
        class="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition active:scale-95 disabled:opacity-60"
      >
        <RefreshCw v-if="isSyncing" class="h-3.5 w-3.5 animate-spin text-sky-400" />
        <Wifi v-else-if="dataSource === 'api'" class="h-3.5 w-3.5 text-emerald-400" />
        <WifiOff v-else class="h-3.5 w-3.5 text-amber-400" />
        <span>{{ dataSource === 'api' ? `已同步 ${pokemonList.length}` : '本地資料庫' }}</span>
      </button>
    </div>

    <div
      v-if="syncError"
      class="flex items-center gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200"
    >
      <AlertCircle class="h-4 w-4 shrink-0 text-amber-400" />
      <span>{{ syncError }}</span>
    </div>

    <!-- 寶可夢搜尋與選擇卡 -->
    <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 shadow-lg shadow-black/30">
      <!-- 搜尋輸入框 -->
      <div class="relative">
        <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          v-model="searchQuery"
          type="text"
          inputmode="search"
          placeholder="搜尋中文名、英文名或編號（例：超夢、Garchomp、445）"
          class="w-full rounded-xl border border-slate-700 bg-slate-950 py-2.5 pl-9 pr-9 text-sm text-white placeholder-slate-500 outline-none transition focus:border-sky-500"
          @focus="isDropdownOpen = true"
          @blur="handleSearchBlur"
        />
        <button
          v-if="searchQuery"
          type="button"
          class="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-white"
          @click="searchQuery = ''"
          aria-label="清除搜尋"
        >
          <X class="h-4 w-4" />
        </button>

        <!-- 下拉搜尋結果 -->
        <div
          v-if="isDropdownOpen"
          class="absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-64 overflow-y-auto rounded-xl border border-slate-700 bg-slate-950/95 p-1.5 shadow-2xl shadow-black/70 backdrop-blur"
        >
          <div v-if="filteredPokemon.length === 0" class="px-3 py-4 text-center text-xs text-slate-400">
            找不到相符的寶可夢，可直接切換下方「自訂種族值」手動輸入
          </div>
          <button
            v-for="pk in filteredPokemon"
            :key="pk.id"
            type="button"
            class="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition hover:bg-slate-800/80 active:bg-slate-800"
            @mousedown.prevent="selectPokemon(pk)"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-1.5">
                <span class="font-mono text-[11px] text-slate-500">#{{ String(pk.dex).padStart(3, '0') }}</span>
                <span class="truncate text-sm font-medium text-white">
                  {{ pk.zh ? pk.zh : pk.en }}
                </span>
                <span v-if="pk.zh" class="truncate text-xs text-slate-400">{{ pk.en }}</span>
              </div>
              <div class="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-400">
                <span>攻 {{ pk.stats.atk }}</span>
                <span>防 {{ pk.stats.def }}</span>
                <span>耐 {{ pk.stats.sta }}</span>
              </div>
            </div>
            <div class="flex shrink-0 items-center gap-1">
              <span
                v-for="tKey in pk.types"
                :key="tKey"
                :class="[getTypeMeta(tKey).bg, getTypeMeta(tKey).text, getTypeMeta(tKey).border]"
                class="rounded-md border px-1.5 py-0.5 text-[10px] font-medium"
              >
                {{ getTypeMeta(tKey).zh }}
              </span>
            </div>
          </button>
        </div>
      </div>

      <!-- 熱門寶可夢快捷按鈕 -->
      <div class="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1">
        <span class="shrink-0 text-[10px] text-slate-500">熱門：</span>
        <button
          v-for="pk in hotPokemon"
          :key="pk.id"
          type="button"
          @click="selectPokemon(pk)"
          :class="!useCustomStats && selectedId === pk.id
            ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
            : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700'"
          class="shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition active:scale-95"
        >
          {{ pk.zh }}
        </button>
      </div>

      <!-- 目前選中寶可夢摘要列 -->
      <div class="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/80 px-3 py-2.5">
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-1.5">
            <span v-if="!useCustomStats" class="font-mono text-xs text-slate-500">
              #{{ String(selectedPokemon.dex).padStart(3, '0') }}
            </span>
            <span class="text-base font-bold text-white">
              {{ getDisplayName(selectedPokemon) }}
            </span>
            <span v-if="!useCustomStats && selectedPokemon.zh" class="text-xs text-slate-400">
              {{ selectedPokemon.en }}
            </span>
          </div>

          <div v-if="!useCustomStats" class="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span
              v-for="tKey in selectedPokemon.types"
              :key="tKey"
              :class="[getTypeMeta(tKey).bg, getTypeMeta(tKey).text, getTypeMeta(tKey).border]"
              class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium"
            >
              <span :class="getTypeMeta(tKey).dot" class="h-1.5 w-1.5 rounded-full" />
              {{ getTypeMeta(tKey).zh }}
            </span>
          </div>
        </div>

        <div class="flex items-center gap-2 text-center">
          <div class="rounded-lg bg-slate-900 px-2 py-1">
            <div class="text-[9px] text-slate-500">攻擊</div>
            <div class="font-mono text-xs font-bold text-rose-300">{{ activeBaseStats.atk }}</div>
          </div>
          <div class="rounded-lg bg-slate-900 px-2 py-1">
            <div class="text-[9px] text-slate-500">防禦</div>
            <div class="font-mono text-xs font-bold text-sky-300">{{ activeBaseStats.def }}</div>
          </div>
          <div class="rounded-lg bg-slate-900 px-2 py-1">
            <div class="text-[9px] text-slate-500">耐力</div>
            <div class="font-mono text-xs font-bold text-emerald-300">{{ activeBaseStats.sta }}</div>
          </div>
        </div>
      </div>

      <!-- 自訂種族值折疊面板 -->
      <div class="mt-2">
        <button
          type="button"
          @click="useCustomStats = !useCustomStats"
          class="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-400 transition hover:text-sky-300"
        >
          <SlidersHorizontal class="h-3.5 w-3.5" />
          <span>{{ useCustomStats ? '返回圖鑑選擇' : '找不到新形態？手動輸入種族值' }}</span>
        </button>

        <div
          v-if="useCustomStats"
          class="mt-2 grid grid-cols-3 gap-2 rounded-xl border border-slate-800 bg-slate-950 p-2.5"
        >
          <label class="block">
            <span class="text-[10px] text-rose-300">基礎攻擊</span>
            <input
              v-model.number="customStats.atk"
              type="number"
              min="1"
              max="600"
              class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-sm text-white outline-none focus:border-sky-500"
            />
          </label>
          <label class="block">
            <span class="text-[10px] text-sky-300">基礎防禦</span>
            <input
              v-model.number="customStats.def"
              type="number"
              min="1"
              max="600"
              class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-sm text-white outline-none focus:border-sky-500"
            />
          </label>
          <label class="block">
            <span class="text-[10px] text-emerald-300">基礎耐力</span>
            <input
              v-model.number="customStats.sta"
              type="number"
              min="1"
              max="600"
              class="mt-1 w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-sm text-white outline-none focus:border-sky-500"
            />
          </label>
          <button
            type="button"
            @click="resetCustomToSelected"
            class="col-span-3 inline-flex items-center justify-center gap-1 rounded-lg border border-slate-800 bg-slate-900 py-1 text-[11px] text-slate-400 hover:text-white"
          >
            <RotateCcw class="h-3 w-3" />
            重設為 {{ selectedPokemon.zh || selectedPokemon.en }} 數值
          </button>
        </div>
      </div>
    </div>

    <!-- 功能子分頁切換 -->
    <div class="grid grid-cols-2 gap-1.5 rounded-2xl border border-slate-800 bg-slate-900 p-1">
      <button
        type="button"
        @click="activeMode = 'quick'"
        :class="activeMode === 'quick'
          ? 'bg-sky-500 text-slate-950 shadow-sm'
          : 'text-slate-300 hover:bg-slate-800/70'"
        class="flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold transition active:scale-[0.98]"
      >
        <Sparkles class="h-4 w-4" />
        100% 速查 & IV
      </button>
      <button
        type="button"
        @click="activeMode = 'pvp'"
        :class="activeMode === 'pvp'
          ? 'bg-amber-400 text-slate-950 shadow-sm'
          : 'text-slate-300 hover:bg-slate-800/70'"
        class="flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold transition active:scale-[0.98]"
      >
        <Trophy class="h-4 w-4" />
        PvP 聯盟排名
      </button>
    </div>

    <!-- ========================================== -->
    <!-- 分頁 A：團戰 100% IV 速查 & 單體即時試算 -->
    <!-- ========================================== -->
    <div v-if="activeMode === 'quick'" class="space-y-4">
      <!-- 100% IV CP 速查表 -->
      <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
        <div class="flex items-center justify-between gap-2">
          <h3 class="flex items-center gap-1.5 text-sm font-bold text-white">
            <Zap class="h-4 w-4 text-amber-400" />
            團戰與任務 CP 速查表（10/10/10 ~ 100%）
          </h3>
          <button
            type="button"
            @click="handleIvQuickSummaryCopy"
            class="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-medium text-slate-300 transition active:scale-95 hover:border-sky-500/60"
          >
            <Copy class="h-3 w-3" />
            複製
          </button>
        </div>

        <div class="mt-3 grid grid-cols-3 gap-2">
          <button
            v-for="row in hundoTable.encounters"
            :key="row.key"
            type="button"
            @click="applyIvPreset(15, 15, 15, row.level)"
            class="rounded-xl border border-slate-800 bg-slate-950 p-2.5 text-center transition hover:border-amber-400/50 active:scale-[0.98]"
          >
            <div class="text-[11px] font-medium text-slate-400">{{ row.shortLabel }}</div>
            <div class="mt-1 font-mono text-lg font-extrabold text-amber-300">{{ row.maxCP }}</div>
            <div class="mt-0.5 font-mono text-[10px] text-slate-500">保底 {{ row.minCP }}</div>
          </button>
        </div>

        <!-- 滿等參考 CP -->
        <div class="mt-2.5 grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-2.5">
          <button
            v-for="cap in hundoTable.maxLevels"
            :key="cap.level"
            type="button"
            @click="applyIvPreset(15, 15, 15, cap.level)"
            class="flex items-center justify-between rounded-lg border border-slate-800/80 bg-slate-950/60 px-2.5 py-1.5 text-[11px] transition hover:border-sky-500/40"
          >
            <span class="text-slate-400">Lv.{{ cap.level }}</span>
            <span class="font-mono font-bold text-slate-100">{{ cap.cp }}</span>
          </button>
        </div>
      </div>

      <!-- 即時計算結果主卡 -->
      <div class="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 p-4">
        <div class="flex items-center justify-between gap-2">
          <div>
            <div class="text-[11px] font-medium text-slate-400">
              Lv.{{ formatLevelKey(level) }}・IV {{ ivAtk }}/{{ ivDef }}/{{ ivSta }}
            </div>
            <div class="mt-0.5 flex items-baseline gap-2">
              <span class="text-xs font-semibold text-sky-400">CP</span>
              <span class="font-mono text-4xl font-black tracking-tight text-white">
                {{ formatNumber(realStats.cp) }}
              </span>
            </div>
          </div>

          <div class="text-right">
            <span
              :class="appraisalTier.color"
              class="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold"
            >
              {{ appraisalTier.stars }} {{ appraisalTier.label }}
            </span>
            <div class="mt-1.5 font-mono text-sm font-bold text-slate-200">
              {{ ivPercent.toFixed(1) }}% <span class="text-[11px] font-normal text-slate-500">({{ ivSum }}/45)</span>
            </div>
          </div>
        </div>

        <div class="mt-3 grid grid-cols-4 gap-2 border-t border-slate-800/80 pt-3 text-center">
          <div class="rounded-lg bg-slate-950/70 py-1.5">
            <div class="flex items-center justify-center gap-0.5 text-[10px] text-rose-300">
              <Swords class="h-3 w-3" />實攻
            </div>
            <div class="mt-0.5 font-mono text-xs font-bold text-white">{{ realStats.atk }}</div>
          </div>
          <div class="rounded-lg bg-slate-950/70 py-1.5">
            <div class="flex items-center justify-center gap-0.5 text-[10px] text-sky-300">
              <Shield class="h-3 w-3" />實防
            </div>
            <div class="mt-0.5 font-mono text-xs font-bold text-white">{{ realStats.def }}</div>
          </div>
          <div class="rounded-lg bg-slate-950/70 py-1.5">
            <div class="flex items-center justify-center gap-0.5 text-[10px] text-emerald-300">
              <Heart class="h-3 w-3" />HP
            </div>
            <div class="mt-0.5 font-mono text-xs font-bold text-white">{{ realStats.hp }}</div>
          </div>
          <div class="rounded-lg bg-slate-950/70 py-1.5">
            <div class="text-[10px] text-slate-400">CPM</div>
            <div class="mt-0.5 font-mono text-xs font-bold text-slate-200">{{ realStats.cpm.toFixed(4) }}</div>
          </div>
        </div>

        <button
          type="button"
          @click="goToBuild"
          class="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-purple-500/40 bg-purple-500/15 py-2 text-xs font-bold text-purple-300 transition active:scale-95 hover:bg-purple-500/25"
        >
          <TrendingUp class="h-3.5 w-3.5" />
          <span>帶入等級 Lv.{{ formatLevelKey(level) }} 到養成計算機</span>
        </button>
      </div>

      <!-- IV 與等級滑桿操作卡 -->
      <div class="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
        <!-- IV 快捷預設 -->
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-[11px] text-slate-400">快捷：</span>
          <button
            type="button"
            @click="applyIvPreset(15, 15, 15)"
            class="rounded-lg border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-[11px] font-medium text-rose-200 active:scale-95"
          >
            15/15/15
          </button>
          <button
            type="button"
            @click="applyIvPreset(10, 10, 10)"
            class="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-300 active:scale-95"
          >
            10/10/10
          </button>
          <button
            type="button"
            @click="applyIvPreset(0, 15, 15)"
            class="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] font-medium text-slate-300 active:scale-95"
          >
            0/15/15
          </button>
          <button
            v-if="pvpTable.rank1"
            type="button"
            @click="applyPvpEntry(pvpTable.rank1)"
            class="rounded-lg border border-amber-400/40 bg-amber-400/15 px-2.5 py-1 text-[11px] font-medium text-amber-200 active:scale-95"
          >
            代入 Rank 1
          </button>
        </div>

        <!-- 攻擊 IV -->
        <div class="space-y-1.5">
          <div class="flex items-center justify-between text-xs">
            <span class="font-medium text-rose-300">攻擊 IV (Attack)</span>
            <span class="font-mono text-sm font-bold text-white">{{ ivAtk }} / 15</span>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              @click="stepIv('atk', -1)"
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-slate-200 active:scale-95"
              aria-label="減少攻擊 IV"
            >
              <Minus class="h-3.5 w-3.5" />
            </button>
            <input v-model.number="ivAtk" type="range" min="0" max="15" step="1" class="iv-slider w-full accent-rose-500" />
            <button
              type="button"
              @click="stepIv('atk', 1)"
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-slate-200 active:scale-95"
              aria-label="增加攻擊 IV"
            >
              <Plus class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <!-- 防禦 IV -->
        <div class="space-y-1.5">
          <div class="flex items-center justify-between text-xs">
            <span class="font-medium text-sky-300">防禦 IV (Defense)</span>
            <span class="font-mono text-sm font-bold text-white">{{ ivDef }} / 15</span>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              @click="stepIv('def', -1)"
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-slate-200 active:scale-95"
              aria-label="減少防禦 IV"
            >
              <Minus class="h-3.5 w-3.5" />
            </button>
            <input v-model.number="ivDef" type="range" min="0" max="15" step="1" class="iv-slider w-full accent-sky-400" />
            <button
              type="button"
              @click="stepIv('def', 1)"
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-slate-200 active:scale-95"
              aria-label="增加防禦 IV"
            >
              <Plus class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <!-- 耐力 IV -->
        <div class="space-y-1.5">
          <div class="flex items-center justify-between text-xs">
            <span class="font-medium text-emerald-300">耐力 IV (Stamina)</span>
            <span class="font-mono text-sm font-bold text-white">{{ ivSta }} / 15</span>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              @click="stepIv('sta', -1)"
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-slate-200 active:scale-95"
              aria-label="減少耐力 IV"
            >
              <Minus class="h-3.5 w-3.5" />
            </button>
            <input v-model.number="ivSta" type="range" min="0" max="15" step="1" class="iv-slider w-full accent-emerald-400" />
            <button
              type="button"
              @click="stepIv('sta', 1)"
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-slate-200 active:scale-95"
              aria-label="增加耐力 IV"
            >
              <Plus class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <!-- 等級滑桿 -->
        <div class="space-y-2 border-t border-slate-800/80 pt-3">
          <div class="flex items-center justify-between text-xs">
            <span class="font-medium text-slate-200">寶可夢等級 (Lv.1 ~ Lv.51)</span>
            <span class="font-mono text-sm font-bold text-amber-300">Lv.{{ formatLevelKey(level) }}</span>
          </div>
          <div class="flex items-center gap-2">
            <button
              type="button"
              @click="stepLevel(-0.5)"
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-slate-200 active:scale-95"
              aria-label="降低半級"
            >
              <Minus class="h-3.5 w-3.5" />
            </button>
            <input v-model.number="level" type="range" min="1" max="51" step="0.5" class="iv-slider w-full accent-amber-400" />
            <button
              type="button"
              @click="stepLevel(0.5)"
              class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-950 text-slate-200 active:scale-95"
              aria-label="提升半級"
            >
              <Plus class="h-3.5 w-3.5" />
            </button>
          </div>

          <div class="flex flex-wrap gap-1.5 pt-0.5">
            <button
              v-for="lv in QUICK_LEVELS"
              :key="lv"
              type="button"
              @click="level = lv"
              :class="level === lv
                ? 'border-amber-400/60 bg-amber-400/20 text-amber-200'
                : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'"
              class="rounded-lg border px-2.5 py-1 font-mono text-[11px] font-medium transition active:scale-95"
            >
              Lv.{{ lv }}
            </button>
          </div>
        </div>
      </div>

      <!-- CP 反查可能等級（可折疊） -->
      <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
        <button
          type="button"
          @click="showCpLookup = !showCpLookup"
          class="flex w-full items-center justify-between text-left"
        >
          <span class="text-xs font-bold text-slate-200">CP 反查可能等級小工具</span>
          <ChevronUp v-if="showCpLookup" class="h-4 w-4 text-slate-400" />
          <ChevronDown v-else class="h-4 w-4 text-slate-400" />
        </button>

        <div v-if="showCpLookup" class="mt-3 space-y-2.5">
          <div class="flex items-center gap-2">
            <input
              v-model="lookupCpInput"
              type="number"
              inputmode="numeric"
              min="10"
              placeholder="輸入遊戲中看到的 CP"
              class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white placeholder-slate-500 outline-none focus:border-sky-500"
            />
          </div>

          <label class="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              v-model="lookupLockIv"
              type="checkbox"
              class="h-4 w-4 rounded border-slate-600 bg-slate-950 accent-sky-500"
            />
            <span>僅比對目前設定的 IV ({{ ivAtk }}/{{ ivDef }}/{{ ivSta }})</span>
          </label>

          <div v-if="lookupCpInput && matchedLookupLevels.length > 0" class="flex flex-wrap gap-1.5 pt-1">
            <button
              v-for="lv in matchedLookupLevels"
              :key="lv"
              type="button"
              @click="level = lv"
              class="rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 font-mono text-xs font-semibold text-sky-200 active:scale-95"
            >
              Lv.{{ formatLevelKey(lv) }}
            </button>
          </div>
          <p v-else-if="lookupCpInput" class="text-xs text-amber-300">
            沒有符合 CP {{ lookupCpInput }} 的等級組合。
          </p>
        </div>
      </div>
    </div>

    <!-- ========================================== -->
    <!-- 分頁 B：PvP 聯盟 Stat Product 排名 -->
    <!-- ========================================== -->
    <div v-else class="space-y-4">
      <!-- 聯盟與條件控制卡 -->
      <div class="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
        <div class="grid grid-cols-3 gap-1.5">
          <button
            v-for="lg in LEAGUE_OPTIONS"
            :key="lg.key"
            type="button"
            @click="selectedLeague = lg.key"
            :class="selectedLeague === lg.key
              ? 'border-amber-400/70 bg-amber-400/20 text-amber-200'
              : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-700'"
            class="rounded-xl border py-2 text-center transition active:scale-95"
          >
            <div class="text-xs font-bold">{{ lg.label }}</div>
            <div class="font-mono text-[10px] opacity-80">{{ lg.capLabel }}</div>
          </button>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
          <label class="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-200">
            <input
              v-model="includeBestBuddy"
              type="checkbox"
              class="h-4 w-4 rounded border-slate-600 bg-slate-950 accent-amber-400"
            />
            <span>開啟最佳夥伴加成（最高 Lv.51）</span>
          </label>
          <span class="font-mono text-[10px] text-slate-400">
            共 {{ formatNumber(pvpTable.totalCombinations) }} 組有效組合
          </span>
        </div>

        <div class="flex flex-wrap gap-1.5">
          <button
            v-for="opt in IV_FLOOR_OPTIONS"
            :key="opt.value"
            type="button"
            @click="ivFloor = opt.value"
            :class="ivFloor === opt.value
              ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
              : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'"
            class="rounded-lg border px-2.5 py-1 text-[11px] font-medium transition active:scale-95"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>

      <!-- 若該寶可夢連 Lv.1 都超過該聯盟 CP 上限 -->
      <div
        v-if="!pvpTable.rank1"
        class="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 text-center text-sm text-amber-200"
      >
        此寶可夢即使在 Lv.1 也會超過 {{ currentLeagueMeta.label }} {{ currentLeagueMeta.capLabel }} 上限，無法參賽。
      </div>

      <template v-else>
        <!-- Rank 1 冠軍卡片 -->
        <div class="rounded-2xl border border-amber-400/40 bg-gradient-to-br from-amber-500/10 via-slate-900 to-slate-950 p-4">
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
                <Award class="h-3.5 w-3.5" />
                Rank #1 完美個體
              </div>
              <div class="mt-2 flex items-baseline gap-2.5">
                <span class="font-mono text-2xl font-black text-white">
                  {{ pvpTable.rank1.ivKey }}
                </span>
                <span class="rounded-md bg-slate-800 px-2 py-0.5 font-mono text-xs font-semibold text-amber-300">
                  Lv.{{ formatLevelKey(pvpTable.rank1.level) }}
                </span>
              </div>
            </div>

            <button
              type="button"
              @click="applyPvpEntry(pvpTable.rank1)"
              class="shrink-0 rounded-xl border border-amber-400/50 bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 transition active:scale-95"
            >
              套用此 IV
            </button>
          </div>

          <div class="mt-3 grid grid-cols-4 gap-2 text-center">
            <div class="rounded-lg bg-slate-950/75 py-1.5">
              <div class="text-[10px] text-slate-400">壓線 CP</div>
              <div class="font-mono text-xs font-bold text-white">{{ pvpTable.rank1.cp }}</div>
            </div>
            <div class="rounded-lg bg-slate-950/75 py-1.5">
              <div class="text-[10px] text-rose-300">實攻</div>
              <div class="font-mono text-xs font-bold text-white">{{ pvpTable.rank1.atk }}</div>
            </div>
            <div class="rounded-lg bg-slate-950/75 py-1.5">
              <div class="text-[10px] text-sky-300">實防</div>
              <div class="font-mono text-xs font-bold text-white">{{ pvpTable.rank1.def }}</div>
            </div>
            <div class="rounded-lg bg-slate-950/75 py-1.5">
              <div class="text-[10px] text-emerald-300">HP</div>
              <div class="font-mono text-xs font-bold text-white">{{ pvpTable.rank1.hp }}</div>
            </div>
          </div>

          <div class="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
            <span>最大總能力乘積 (Stat Product)</span>
            <span class="font-mono font-semibold text-amber-200">{{ formatNumber(pvpTable.rank1.statProduct) }}</span>
          </div>
        </div>

        <!-- 目前所選 IV 排名表現卡 -->
        <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-xs font-bold text-slate-300">
              目前設定的 IV（{{ ivAtk }}/{{ ivDef }}/{{ ivSta }}）排名
            </h3>
            <button
              type="button"
              @click="activeMode = 'quick'"
              class="text-[11px] font-medium text-sky-400 hover:text-sky-300"
            >
              調整 IV
            </button>
          </div>

          <div v-if="ivBelowFloor" class="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
            <span>目前 IV 含有低於 {{ ivFloor }} 的項目，不在當前來源篩選內。</span>
            <button
              type="button"
              @click="ivFloor = 0"
              class="shrink-0 rounded-lg border border-amber-400/50 px-2 py-1 text-[11px] font-semibold text-amber-200"
            >
              改為 0+
            </button>
          </div>

          <div v-else-if="myPvPRank" class="mt-2.5 space-y-2.5">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span
                  :class="getRankBadgeClass(myPvPRank.rank)"
                  class="rounded-lg border px-2.5 py-1 font-mono text-sm font-black"
                >
                  #{{ myPvPRank.rank }}
                </span>
                <div>
                  <div class="font-mono text-sm font-bold text-white">
                    CP {{ myPvPRank.cp }}
                    <span class="ml-1 text-xs font-normal text-slate-400">Lv.{{ formatLevelKey(myPvPRank.level) }}</span>
                  </div>
                  <div class="text-[10px] text-slate-400">
                    攻 {{ myPvPRank.atk }}・防 {{ myPvPRank.def }}・HP {{ myPvPRank.hp }}
                  </div>
                </div>
              </div>
              <div class="text-right">
                <div class="font-mono text-sm font-bold text-emerald-300">
                  {{ myPvPRank.statProductPercent.toFixed(2) }}%
                </div>
                <div class="text-[10px] text-slate-500">相對 Rank 1</div>
              </div>
            </div>

            <!-- 達成率進度條 -->
            <div class="h-2 w-full overflow-hidden rounded-full bg-slate-950">
              <div
                class="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-300"
                :style="{ width: `${Math.min(100, myPvPRank.statProductPercent)}%` }"
              />
            </div>
          </div>
        </div>

        <!-- 強化至 PvP 達標等級所需資源試算 -->
        <div v-if="pvpBudgetCost" class="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-xs font-bold text-slate-200">
              資源估算：Lv.{{ formatLevelKey(pvpBudgetFromLevel) }} → Lv.{{ formatLevelKey(pvpBudgetCost.toLevel) }}
            </h3>
            <span class="text-[10px] text-slate-500">
              目標：{{ myPvPRank ? '目前 IV' : 'Rank #1' }}
            </span>
          </div>

          <div class="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span class="text-[10px] text-slate-400">起始等級：</span>
            <button
              v-for="lv in [1, 15, 20, 25]"
              :key="lv"
              type="button"
              @click="pvpBudgetFromLevel = lv"
              :class="pvpBudgetFromLevel === lv
                ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
                : 'border-slate-800 bg-slate-950 text-slate-400'"
              class="rounded-md border px-2 py-0.5 font-mono text-[10px]"
            >
              Lv.{{ lv }}
            </button>
            <button
              v-if="![1, 15, 20, 25].includes(level)"
              type="button"
              @click="pvpBudgetFromLevel = level"
              :class="pvpBudgetFromLevel === level
                ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
                : 'border-slate-800 bg-slate-950 text-slate-400'"
              class="rounded-md border px-2 py-0.5 font-mono text-[10px]"
            >
              目前 Lv.{{ formatLevelKey(level) }}
            </button>
          </div>

          <div class="mt-2 flex flex-wrap gap-1.5">
            <button
              v-for="v in BUDGET_VARIANTS"
              :key="v.value"
              type="button"
              @click="pvpBudgetVariant = v.value"
              :class="pvpBudgetVariant === v.value
                ? 'border-emerald-500/50 bg-emerald-500/20 text-emerald-200'
                : 'border-slate-800 bg-slate-950 text-slate-400'"
              class="rounded-md border px-2 py-0.5 text-[10px] font-medium"
            >
              {{ v.label }}
            </button>
          </div>

          <div class="mt-3 grid grid-cols-3 gap-2 text-center">
            <div class="rounded-xl border border-slate-800 bg-slate-950 py-2">
              <div class="text-[10px] text-slate-400">星塵</div>
              <div class="mt-0.5 font-mono text-sm font-bold text-amber-300">
                {{ formatNumber(pvpBudgetCost.stardust) }}
              </div>
            </div>
            <div class="rounded-xl border border-slate-800 bg-slate-950 py-2">
              <div class="text-[10px] text-slate-400">糖果</div>
              <div class="mt-0.5 font-mono text-sm font-bold text-sky-300">
                {{ formatNumber(pvpBudgetCost.candy) }}
              </div>
            </div>
            <div class="rounded-xl border border-slate-800 bg-slate-950 py-2">
              <div class="text-[10px] text-slate-400">XL 糖果</div>
              <div class="mt-0.5 font-mono text-sm font-bold text-fuchsia-300">
                {{ formatNumber(pvpBudgetCost.xlCandy) }}
              </div>
            </div>
          </div>

          <p v-if="pvpBudgetCost.includesBestBuddy" class="mt-2 text-[10px] text-amber-300">
            ※ 目標等級高於 Lv.50，需設為最佳夥伴（Best Buddy）並攜帶上場才能生效，Lv.50 → Lv.51 不額外消耗星塵與糖果。
          </p>
        </div>

        <!-- 前 20 名 PvP IV 排行榜 -->
        <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
          <div class="mb-2.5 flex items-center justify-between">
            <h3 class="text-xs font-bold text-white">Top 20 最佳 IV 組合（點擊代入）</h3>
            <span class="text-[10px] text-slate-500">依 Stat Product 排序</span>
          </div>

          <div class="overflow-x-auto">
            <table class="w-full min-w-[320px] border-collapse text-left text-xs">
              <thead>
                <tr class="border-b border-slate-800 text-[10px] font-medium text-slate-400">
                  <th class="pb-2 pr-2">名次</th>
                  <th class="pb-2 pr-2">IV</th>
                  <th class="pb-2 pr-2">等級</th>
                  <th class="pb-2 pr-2">CP</th>
                  <th class="pb-2 pr-2">HP</th>
                  <th class="pb-2 text-right">達成率</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                <tr
                  v-for="row in pvpTable.rankings"
                  :key="row.ivKey"
                  @click="applyPvpEntry(row)"
                  :class="row.ivKey === `${ivAtk}/${ivDef}/${ivSta}` ? 'bg-sky-500/15' : 'hover:bg-slate-800/50'"
                  class="cursor-pointer transition active:bg-slate-800"
                >
                  <td class="py-2 pr-2">
                    <span
                      :class="getRankBadgeClass(row.rank)"
                      class="inline-block min-w-[2.2rem] rounded-md border px-1.5 py-0.5 text-center font-mono text-[11px] font-bold"
                    >
                      #{{ row.rank }}
                    </span>
                  </td>
                  <td class="py-2 pr-2 font-mono font-semibold text-white">{{ row.ivKey }}</td>
                  <td class="py-2 pr-2 font-mono text-slate-300">{{ formatLevelKey(row.level) }}</td>
                  <td class="py-2 pr-2 font-mono font-semibold text-amber-200">{{ row.cp }}</td>
                  <td class="py-2 pr-2 font-mono text-emerald-300">{{ row.hp }}</td>
                  <td class="py-2 text-right font-mono text-slate-300">{{ row.statProductPercent.toFixed(2) }}%</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.iv-slider {
  -webkit-appearance: none;
  appearance: none;
  height: 6px;
  border-radius: 9999px;
  background: #1e293b;
  outline: none;
}

.iv-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 20px;
  height: 20px;
  border-radius: 9999px;
  background: #f8fafc;
  border: 2px solid #0f172a;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
  cursor: pointer;
}

.iv-slider::-moz-range-thumb {
  width: 20px;
  height: 20px;
  border-radius: 9999px;
  background: #f8fafc;
  border: 2px solid #0f172a;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
  cursor: pointer;
}
</style>
