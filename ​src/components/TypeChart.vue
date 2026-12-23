<script setup>
import { ref, computed, onBeforeUnmount } from 'vue'
import {
  Shield,
  Swords,
  Grid3x3,
  ArrowLeftRight,
  Copy,
  Check,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  X,
  Sparkles,
  Info,
  Filter
} from 'lucide-vue-next'
import {
  ALL_TYPES,
  getTypeMeta,
  getDamageMultiplier,
  analyzeDefenseProfile,
  formatMultiplier
} from '../utils/typeLogic.js'

const VALID_TYPE_KEYS = new Set(ALL_TYPES.map((t) => t.key))

const SHORT_ZH_MAP = {
  normal: '般',
  fire: '火',
  water: '水',
  electric: '電',
  grass: '草',
  ice: '冰',
  fighting: '格',
  poison: '毒',
  ground: '地',
  flying: '飛',
  psychic: '超',
  bug: '蟲',
  rock: '岩',
  ghost: '幽',
  dragon: '龍',
  dark: '惡',
  steel: '鋼',
  fairy: '妖'
}

function resolveTypeKey(key, fallback = null) {
  return key && VALID_TYPE_KEYS.has(key) ? key : fallback
}

const props = defineProps({
  initialMode: {
    type: String,
    default: 'defense',
    validator: (v) => ['defense', 'attack', 'matrix'].includes(v)
  },
  initialDefenseType1: { type: String, default: 'dragon' },
  initialDefenseType2: { type: String, default: 'ground' },
  initialAttackType1: { type: String, default: 'ice' },
  initialAttackType2: { type: String, default: null }
})

// ==========================================
// 常見實戰快捷組合（與 IvCalculator.vue 屬性一致）
// ==========================================
const POPULAR_DEFENSE_COMBOS = [
  { label: '烈咬陸鯊', types: ['dragon', 'ground'] },
  { label: '帝牙盧卡', types: ['steel', 'dragon'] },
  { label: '烈空坐/快龍', types: ['dragon', 'flying'] },
  { label: '巨金怪', types: ['steel', 'psychic'] },
  { label: '騎拉帝納', types: ['ghost', 'dragon'] },
  { label: '瑪力露麗', types: ['water', 'fairy'] },
  { label: '伽勒爾泥巴魚', types: ['ground', 'steel'] },
  { label: '盔甲鳥', types: ['steel', 'flying'] },
  { label: '班基拉斯', types: ['rock', 'dark'] },
  { label: '小碎鑽', types: ['rock', 'fairy'] },
  { label: '超夢', types: ['psychic'] },
  { label: '蓋歐卡', types: ['water'] }
]

const POPULAR_ATTACK_COMBOS = [
  { label: '冰（單招）', types: ['ice'] },
  { label: '地面（單招）', types: ['ground'] },
  { label: '格鬥 + 幽靈', types: ['fighting', 'ghost'] },
  { label: '冰 + 地面', types: ['ice', 'ground'] },
  { label: '水 + 地面', types: ['water', 'ground'] },
  { label: '岩石 + 地面', types: ['rock', 'ground'] },
  { label: '龍 + 火', types: ['dragon', 'fire'] },
  { label: '惡 + 格鬥', types: ['dark', 'fighting'] }
]

const MATRIX_FILTERS = [
  { key: 'all', label: '全部' },
  { key: 'effective', label: '僅剋制 1.6×' },
  { key: 'resist', label: '僅抗性 ≤0.625×' },
  { key: 'extreme', label: '剋制 + 免疫' }
]

// ==========================================
// 響應式狀態
// ==========================================
const activeMode = ref(
  ['defense', 'attack', 'matrix'].includes(props.initialMode) ? props.initialMode : 'defense'
)

// 防守查弱點狀態
const defType1 = ref(resolveTypeKey(props.initialDefenseType1, 'dragon'))
const initialDef2 = resolveTypeKey(props.initialDefenseType2, null)
const defType2 = ref(initialDef2 && initialDef2 !== defType1.value ? initialDef2 : null)
const activeDefSlot = ref(1)
const showNeutralDef = ref(false)

// 攻擊查剋制 / 雙招打擊面狀態
const atkType1 = ref(resolveTypeKey(props.initialAttackType1, 'ice'))
const initialAtk2 = resolveTypeKey(props.initialAttackType2, null)
const atkType2 = ref(initialAtk2 && initialAtk2 !== atkType1.value ? initialAtk2 : null)
const activeAtkSlot = ref(1)
const showNeutralAtk = ref(false)

// 攻擊模式中的目標對手快速對決試算
const duelDef1 = ref('steel')
const duelDef2 = ref('dragon')

// 18×18 總表狀態
const matrixFilter = ref('all')
const selectedCell = ref({ atk: 'ice', def: 'dragon' })

// 說明與提示狀態
const showRulesInfo = ref(false)
const toastMessage = ref('')
const toastTimer = ref(null)

// ==========================================
// 工具函式
// ==========================================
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

function getShortZh(typeKey) {
  return SHORT_ZH_MAP[typeKey] || getTypeMeta(typeKey).zh.charAt(0)
}

function describeMultiplier(m) {
  if (m >= 2.5) return '雙重剋制（效果非常絕佳）'
  if (m > 1.01) return '效果絕佳'
  if (m >= 0.99) return '一般傷害'
  if (m >= 0.5) return '效果不佳（單抗）'
  if (m >= 0.3) return '雙重抗性 / 原作免疫'
  return '三重抗性（免疫 + 抗性）'
}

// ==========================================
// 計算屬性：防守弱點分析
// ==========================================
const defMeta1 = computed(() => getTypeMeta(defType1.value))
const defMeta2 = computed(() => (defType2.value ? getTypeMeta(defType2.value) : null))

const defenseProfile = computed(() =>
  analyzeDefenseProfile(defType1.value, defType2.value)
)

