<script setup>
import { ref, computed, watch } from 'vue'
import {
  TrendingUp,
  Zap,
  Sparkles,
  Award,
  Search,
  AlertTriangle
} from 'lucide-vue-next'
import stardustTable from '../data/stardust.json'

// 接收來自 App.vue / IvCalculator 傳入的目標寶可夢等級
const props = defineProps({
  initialLevel: {
    type: Number,
    default: 20
  },
  initialTarget: {
    type: Number,
    default: 40
  }
})

// 內建熱門養成推薦清單（含 PvE/PvP 定位與 Elite TM 標註）
const BUILD_PRESETS = [
  {
    id: 'garchomp',
    name: '烈咬陸鯊',
    role: 'PvE 地面/龍系主力・大師聯盟',
    tier: 'S',
    fastMove: '泥巴射擊',
    chargedMoves: [
      { name: '大地之力', elite: true, note: '社群日限定（強烈建議）' },
      { name: '逆麟', elite: false, note: '龍系高傷害大招' }
    ],
    tip: 'Mega 形態為頂級地面/龍系打手，建議優先投資高 IV。'
  },
  {
    id: 'lucario',
    name: '路卡利歐',
    role: 'PvE 格鬥系 T0・道館/火箭隊萬用',
    tier: 'S+',
    fastMove: '發勁',
    fastElite: true,
    chargedMoves: [
      { name: '波導彈', elite: false, note: '頂級格鬥大招' },
      { name: '增強拳', elite: false, note: '火箭隊必備破盾招' }
    ],
    tip: '建議趁「利歐路」階段先開第二招（只要 10,000 星塵 / 25 糖果）。'
  },
  {
    id: 'tyranitar',
    name: '班基拉斯',
    role: 'PvE 惡系/岩石系雙修頂級打手',
    tier: 'S',
    fastMove: '咬住 / 擊落',
    fastElite: true,
    chargedMoves: [
      { name: '狂舞揮打', elite: false, note: '惡系頂級 DPS' },
      { name: '尖石攻擊', elite: false, note: '岩石系大招（需搭配擊落）' }
    ],
    tip: '擊落為 Elite TM 限定小招；若走惡系配置用咬住＋狂舞揮打即可，免消耗厲害券。'
  },
  {
    id: 'metagross',
    name: '巨金怪',
    role: 'PvE 鋼系王者・大師聯盟',
    tier: 'S+',
    fastMove: '子彈拳',
    chargedMoves: [
      { name: '彗星拳', elite: true, note: '社群日核心招式（必備）' },
      { name: '地震', elite: false, note: '反制鋼/火/電屬性' }
    ],
    tip: '沒有彗星拳的巨金怪戰力落差大，建議等活動進化或使用厲害一般招式學習器以外的特殊學習器。'
  },
  {
    id: 'swampert',
    name: '巨沼怪',
    role: 'PvP 全聯盟萬用・PvE 水系',
    tier: 'S',
    fastMove: '泥巴射擊',
    chargedMoves: [
      { name: '加農水炮', elite: true, note: '社群日核心招式' },
      { name: '地震 / 污泥波', elite: false, note: '依聯盟環境搭配' }
    ],
    tip: '高蓄氣節奏極快，超級/高級聯盟均為長期主流。'
  }
]

const currentLevel = ref(props.initialLevel)
const targetLevel = ref(props.initialTarget)
const variant = ref('normal') // 'normal' | 'shadow' | 'lucky' | 'purified'
const searchQuery = ref('')

// 監聽來自 IvCalculator 傳入的新等級（配合 App.vue 的 KeepAlive 即時更新滑桿）
watch(
  () => props.initialLevel,
  (newLv) => {
    if (typeof newLv === 'number' && newLv >= 1 && newLv <= 50) {
      currentLevel.value = newLv
      if (targetLevel.value <= newLv) {
        targetLevel.value = Math.min(50, Math.max(40, newLv))
      }
    }
  }
)

// 折扣倍率
const VARIANT_OPTIONS = [
  { key: 'normal', label: '一般', dustMult: 1, candyMult: 1, desc: '標準消耗' },
  { key: 'lucky', label: '亮晶晶', dustMult: 0.5, candyMult: 1, desc: '星塵 5 折' },
  { key: 'shadow', label: '暗影', dustMult: 1.2, candyMult: 1.2, desc: '星塵/糖果 1.2 倍' },
  { key: 'purified', label: '淨化', dustMult: 0.9, candyMult: 0.9, desc: '星塵/糖果 9 折' }
]