const defenseGroups = computed(() => [
  {
    key: 'doubleWeak',
    title: '雙重弱點',
    badge: '2.56×',
    hint: '兩屬性皆被剋制，優先派上場輸出',
    containerClass: 'border-rose-500/40 bg-rose-500/10',
    badgeClass: 'border-rose-400/50 bg-rose-500/25 text-rose-200',
    items: defenseProfile.value.doubleWeak
  },
  {
    key: 'weak',
    title: '弱點（剋制）',
    badge: '1.6×',
    hint: '受到效果絕佳傷害',
    containerClass: 'border-orange-500/35 bg-orange-500/10',
    badgeClass: 'border-orange-400/45 bg-orange-500/20 text-orange-200',
    items: defenseProfile.value.weak
  },
  {
    key: 'tripleResist',
    title: '三重抗性',
    badge: '0.244×',
    hint: '原作免疫（0.391×）再疊加單抗（0.625×）',
    containerClass: 'border-fuchsia-500/35 bg-fuchsia-500/10',
    badgeClass: 'border-fuchsia-400/45 bg-fuchsia-500/20 text-fuchsia-200',
    items: defenseProfile.value.tripleResist
  },
  {
    key: 'doubleResist',
    title: '雙重抗性 / 免疫',
    badge: '0.391×',
    hint: '兩屬性皆抗，或原作免疫轉為雙抗',
    containerClass: 'border-cyan-500/35 bg-cyan-500/10',
    badgeClass: 'border-cyan-400/45 bg-cyan-500/20 text-cyan-200',
    items: defenseProfile.value.doubleResist
  },
  {
    key: 'resist',
    title: '抗性',
    badge: '0.625×',
    hint: '傷害減低，防守優勢',
    containerClass: 'border-emerald-500/35 bg-emerald-500/10',
    badgeClass: 'border-emerald-400/45 bg-emerald-500/20 text-emerald-200',
    items: defenseProfile.value.resist
  }
])

const visibleDefenseGroups = computed(() =>
  defenseGroups.value.filter((g) => g.items.length > 0)
)

const defenseCounts = computed(() => ({
  weakTotal: defenseProfile.value.doubleWeak.length + defenseProfile.value.weak.length,
  resistTotal:
    defenseProfile.value.resist.length +
    defenseProfile.value.doubleResist.length +
    defenseProfile.value.tripleResist.length,
  neutralTotal: defenseProfile.value.neutral.length
}))

// ==========================================
// 計算屬性：攻擊剋制與雙招打擊面分析
// ==========================================
const atkMeta1 = computed(() => getTypeMeta(atkType1.value))
const atkMeta2 = computed(() => (atkType2.value ? getTypeMeta(atkType2.value) : null))
const isDualMove = computed(() => Boolean(atkType2.value && atkType2.value !== atkType1.value))

const attackAnalysis = computed(() => {
  const superEffective = []
  const neutral = []
  const notVeryEffective = []
  const doubleResist = []
  const resistedAll = []

  for (const defType of ALL_TYPES) {
    const m1 = getDamageMultiplier(atkType1.value, defType.key)
    const m2 = isDualMove.value ? getDamageMultiplier(atkType2.value, defType.key) : null
    const best = m2 !== null ? Math.max(m1, m2) : m1

    let sourceTag = ''
    if (isDualMove.value) {
      if (m1 === best && m2 === best) sourceTag = '雙招'
      else if (m1 === best) sourceTag = getShortZh(atkType1.value)
      else sourceTag = getShortZh(atkType2.value)
    }

    const entry = {
      ...defType,
      multiplier: best,
      m1,
      m2,
      label: formatMultiplier(best),
      sourceTag
    }

    if (best > 1.01) {
      superEffective.push(entry)
    } else if (best >= 0.99) {
      neutral.push(entry)
    } else {
      resistedAll.push(entry)
      if (best >= 0.5) notVeryEffective.push(entry)
      else doubleResist.push(entry)
    }
  }

  return {
    superEffective,
    neutral,
    notVeryEffective,
    doubleResist,
    resistedAll
  }
})

// 攻擊模式：快速對決試算結果
const duelResult = computed(() => {
  const d1 = resolveTypeKey(duelDef1.value, 'steel')
  const d2Raw = resolveTypeKey(duelDef2.value, null)
  const d2 = d2Raw && d2Raw !== d1 ? d2Raw : null

  const m1 = getDamageMultiplier(atkType1.value, d1, d2)
  const m2 = isDualMove.value ? getDamageMultiplier(atkType2.value, d1, d2) : null
  const best = m2 !== null ? Math.max(m1, m2) : m1

  return {
    defTypes: d2 ? [d1, d2] : [d1],
    m1,
    m2,
    best,
    bestLabel: formatMultiplier(best),
    description: describeMultiplier(best)
  }
})

// ==========================================
// 計算屬性：18×18 完整總表
// ==========================================
const matrixRows = computed(() =>
  ALL_TYPES.map((atk) => ({
    atk,
    cells: ALL_TYPES.map((def) => {
      const m = getDamageMultiplier(atk.key, def.key)
      return {
        atkKey: atk.key,
        defKey: def.key,
        multiplier: m,
        exactLabel: formatMultiplier(m),
        shortLabel: m > 1.01 ? '1.6' : m >= 0.99 ? '·' : m >= 0.5 ? '0.625' : '0.391'
      }
    })
  }))
)

const inspectorInfo = computed(() => {
  const atk = getTypeMeta(selectedCell.value.atk)
  const def = getTypeMeta(selectedCell.value.def)
  const multiplier = getDamageMultiplier(atk.key, def.key)
  return {
    atk,
    def,
    multiplier,
    label: formatMultiplier(multiplier),
    description: describeMultiplier(multiplier)
  }
})

// ==========================================
// 互動操作
// ==========================================
function setDefenseTypes(t1, t2 = null) {
  const valid1 = resolveTypeKey(t1, 'dragon')
  const valid2 = resolveTypeKey(t2, null)
  defType1.value = valid1
  defType2.value = valid2 && valid2 !== valid1 ? valid2 : null
  activeDefSlot.value = 1
}

function setAttackTypes(t1, t2 = null) {
  const valid1 = resolveTypeKey(t1, 'ice')
  const valid2 = resolveTypeKey(t2, null)
  atkType1.value = valid1
  atkType2.value = valid2 && valid2 !== valid1 ? valid2 : null
  activeAtkSlot.value = 1
}

function handleDefenseTypePick(key) {
  if (activeDefSlot.value === 1) {
    defType1.value = key
    if (defType2.value === key) defType2.value = null
  } else {
    if (key === defType1.value || key === defType2.value) {
      defType2.value = null
      showToast('已設為單一屬性')
    } else {
      defType2.value = key
    }
  }
}

function swapDefenseTypes() {
  if (!defType2.value) return
  const prev1 = defType1.value
  defType1.value = defType2.value
  defType2.value = prev1
}

function clearDefenseType2() {
  defType2.value = null
  activeDefSlot.value = 1
}

function isDefenseComboActive(combo) {
  if (combo.types.length === 1) {
    return defType1.value === combo.types[0] && !defType2.value
  }
  const [a, b] = combo.types
  return (
    (defType1.value === a && defType2.value === b) ||
    (defType1.value === b && defType2.value === a)
  )
}

function handleAttackTypePick(key) {
  if (activeAtkSlot.value === 1) {
    atkType1.value = key
    if (atkType2.value === key) atkType2.value = null
  } else {
    if (key === atkType1.value || key === atkType2.value) {
      atkType2.value = null
      showToast('已切換為單招查詢')
    } else {
      atkType2.value = key
    }
  }
}

function swapAttackTypes() {
  if (!atkType2.value) return
  const prev1 = atkType1.value
  atkType1.value = atkType2.value
  atkType2.value = prev1
}

function clearAttackType2() {
  atkType2.value = null
  activeAtkSlot.value = 1
}

function isAttackComboActive(combo) {
  if (combo.types.length === 1) {
    return atkType1.value === combo.types[0] && !atkType2.value
  }
  const [a, b] = combo.types
  return (
    (atkType1.value === a && atkType2.value === b) ||
    (atkType1.value === b && atkType2.value === a)
  )
}

function inspectAsAttacker(typeKey) {
  setAttackTypes(typeKey, null)
  activeMode.value = 'attack'
  showToast(`已切換查詢「${getTypeMeta(typeKey).zh}」攻擊面`)
}

function inspectAsDefender(typeKey) {
  setDefenseTypes(typeKey, null)
  activeMode.value = 'defense'
  showToast(`已切換查詢「${getTypeMeta(typeKey).zh}」防守面`)
}

function selectMatrixCell(atkKey, defKey) {
  selectedCell.value = { atk: atkKey, def: defKey }
}

function getMatrixCellClass(cell) {
  const m = cell.multiplier
  const isExact = selectedCell.value.atk === cell.atkKey && selectedCell.value.def === cell.defKey
  const isAxis = selectedCell.value.atk === cell.atkKey || selectedCell.value.def === cell.defKey

  let dimmed = false
  if (matrixFilter.value === 'effective') dimmed = m <= 1.01
  else if (matrixFilter.value === 'resist') dimmed = m >= 0.99
  else if (matrixFilter.value === 'extreme') dimmed = m > 0.5 && m <= 1.01

  let color = 'bg-slate-950/70 text-slate-600'
  if (m > 1.01) color = 'bg-rose-500/25 text-rose-200 font-bold'
  else if (m >= 0.99) color = 'bg-slate-950/70 text-slate-600'
  else if (m >= 0.5) color = 'bg-emerald-500/20 text-emerald-300 font-medium'
  else color = 'bg-cyan-500/25 text-cyan-200 font-bold'

  const classes = [color]
  if (dimmed && !isExact) classes.push('opacity-20')
  if (isAxis && !isExact) classes.push('ring-1 ring-inset ring-slate-400/35')
  if (isExact) classes.push('relative z-10 ring-2 ring-inset ring-amber-400')
  return classes
}

function copyDefenseSummary() {
  const p = defenseProfile.value
  const typeLabel = defMeta2.value ? `${defMeta1.value.zh} / ${defMeta2.value.zh}` : defMeta1.value.zh
  const parts = [`防守屬性：${typeLabel}`]
  if (p.doubleWeak.length) parts.push(`雙剋 2.56×：${p.doubleWeak.map((t) => t.zh).join('、')}`)
  if (p.weak.length) parts.push(`單剋 1.6×：${p.weak.map((t) => t.zh).join('、')}`)
  if (p.tripleResist.length) parts.push(`三抗 0.244×：${p.tripleResist.map((t) => t.zh).join('、')}`)
  if (p.doubleResist.length) parts.push(`雙抗/免疫 0.391×：${p.doubleResist.map((t) => t.zh).join('、')}`)
  if (p.resist.length) parts.push(`單抗 0.625×：${p.resist.map((t) => t.zh).join('、')}`)
  copyText(parts.join('｜'), '弱點摘要')
}

function copyAttackSummary() {
  const a = attackAnalysis.value
  const moveLabel = isDualMove.value ? `${atkMeta1.value.zh} + ${atkMeta2.value.zh}` : atkMeta1.value.zh
  const parts = [`攻擊屬性：${moveLabel}`]
  if (a.superEffective.length) {
    parts.push(`效果絕佳 1.6×（${a.superEffective.length}）：${a.superEffective.map((t) => t.zh).join('、')}`)
  }
  if (isDualMove.value) {
    if (a.resistedAll.length) {
      parts.push(`全被抗盲點（${a.resistedAll.length}）：${a.resistedAll.map((t) => t.zh).join('、')}`)
    } else {
      parts.push('無全抗盲點（可覆蓋全 18 屬性）')
    }
  } else {
    if (a.doubleResist.length) {
      parts.push(`雙抗/免疫 0.391×：${a.doubleResist.map((t) => t.zh).join('、')}`)
    }
    if (a.notVeryEffective.length) {
      parts.push(`效果不佳 0.625×：${a.notVeryEffective.map((t) => t.zh).join('、')}`)
    }
  }
  copyText(parts.join('｜'), '打擊面摘要')
}

function resetCurrentMode() {
  if (activeMode.value === 'defense') {
    setDefenseTypes('dragon', 'ground')
    showNeutralDef.value = false
  } else if (activeMode.value === 'attack') {
    setAttackTypes('ice', null)
    showNeutralAtk.value = false
    duelDef1.value = 'steel'
    duelDef2.value = 'dragon'
  } else {
    matrixFilter.value = 'all'
    selectedCell.value = { atk: 'ice', def: 'dragon' }
  }
}

defineExpose({
  setDefenseTypes,
  setAttackTypes
})

onBeforeUnmount(() => {
  if (toastTimer.value) clearTimeout(toastTimer.value)
})
</script>