const activeVariant = computed(() =>
  VARIANT_OPTIONS.find((v) => v.key === variant.value) || VARIANT_OPTIONS[0]
)

// 計算強化總消耗
const upgradeCost = computed(() => {
  let stardust = 0
  let candy = 0
  let xlCandy = 0
  const start = Math.min(currentLevel.value, 50)
  const end = Math.min(targetLevel.value, 50)

  if (end <= start) {
    return { stardust: 0, candy: 0, xlCandy: 0, steps: 0 }
  }

  let steps = 0
  for (let lv = start; lv < end; lv += 0.5) {
    const key = lv.toFixed(1)
    const row = stardustTable[key]
    if (!row) continue
    stardust += Math.ceil(row.stardust * activeVariant.value.dustMult)
    candy += Math.ceil(row.candy * activeVariant.value.candyMult)
    xlCandy += Math.ceil(row.xlCandy * activeVariant.value.candyMult)
    steps += 1
  }

  return { stardust, candy, xlCandy, steps }
})

const filteredPresets = computed(() => {
  const q = searchQuery.value.trim().toLowerCase()
  if (!q) return BUILD_PRESETS
  return BUILD_PRESETS.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.role.toLowerCase().includes(q) ||
      p.fastMove.toLowerCase().includes(q) ||
      p.chargedMoves.some((m) => m.name.toLowerCase().includes(q))
  )
})

function setQuickRange(from, to) {
  currentLevel.value = from
  targetLevel.value = to
}
</script>