<template>
  <section class="mx-auto w-full max-w-2xl space-y-4 px-3 pb-24 pt-2 text-slate-100">
    <!-- Toast 提示 -->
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
        <Check class="h-3.5 w-3.5 shrink-0" />
        <span>{{ toastMessage }}</span>
      </div>
    </Transition>

    <!-- 頂部標題列 -->
    <div class="flex items-start justify-between gap-3">
      <div>
        <h2 class="flex items-center gap-2 text-lg font-bold tracking-tight text-white">
          <Shield class="h-5 w-5 text-sky-400" />
          屬性相剋查詢表
        </h2>
        <p class="mt-0.5 text-xs text-slate-400">
          Pokémon GO 專用倍率（1.6× / 0.625× / 0.391×）・支援雙屬性離線速查
        </p>
      </div>

      <button
        type="button"
        @click="resetCurrentMode"
        class="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition active:scale-95 hover:border-slate-600"
      >
        <RotateCcw class="h-3.5 w-3.5 text-slate-400" />
        <span>重設</span>
      </button>
    </div>

    <!-- 功能模式切換 -->
    <div
      role="tablist"
      aria-label="屬性查詢模式"
      class="grid grid-cols-3 gap-1.5 rounded-2xl border border-slate-800 bg-slate-900 p-1"
    >
      <button
        type="button"
        role="tab"
        :aria-selected="activeMode === 'defense'"
        @click="activeMode = 'defense'"
        :class="activeMode === 'defense'
          ? 'bg-sky-500 text-slate-950 shadow-sm'
          : 'text-slate-300 hover:bg-slate-800/70'"
        class="flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition active:scale-[0.98]"
      >
        <Shield class="h-3.5 w-3.5" />
        防守弱點
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="activeMode === 'attack'"
        @click="activeMode = 'attack'"
        :class="activeMode === 'attack'
          ? 'bg-rose-400 text-slate-950 shadow-sm'
          : 'text-slate-300 hover:bg-slate-800/70'"
        class="flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition active:scale-[0.98]"
      >
        <Swords class="h-3.5 w-3.5" />
        攻擊打擊
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="activeMode === 'matrix'"
        @click="activeMode = 'matrix'"
        :class="activeMode === 'matrix'
          ? 'bg-amber-400 text-slate-950 shadow-sm'
          : 'text-slate-300 hover:bg-slate-800/70'"
        class="flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition active:scale-[0.98]"
      >
        <Grid3x3 class="h-3.5 w-3.5" />
        18×18 總表
      </button>
    </div>

    <!-- ========================================== -->
    <!-- 模式 A：防守查弱點（支援單/雙屬性） -->
    <!-- ========================================== -->
    <div v-if="activeMode === 'defense'" class="space-y-4">
      <!-- 屬性選擇卡片 -->
      <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 shadow-lg shadow-black/30">
        <!-- 已選槽位 -->
        <div class="flex items-center gap-2">
          <button
            type="button"
            @click="activeDefSlot = 1"
            :aria-pressed="activeDefSlot === 1"
            :class="[
              defMeta1.bg,
              defMeta1.border,
              activeDefSlot === 1 ? 'ring-2 ring-sky-400' : 'opacity-85 hover:opacity-100'
            ]"
            class="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition active:scale-[0.98]"
          >
            <div class="min-w-0">
              <div class="text-[10px] font-medium text-slate-300/80">第 1 防守屬性</div>
              <div class="mt-0.5 flex items-center gap-1.5">
                <span :class="defMeta1.dot" class="h-2 w-2 shrink-0 rounded-full" />
                <span :class="defMeta1.text" class="truncate text-sm font-bold">{{ defMeta1.zh }}</span>
                <span class="hidden truncate text-[10px] text-slate-400 sm:inline">{{ defMeta1.en }}</span>
              </div>
            </div>
            <span
              v-if="activeDefSlot === 1"
              class="shrink-0 rounded-md bg-sky-400/20 px-1.5 py-0.5 text-[9px] font-bold text-sky-300"
            >
              選取中
            </span>
          </button>

          <button
            type="button"
            @click="swapDefenseTypes"
            :disabled="!defType2"
            aria-label="互換第一與第二防守屬性"
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 text-slate-300 transition active:scale-95 disabled:opacity-35"
          >
            <ArrowLeftRight class="h-4 w-4" />
          </button>

          <div class="relative min-w-0 flex-1">
            <button
              type="button"
              @click="activeDefSlot = 2"
              :aria-pressed="activeDefSlot === 2"
              :class="[
                defMeta2 ? defMeta2.bg : 'bg-slate-950',
                defMeta2 ? defMeta2.border : 'border-dashed border-slate-700',
                activeDefSlot === 2 ? 'ring-2 ring-sky-400' : 'opacity-85 hover:opacity-100'
              ]"
              class="flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 pr-8 text-left transition active:scale-[0.98]"
            >
              <div class="min-w-0">
                <div class="text-[10px] font-medium text-slate-300/80">第 2 屬性（選填）</div>
                <div v-if="defMeta2" class="mt-0.5 flex items-center gap-1.5">
                  <span :class="defMeta2.dot" class="h-2 w-2 shrink-0 rounded-full" />
                  <span :class="defMeta2.text" class="truncate text-sm font-bold">{{ defMeta2.zh }}</span>
                </div>
                <div v-else class="mt-0.5 text-sm font-medium text-slate-500">無（單屬性）</div>
              </div>
            </button>
            <button
              v-if="defType2"
              type="button"
              @click.stop="clearDefenseType2"
              aria-label="清除第二防守屬性"
              class="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <X class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <p class="mt-2 text-[10px] text-slate-400">
          點選下方屬性填入「{{ activeDefSlot === 1 ? '第 1 屬性' : '第 2 屬性（再點相同屬性可設為單屬性）' }}」
        </p>

        <!-- 18 種屬性選擇網格 -->
        <div class="mt-2.5 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          <button
            v-for="t in ALL_TYPES"
            :key="t.key"
            type="button"
            @click="handleDefenseTypePick(t.key)"
            :class="[
              t.bg,
              t.text,
              t.border,
              defType1 === t.key || defType2 === t.key
                ? 'ring-2 ring-white/85 brightness-110'
                : 'opacity-80 hover:opacity-100'
            ]"
            class="flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-bold transition active:scale-95"
          >
            <span :class="t.dot" class="h-2 w-2 shrink-0 rounded-full" />
            <span class="truncate">{{ t.zh }}</span>
          </button>
        </div>

        <!-- 熱門雙屬性快捷 -->
        <div class="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
          <span class="flex shrink-0 items-center gap-1 text-[10px] text-slate-500">
            <Sparkles class="h-3 w-3 text-amber-400" />
            常見：
          </span>
          <button
            v-for="combo in POPULAR_DEFENSE_COMBOS"
            :key="combo.label"
            type="button"
            @click="setDefenseTypes(combo.types[0], combo.types[1] || null)"
            :class="isDefenseComboActive(combo)
              ? 'border-sky-500/60 bg-sky-500/20 text-sky-200'
              : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700'"
            class="shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition active:scale-95"
          >
            {{ combo.label }}
          </button>
        </div>
      </div>

      <!-- 弱點與抗性結果卡片 -->
      <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 shadow-lg shadow-black/30">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-sm font-bold text-white">防禦分析：</span>
              <span
                :class="[defMeta1.bg, defMeta1.text, defMeta1.border]"
                class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold"
              >
                <span :class="defMeta1.dot" class="h-1.5 w-1.5 rounded-full" />
                {{ defMeta1.zh }}
              </span>
              <span v-if="defMeta2" class="text-xs text-slate-500">/</span>
              <span
                v-if="defMeta2"
                :class="[defMeta2.bg, defMeta2.text, defMeta2.border]"
                class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold"
              >
                <span :class="defMeta2.dot" class="h-1.5 w-1.5 rounded-full" />
                {{ defMeta2.zh }}
              </span>
            </div>
            <div class="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
              <span>弱點 <strong class="font-mono text-rose-300">{{ defenseCounts.weakTotal }}</strong></span>
              <span>抗性 <strong class="font-mono text-emerald-300">{{ defenseCounts.resistTotal }}</strong></span>
              <span>一般 <strong class="font-mono text-slate-200">{{ defenseCounts.neutralTotal }}</strong></span>
            </div>
          </div>

          <button
            type="button"
            @click="copyDefenseSummary"
            class="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition active:scale-95 hover:border-sky-500/60"
          >
            <Copy class="h-3.5 w-3.5" />
            複製摘要
          </button>
        </div>

        <!-- 倍率分組列表 -->
        <div class="mt-3 space-y-2.5">
          <div
            v-for="group in visibleDefenseGroups"
            :key="group.key"
            :class="group.containerClass"
            class="rounded-xl border p-3"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span
                  :class="group.badgeClass"
                  class="rounded-md border px-2 py-0.5 font-mono text-xs font-extrabold"
                >
                  {{ group.badge }}
                </span>
                <span class="text-xs font-bold text-white">{{ group.title }}</span>
                <span class="font-mono text-[10px] text-slate-400">({{ group.items.length }})</span>
              </div>
              <span class="text-[10px] text-slate-400">{{ group.hint }}</span>
            </div>

            <div class="mt-2.5 flex flex-wrap gap-1.5">
              <button
                v-for="entry in group.items"
                :key="entry.key"
                type="button"
                @click="inspectAsAttacker(entry.key)"
                :class="[entry.bg, entry.text, entry.border]"
                class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition active:scale-95 hover:brightness-110"
                :title="`點擊改查「${entry.zh}」攻擊打擊面`"
              >
                <span :class="entry.dot" class="h-2 w-2 rounded-full" />
                <span>{{ entry.zh }}</span>
              </button>
            </div>
          </div>
        </div>

        <!-- 一般傷害 1.0×（可折疊） -->
        <div class="mt-3 rounded-xl border border-slate-800 bg-slate-950/70">
          <button
            type="button"
            @click="showNeutralDef = !showNeutralDef"
            class="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs font-medium text-slate-300"
          >
            <span class="flex items-center gap-2">
              <span class="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-300">
                1.0×
              </span>
              一般傷害（{{ defenseProfile.neutral.length }} 項）
            </span>
            <ChevronUp v-if="showNeutralDef" class="h-4 w-4 text-slate-400" />
            <ChevronDown v-else class="h-4 w-4 text-slate-400" />
          </button>

          <div v-if="showNeutralDef" class="flex flex-wrap gap-1.5 border-t border-slate-800/80 px-3 pb-3 pt-2.5">
            <button
              v-for="entry in defenseProfile.neutral"
              :key="entry.key"
              type="button"
              @click="inspectAsAttacker(entry.key)"
              :class="[entry.bg, entry.text, entry.border]"
              class="inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold opacity-85 transition hover:opacity-100 active:scale-95"
            >
              <span :class="entry.dot" class="h-1.5 w-1.5 rounded-full" />
              {{ entry.zh }}
            </button>
          </div>
        </div>

        <p class="mt-2.5 text-[10px] text-slate-500">
          提示：點擊上方任一屬性標籤，可直接切換至「攻擊打擊」查看該屬性可剋制對象。
        </p>
      </div>
    </div>

    <!-- ========================================== -->
    <!-- 模式 B：攻擊查剋制 / 雙招打擊面分析 -->
    <!-- ========================================== -->
    <div v-else-if="activeMode === 'attack'" class="space-y-4">
      <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 shadow-lg shadow-black/30">
        <!-- 招式屬性槽位 -->
        <div class="flex items-center gap-2">
          <button
            type="button"
            @click="activeAtkSlot = 1"
            :aria-pressed="activeAtkSlot === 1"
            :class="[
              atkMeta1.bg,
              atkMeta1.border,
              activeAtkSlot === 1 ? 'ring-2 ring-rose-400' : 'opacity-85 hover:opacity-100'
            ]"
            class="flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition active:scale-[0.98]"
          >
            <div class="min-w-0">
              <div class="text-[10px] font-medium text-slate-300/80">第 1 招屬性</div>
              <div class="mt-0.5 flex items-center gap-1.5">
                <span :class="atkMeta1.dot" class="h-2 w-2 shrink-0 rounded-full" />
                <span :class="atkMeta1.text" class="truncate text-sm font-bold">{{ atkMeta1.zh }}</span>
              </div>
            </div>
            <span
              v-if="activeAtkSlot === 1"
              class="shrink-0 rounded-md bg-rose-400/20 px-1.5 py-0.5 text-[9px] font-bold text-rose-200"
            >
              選取中
            </span>
          </button>

          <button
            type="button"
            @click="swapAttackTypes"
            :disabled="!atkType2"
            aria-label="互換第一與第二招式屬性"
            class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 text-slate-300 transition active:scale-95 disabled:opacity-35"
          >
            <ArrowLeftRight class="h-4 w-4" />
          </button>

          <div class="relative min-w-0 flex-1">
            <button
              type="button"
              @click="activeAtkSlot = 2"
              :aria-pressed="activeAtkSlot === 2"
              :class="[
                atkMeta2 ? atkMeta2.bg : 'bg-slate-950',
                atkMeta2 ? atkMeta2.border : 'border-dashed border-slate-700',
                activeAtkSlot === 2 ? 'ring-2 ring-rose-400' : 'opacity-85 hover:opacity-100'
              ]"
              class="flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 pr-8 text-left transition active:scale-[0.98]"
            >
              <div class="min-w-0">
                <div class="text-[10px] font-medium text-slate-300/80">第 2 招（雙招配招）</div>
                <div v-if="atkMeta2" class="mt-0.5 flex items-center gap-1.5">
                  <span :class="atkMeta2.dot" class="h-2 w-2 shrink-0 rounded-full" />
                  <span :class="atkMeta2.text" class="truncate text-sm font-bold">{{ atkMeta2.zh }}</span>
                </div>
                <div v-else class="mt-0.5 text-sm font-medium text-slate-500">無（單招分析）</div>
              </div>
            </button>
            <button
              v-if="atkType2"
              type="button"
              @click.stop="clearAttackType2"
              aria-label="清除第二招屬性"
              class="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <X class="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <p class="mt-2 text-[10px] text-slate-400">
          點選下方屬性填入「{{ activeAtkSlot === 1 ? '第 1 招屬性' : '第 2 招屬性（評估 PvP 雙招最佳打擊面）' }}」
        </p>

        <!-- 18 種屬性選擇網格 -->
        <div class="mt-2.5 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          <button
            v-for="t in ALL_TYPES"
            :key="t.key"
            type="button"
            @click="handleAttackTypePick(t.key)"
            :class="[
              t.bg,
              t.text,
              t.border,
              atkType1 === t.key || atkType2 === t.key
                ? 'ring-2 ring-white/85 brightness-110'
                : 'opacity-80 hover:opacity-100'
            ]"
            class="flex items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-xs font-bold transition active:scale-95"
          >
            <span :class="t.dot" class="h-2 w-2 shrink-0 rounded-full" />
            <span class="truncate">{{ t.zh }}</span>
          </button>
        </div>

        <!-- 熱門招式組合快捷 -->
        <div class="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1">
          <span class="flex shrink-0 items-center gap-1 text-[10px] text-slate-500">
            <Sparkles class="h-3 w-3 text-amber-400" />
            常見：
          </span>
          <button
            v-for="combo in POPULAR_ATTACK_COMBOS"
            :key="combo.label"
            type="button"
            @click="setAttackTypes(combo.types[0], combo.types[1] || null)"
            :class="isAttackComboActive(combo)
              ? 'border-rose-400/60 bg-rose-500/20 text-rose-200'
              : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700'"
            class="shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition active:scale-95"
          >
            {{ combo.label }}
          </button>
        </div>
      </div>

      <!-- 打擊面分析結果 -->
      <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5 shadow-lg shadow-black/30">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div class="flex flex-wrap items-center gap-1.5">
              <span class="text-sm font-bold text-white">
                {{ isDualMove ? '雙招最佳打擊面：' : '單招打擊面：' }}
              </span>
              <span
                :class="[atkMeta1.bg, atkMeta1.text, atkMeta1.border]"
                class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold"
              >
                <span :class="atkMeta1.dot" class="h-1.5 w-1.5 rounded-full" />
                {{ atkMeta1.zh }}
              </span>
              <span v-if="isDualMove" class="text-xs text-slate-500">+</span>
              <span
                v-if="isDualMove && atkMeta2"
                :class="[atkMeta2.bg, atkMeta2.text, atkMeta2.border]"
                class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold"
              >
                <span :class="atkMeta2.dot" class="h-1.5 w-1.5 rounded-full" />
                {{ atkMeta2.zh }}
              </span>
            </div>

            <div class="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
              <span>可剋制 <strong class="font-mono text-rose-300">{{ attackAnalysis.superEffective.length }}/18</strong></span>
              <span>一般 <strong class="font-mono text-slate-200">{{ attackAnalysis.neutral.length }}/18</strong></span>
              <span>被抗 <strong class="font-mono text-emerald-300">{{ attackAnalysis.resistedAll.length }}/18</strong></span>
            </div>
          </div>

          <button
            type="button"
            @click="copyAttackSummary"
            class="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 transition active:scale-95 hover:border-rose-400/60"
          >
            <Copy class="h-3.5 w-3.5" />
            複製摘要
          </button>
        </div>

        <!-- 效果絕佳 1.6× -->
        <div
          v-if="attackAnalysis.superEffective.length > 0"
          class="mt-3 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3"
        >
          <div class="flex items-center gap-2">
            <span class="rounded-md border border-rose-400/45 bg-rose-500/20 px-2 py-0.5 font-mono text-xs font-extrabold text-rose-200">
              1.6×
            </span>
            <span class="text-xs font-bold text-white">效果絕佳（剋制）</span>
            <span class="font-mono text-[10px] text-slate-400">({{ attackAnalysis.superEffective.length }})</span>
          </div>

          <div class="mt-2.5 flex flex-wrap gap-1.5">
            <button
              v-for="entry in attackAnalysis.superEffective"
              :key="entry.key"
              type="button"
              @click="inspectAsDefender(entry.key)"
              :class="[entry.bg, entry.text, entry.border]"
              class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition active:scale-95 hover:brightness-110"
            >
              <span :class="entry.dot" class="h-2 w-2 rounded-full" />
              <span>{{ entry.zh }}</span>
              <span
                v-if="isDualMove"
                class="rounded bg-black/35 px-1 py-0.5 text-[9px] font-semibold text-slate-200"
              >
                {{ entry.sourceTag }}
              </span>
            </button>
          </div>
        </div>

        <!-- 雙招盲點：兩招皆被抗 -->
        <template v-if="isDualMove">
          <div
            v-if="attackAnalysis.resistedAll.length > 0"
            class="mt-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3"
          >
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="rounded-md border border-emerald-400/45 bg-emerald-500/20 px-2 py-0.5 font-mono text-xs font-extrabold text-emerald-200">
                  ≤0.625×
                </span>
                <span class="text-xs font-bold text-white">兩招皆被抗（盲點屬性）</span>
                <span class="font-mono text-[10px] text-slate-400">({{ attackAnalysis.resistedAll.length }})</span>
              </div>
              <span class="text-[10px] text-slate-400">遇上這些屬性建議換角</span>
            </div>

            <div class="mt-2.5 flex flex-wrap gap-1.5">
              <button
                v-for="entry in attackAnalysis.resistedAll"
                :key="entry.key"
                type="button"
                @click="inspectAsDefender(entry.key)"
                :class="[entry.bg, entry.text, entry.border]"
                class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition active:scale-95 hover:brightness-110"
              >
                <span :class="entry.dot" class="h-2 w-2 rounded-full" />
                <span>{{ entry.zh }}</span>
                <span class="font-mono text-[9px] text-slate-200/80">{{ entry.label }}</span>
              </button>
            </div>
          </div>

          <div
            v-else
            class="mt-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2.5 text-xs font-medium text-emerald-200"
          >
            無全抗盲點！此雙招組合面對所有 18 種單一屬性都能至少打出 1.0× 一般傷害。
          </div>
        </template>

        <!-- 單招模式：分開顯示雙抗(免疫)與單抗 -->
        <template v-else>
          <div
            v-if="attackAnalysis.doubleResist.length > 0"
            class="mt-2.5 rounded-xl border border-cyan-500/35 bg-cyan-500/10 p-3"
          >
            <div class="flex items-center gap-2">
              <span class="rounded-md border border-cyan-400/45 bg-cyan-500/20 px-2 py-0.5 font-mono text-xs font-extrabold text-cyan-200">
                0.391×
              </span>
              <span class="text-xs font-bold text-white">雙重抗性 / 原作免疫</span>
              <span class="font-mono text-[10px] text-slate-400">({{ attackAnalysis.doubleResist.length }})</span>
            </div>

            <div class="mt-2.5 flex flex-wrap gap-1.5">
              <button
                v-for="entry in attackAnalysis.doubleResist"
                :key="entry.key"
                type="button"
                @click="inspectAsDefender(entry.key)"
                :class="[entry.bg, entry.text, entry.border]"
                class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition active:scale-95 hover:brightness-110"
              >
                <span :class="entry.dot" class="h-2 w-2 rounded-full" />
                <span>{{ entry.zh }}</span>
              </button>
            </div>
          </div>

          <div
            v-if="attackAnalysis.notVeryEffective.length > 0"
            class="mt-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3"
          >
            <div class="flex items-center gap-2">
              <span class="rounded-md border border-emerald-400/45 bg-emerald-500/20 px-2 py-0.5 font-mono text-xs font-extrabold text-emerald-200">
                0.625×
              </span>
              <span class="text-xs font-bold text-white">效果不佳（被抗）</span>
              <span class="font-mono text-[10px] text-slate-400">({{ attackAnalysis.notVeryEffective.length }})</span>
            </div>

            <div class="mt-2.5 flex flex-wrap gap-1.5">
              <button
                v-for="entry in attackAnalysis.notVeryEffective"
                :key="entry.key"
                type="button"
                @click="inspectAsDefender(entry.key)"
                :class="[entry.bg, entry.text, entry.border]"
                class="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition active:scale-95 hover:brightness-110"
              >
                <span :class="entry.dot" class="h-2 w-2 rounded-full" />
                <span>{{ entry.zh }}</span>
              </button>
            </div>
          </div>
        </template>

        <!-- 一般傷害 1.0×（可折疊） -->
        <div class="mt-3 rounded-xl border border-slate-800 bg-slate-950/70">
          <button
            type="button"
            @click="showNeutralAtk = !showNeutralAtk"
            class="flex w-full items-center justify-between px-3 py-2.5 text-left text-xs font-medium text-slate-300"
          >
            <span class="flex items-center gap-2">
              <span class="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-300">
                1.0×
              </span>
              一般傷害（{{ attackAnalysis.neutral.length }} 項）
            </span>
            <ChevronUp v-if="showNeutralAtk" class="h-4 w-4 text-slate-400" />
            <ChevronDown v-else class="h-4 w-4 text-slate-400" />
          </button>

          <div v-if="showNeutralAtk" class="flex flex-wrap gap-1.5 border-t border-slate-800/80 px-3 pb-3 pt-2.5">
            <button
              v-for="entry in attackAnalysis.neutral"
              :key="entry.key"
              type="button"
              @click="inspectAsDefender(entry.key)"
              :class="[entry.bg, entry.text, entry.border]"
              class="inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold opacity-85 transition hover:opacity-100 active:scale-95"
            >
              <span :class="entry.dot" class="h-1.5 w-1.5 rounded-full" />
              {{ entry.zh }}
            </button>
          </div>
        </div>
      </div>

      <!-- 快速對決試算（測單/雙招打目標雙屬性） -->
      <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
        <div class="text-xs font-bold text-white">快速對決試算（對目標單 / 雙屬性）</div>
        <div class="mt-2.5 grid grid-cols-2 gap-2">
          <label class="block">
            <span class="text-[10px] text-slate-400">對手第 1 屬性</span>
            <select
              v-model="duelDef1"
              class="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs font-medium text-white outline-none focus:border-sky-500"
            >
              <option v-for="t in ALL_TYPES" :key="t.key" :value="t.key">
                {{ t.zh }} ({{ t.en }})
              </option>
            </select>
          </label>
          <label class="block">
            <span class="text-[10px] text-slate-400">對手第 2 屬性（選填）</span>
            <select
              v-model="duelDef2"
              class="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs font-medium text-white outline-none focus:border-sky-500"
            >
              <option :value="null">無（單屬性）</option>
              <option
                v-for="t in ALL_TYPES"
                :key="t.key"
                :value="t.key"
                :disabled="t.key === duelDef1"
              >
                {{ t.zh }} ({{ t.en }})
              </option>
            </select>
          </label>
        </div>

        <div class="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 p-3">
          <div class="space-y-1 text-xs">
            <div class="flex items-center gap-2">
              <span :class="[atkMeta1.bg, atkMeta1.text, atkMeta1.border]" class="rounded border px-1.5 py-0.5 text-[11px] font-bold">
                {{ atkMeta1.zh }}
              </span>
              <span class="text-slate-500">→</span>
              <span class="font-mono font-bold text-white">{{ formatMultiplier(duelResult.m1) }}</span>
            </div>
            <div v-if="isDualMove && atkMeta2 && duelResult.m2 !== null" class="flex items-center gap-2">
              <span :class="[atkMeta2.bg, atkMeta2.text, atkMeta2.border]" class="rounded border px-1.5 py-0.5 text-[11px] font-bold">
                {{ atkMeta2.zh }}
              </span>
              <span class="text-slate-500">→</span>
              <span class="font-mono font-bold text-white">{{ formatMultiplier(duelResult.m2) }}</span>
            </div>
          </div>

          <div class="text-right">
            <div class="font-mono text-xl font-black text-amber-300">{{ duelResult.bestLabel }}</div>
            <div class="text-[10px] text-slate-400">{{ duelResult.description }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- ========================================== -->
    <!-- 模式 C：18×18 完整屬性相剋總表 -->
    <!-- ========================================== -->
    <div v-else class="space-y-3">
      <!-- 點擊檢視列 -->
      <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-3 shadow-lg shadow-black/30">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-1.5 text-xs">
            <span class="text-[10px] text-slate-400">攻</span>
            <span
              :class="[inspectorInfo.atk.bg, inspectorInfo.atk.text, inspectorInfo.atk.border]"
              class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-bold"
            >
              <span :class="inspectorInfo.atk.dot" class="h-1.5 w-1.5 rounded-full" />
              {{ inspectorInfo.atk.zh }}
            </span>
            <span class="text-slate-500">→</span>
            <span class="text-[10px] text-slate-400">防</span>
            <span
              :class="[inspectorInfo.def.bg, inspectorInfo.def.text, inspectorInfo.def.border]"
              class="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-bold"
            >
              <span :class="inspectorInfo.def.dot" class="h-1.5 w-1.5 rounded-full" />
              {{ inspectorInfo.def.zh }}
            </span>
            <span class="font-mono text-sm font-black text-amber-300">
              {{ inspectorInfo.label }}
            </span>
            <span class="text-[11px] text-slate-300">{{ inspectorInfo.description }}</span>
          </div>

          <div class="flex items-center gap-1.5">
            <button
              type="button"
              @click="inspectAsDefender(inspectorInfo.def.key)"
              class="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] font-medium text-sky-300 active:scale-95"
            >
              查防守
            </button>
            <button
              type="button"
              @click="inspectAsAttacker(inspectorInfo.atk.key)"
              class="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[10px] font-medium text-rose-300 active:scale-95"
            >
              查攻擊
            </button>
          </div>
        </div>

        <!-- 篩選列 -->
        <div class="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-2.5">
          <span class="flex items-center gap-1 text-[10px] text-slate-400">
            <Filter class="h-3 w-3" />
            醒目顯示：
          </span>
          <button
            v-for="f in MATRIX_FILTERS"
            :key="f.key"
            type="button"
            @click="matrixFilter = f.key"
            :class="matrixFilter === f.key
              ? 'border-amber-400/60 bg-amber-400/20 text-amber-200'
              : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'"
            class="rounded-lg border px-2 py-0.5 text-[10px] font-medium transition active:scale-95"
          >
            {{ f.label }}
          </button>
        </div>
      </div>

      <!-- 圖例 -->
      <div class="flex flex-wrap items-center gap-3 px-1 text-[10px] text-slate-400">
        <span class="inline-flex items-center gap-1">
          <span class="h-3 w-3 rounded border border-rose-400/40 bg-rose-500/30" />
          1.6 效果絕佳
        </span>
        <span class="inline-flex items-center gap-1">
          <span class="h-3 w-3 rounded border border-slate-700 bg-slate-950" />
          · 一般 1.0
        </span>
        <span class="inline-flex items-center gap-1">
          <span class="h-3 w-3 rounded border border-emerald-400/40 bg-emerald-500/25" />
          0.625 效果不佳
        </span>
        <span class="inline-flex items-center gap-1">
          <span class="h-3 w-3 rounded border border-cyan-400/40 bg-cyan-500/30" />
          0.391 雙抗 / 免疫
        </span>
      </div>

      <!-- 捲動矩陣表格 -->
      <div class="matrix-scroll max-h-[62vh] overflow-auto rounded-2xl border border-slate-800 bg-slate-950 shadow-lg shadow-black/40">
        <table class="border-collapse text-center text-[10px] tabular-nums">
          <thead>
            <tr>
              <th
                class="sticky left-0 top-0 z-20 min-w-[44px] border-b border-r border-slate-700 bg-slate-900 px-1 py-1.5 text-[9px] font-bold leading-tight text-slate-300"
              >
                <div>攻↘</div>
                <div>防→</div>
              </th>
              <th
                v-for="def in ALL_TYPES"
                :key="def.key"
                @click="selectMatrixCell(selectedCell.atk, def.key)"
                :title="`${def.zh} (${def.en}) 防守`"
                :class="selectedCell.def === def.key ? 'ring-2 ring-inset ring-amber-400/80' : ''"
                class="sticky top-0 z-10 min-w-[40px] cursor-pointer border-b border-r border-slate-800 bg-slate-900 p-1"
              >
                <span
                  :class="[def.bg, def.text, def.border]"
                  class="inline-flex h-6 w-6 items-center justify-center rounded-md border text-[10px] font-bold"
                >
                  {{ getShortZh(def.key) }}
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in matrixRows" :key="row.atk.key">
              <th
                @click="selectMatrixCell(row.atk.key, selectedCell.def)"
                :title="`${row.atk.zh} (${row.atk.en}) 攻擊`"
                :class="selectedCell.atk === row.atk.key ? 'ring-2 ring-inset ring-amber-400/80' : ''"
                class="sticky left-0 z-10 min-w-[44px] cursor-pointer border-b border-r border-slate-800 bg-slate-900 p-1"
              >
                <span
                  :class="[row.atk.bg, row.atk.text, row.atk.border]"
                  class="inline-flex h-6 w-6 items-center justify-center rounded-md border text-[10px] font-bold"
                >
                  {{ getShortZh(row.atk.key) }}
                </span>
              </th>
              <td
                v-for="cell in row.cells"
                :key="cell.defKey"
                @click="selectMatrixCell(cell.atkKey, cell.defKey)"
                :class="getMatrixCellClass(cell)"
                class="h-8 min-w-[40px] cursor-pointer border-b border-r border-slate-800/70 px-0.5 text-[9px] transition-opacity"
              >
                {{ cell.shortLabel }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p class="px-1 text-[10px] text-slate-500">
        總表顯示「單一屬性 × 單一屬性」倍率；若需查詢雙屬性疊加倍率（2.56× / 0.244×），請切換至「防守弱點」分頁。
      </p>
    </div>

    <!-- ========================================== -->
    <!-- Pokémon GO 倍率規則說明（可折疊） -->
    <!-- ========================================== -->
    <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
      <button
        type="button"
        @click="showRulesInfo = !showRulesInfo"
        class="flex w-full items-center justify-between text-left"
      >
        <span class="flex items-center gap-1.5 text-xs font-bold text-slate-200">
          <Info class="h-4 w-4 text-sky-400" />
          Pokémon GO 屬性倍率與本傳差異說明
        </span>
        <ChevronUp v-if="showRulesInfo" class="h-4 w-4 text-slate-400" />
        <ChevronDown v-else class="h-4 w-4 text-slate-400" />
      </button>

      <div v-if="showRulesInfo" class="mt-3 space-y-1.5 border-t border-slate-800/80 pt-3 text-[11px] leading-relaxed text-slate-300">
        <p>• <strong class="text-rose-300">效果絕佳：1.6×</strong>（雙屬性皆弱點時為 1.6² = <strong class="font-mono text-rose-200">2.56×</strong>）</p>
        <p>• <strong class="text-slate-200">一般傷害：1.0×</strong>（若一屬性剋制、另一屬性抗性，1.6 × 0.625 = 1.0× 互相抵銷）</p>
        <p>• <strong class="text-emerald-300">效果不佳：0.625×</strong>（雙屬性皆抗性時為 0.625² = <strong class="font-mono text-cyan-200">0.390625×</strong>）</p>
        <p>• <strong class="text-cyan-300">原作免疫：0.390625×</strong>（Pokémon GO 無 0 傷害免疫，改計為雙重抗性）</p>
        <p>• <strong class="text-fuchsia-300">三重抗性：0.244140625×</strong>（免疫疊加抗性，例如電打「龍 + 地面」烈咬陸鯊）</p>
        <p>• <strong class="text-amber-300">屬性一致加成（STAB）：×1.2</strong>（招式與自身屬性相同時額外乘算，不計入相剋表）</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.matrix-scroll::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

.matrix-scroll::-webkit-scrollbar-track {
  background: #020617;
}

.matrix-scroll::-webkit-scrollbar-thumb {
  background: #334155;
  border-radius: 9999px;
}

.matrix-scroll::-webkit-scrollbar-thumb:hover {
  background: #475569;
}
</style>