<template>
  <div class="mx-auto max-w-2xl space-y-4 px-3 pb-24 pt-2">
    <!-- 星塵與糖果預算計算機 -->
    <section class="space-y-3.5 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <div class="flex h-8 w-8 items-center justify-center rounded-xl border border-purple-500/30 bg-purple-500/15 text-purple-300">
            <TrendingUp class="h-4 w-4" />
          </div>
          <div>
            <h2 class="text-sm font-bold text-white">強化星塵與糖果計算機</h2>
            <p class="text-[10px] text-slate-400">支援 Lv.1～Lv.50、暗影 1.2x 與亮晶晶 0.5x</p>
          </div>
        </div>
      </div>

      <!-- 常用等級區間捷徑 -->
      <div class="flex flex-wrap gap-1.5">
        <button
          v-for="q in [
            { label: '團戰 Lv.20 → 40', from: 20, to: 40 },
            { label: '天氣加成 Lv.25 → 40', from: 25, to: 40 },
            { label: '滿級 Lv.40 → 50', from: 40, to: 50 },
            { label: '田野 Lv.15 → 40', from: 15, to: 40 }
          ]"
          :key="q.label"
          type="button"
          @click="setQuickRange(q.from, q.to)"
          class="rounded-lg border border-slate-700 bg-slate-950/70 px-2.5 py-1 text-[10px] font-medium text-slate-300 transition active:scale-95 hover:border-purple-500/40 hover:text-purple-200"
        >
          {{ q.label }}
        </button>
      </div>

      <!-- 狀態切換（一般/亮晶晶/暗影/淨化） -->
      <div class="grid grid-cols-4 gap-1.5 rounded-xl border border-slate-800 bg-slate-950/60 p-1">
        <button
          v-for="opt in VARIANT_OPTIONS"
          :key="opt.key"
          type="button"
          @click="variant = opt.key"
          :class="variant === opt.key
            ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
            : 'border-transparent text-slate-400 hover:text-slate-200'"
          class="rounded-lg border py-1.5 text-center text-[11px] font-bold transition"
        >
          <div>{{ opt.label }}</div>
          <div class="text-[9px] font-normal opacity-80">{{ opt.desc }}</div>
        </button>
      </div>

      <!-- 等級滑桿 -->
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label class="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/50 p-3">
          <div class="flex items-center justify-between text-xs">
            <span class="text-slate-400">目前等級</span>
            <span class="font-bold text-white">Lv. {{ currentLevel.toFixed(1) }}</span>
          </div>
          <input
            v-model.number="currentLevel"
            type="range"
            min="1"
            max="50"
            step="0.5"
            class="w-full accent-purple-400"
          />
        </label>

        <label class="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/50 p-3">
          <div class="flex items-center justify-between text-xs">
            <span class="text-slate-400">目標等級</span>
            <span class="font-bold text-purple-300">Lv. {{ targetLevel.toFixed(1) }}</span>
          </div>
          <input
            v-model.number="targetLevel"
            type="range"
            min="1"
            max="50"
            step="0.5"
            class="w-full accent-purple-400"
          />
        </label>
      </div>

      <!-- 計算結果卡片 -->
      <div class="grid grid-cols-3 gap-2">
        <div class="rounded-xl border border-amber-500/25 bg-amber-500/10 p-2.5 text-center">
          <div class="text-[10px] text-amber-200/80">所需星塵</div>
          <div class="mt-0.5 text-sm font-bold text-amber-300">
            {{ upgradeCost.stardust.toLocaleString() }}
          </div>
        </div>
        <div class="rounded-xl border border-sky-500/25 bg-sky-500/10 p-2.5 text-center">
          <div class="text-[10px] text-sky-200/80">一般糖果</div>
          <div class="mt-0.5 text-sm font-bold text-sky-300">
            {{ upgradeCost.candy.toLocaleString() }}
          </div>
        </div>
        <div class="rounded-xl border border-purple-500/25 bg-purple-500/10 p-2.5 text-center">
          <div class="text-[10px] text-purple-200/80">XL 糖果</div>
          <div class="mt-0.5 text-sm font-bold text-purple-300">
            {{ upgradeCost.xlCandy.toLocaleString() }}
          </div>
        </div>
      </div>

      <p v-if="targetLevel <= currentLevel" class="flex items-center gap-1.5 text-[11px] text-amber-300">
        <AlertTriangle class="h-3.5 w-3.5 shrink-0" />
        目標等級需高於目前等級，才會顯示強化消耗。
      </p>
    </section>

    <!-- 養成推薦與最佳配招速查 -->
    <section class="space-y-3">
      <div class="flex items-center justify-between gap-2 px-1">
        <h2 class="text-xs font-bold tracking-wide text-slate-300">熱門寶可夢養成與配招</h2>
        <span class="text-[10px] text-amber-300">★ 標記需 Elite TM</span>
      </div>

      <div class="relative">
        <Search class="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="搜尋寶可夢、定位或招式..."
          class="w-full rounded-xl border border-slate-800 bg-slate-900 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
        />
      </div>

      <div class="space-y-2.5">
        <article
          v-for="item in filteredPresets"
          :key="item.id"
          class="space-y-2 rounded-2xl border border-slate-800 bg-slate-900/75 p-3.5"
        >
          <div class="flex items-start justify-between gap-2">
            <div>
              <div class="flex items-center gap-2">
                <h3 class="text-sm font-bold text-white">{{ item.name }}</h3>
                <span class="rounded-md border border-purple-500/35 bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-bold text-purple-300">
                  {{ item.tier }}
                </span>
              </div>
              <p class="mt-0.5 text-[11px] text-slate-400">{{ item.role }}</p>
            </div>
            <Award class="h-4 w-4 shrink-0 text-amber-400" />
          </div>

          <div class="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            <div class="rounded-xl border border-slate-800 bg-slate-950/60 px-2.5 py-2 text-[11px]">
              <span class="text-slate-400">小招：</span>
              <span class="font-bold text-slate-100">{{ item.fastMove }}</span>
              <span
                v-if="item.fastElite"
                class="ml-1 inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-bold text-amber-300"
              >
                <Zap class="h-2.5 w-2.5" /> Elite TM
              </span>
            </div>

            <div class="space-y-1 rounded-xl border border-slate-800 bg-slate-950/60 px-2.5 py-2 text-[11px]">
              <div v-for="cm in item.chargedMoves" :key="cm.name" class="flex flex-wrap items-center gap-1">
                <span class="text-slate-400">大招：</span>
                <span class="font-bold text-slate-100">{{ cm.name }}</span>
                <span
                  v-if="cm.elite"
                  class="inline-flex items-center gap-0.5 rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-bold text-amber-300"
                >
                  <Sparkles class="h-2.5 w-2.5" /> Elite TM
                </span>
              </div>
            </div>
          </div>

          <p class="text-[11px] leading-relaxed text-slate-400">{{ item.tip }}</p>
        </article>
      </div>
    </section>
  </div>
</template>
