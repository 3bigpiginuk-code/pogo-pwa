import typeChart from '../data/typeChart.json'

/**
 * 18 種屬性完整中英文對照與 Tailwind 深色高對比色票設定
 */
export const ALL_TYPES = [
  { key: 'normal', zh: '一般', en: 'Normal', bg: 'bg-stone-500/20', text: 'text-stone-300', border: 'border-stone-500/40', dot: 'bg-stone-400' },
  { key: 'fire', zh: '火', en: 'Fire', bg: 'bg-orange-500/20', text: 'text-orange-300', border: 'border-orange-500/40', dot: 'bg-orange-500' },
  { key: 'water', zh: '水', en: 'Water', bg: 'bg-sky-500/20', text: 'text-sky-300', border: 'border-sky-500/40', dot: 'bg-sky-400' },
  { key: 'electric', zh: '電', en: 'Electric', bg: 'bg-amber-400/20', text: 'text-amber-300', border: 'border-amber-400/40', dot: 'bg-amber-400' },
  { key: 'grass', zh: '草', en: 'Grass', bg: 'bg-emerald-500/20', text: 'text-emerald-300', border: 'border-emerald-500/40', dot: 'bg-emerald-400' },
  { key: 'ice', zh: '冰', en: 'Ice', bg: 'bg-cyan-400/20', text: 'text-cyan-200', border: 'border-cyan-400/40', dot: 'bg-cyan-300' },
  { key: 'fighting', zh: '格鬥', en: 'Fighting', bg: 'bg-red-600/20', text: 'text-red-300', border: 'border-red-600/40', dot: 'bg-red-500' },
  { key: 'poison', zh: '毒', en: 'Poison', bg: 'bg-purple-500/20', text: 'text-purple-300', border: 'border-purple-500/40', dot: 'bg-purple-400' },
  { key: 'ground', zh: '地面', en: 'Ground', bg: 'bg-yellow-600/20', text: 'text-yellow-300', border: 'border-yellow-600/40', dot: 'bg-yellow-500' },
  { key: 'flying', zh: '飛行', en: 'Flying', bg: 'bg-indigo-400/20', text: 'text-indigo-200', border: 'border-indigo-400/40', dot: 'bg-indigo-400' },
  { key: 'psychic', zh: '超能力', en: 'Psychic', bg: 'bg-pink-500/20', text: 'text-pink-300', border: 'border-pink-500/40', dot: 'bg-pink-400' },
  { key: 'bug', zh: '蟲', en: 'Bug', bg: 'bg-lime-500/20', text: 'text-lime-300', border: 'border-lime-500/40', dot: 'bg-lime-400' },
  { key: 'rock', zh: '岩石', en: 'Rock', bg: 'bg-amber-700/25', text: 'text-amber-200', border: 'border-amber-600/40', dot: 'bg-amber-600' },
  { key: 'ghost', zh: '幽靈', en: 'Ghost', bg: 'bg-violet-600/25', text: 'text-violet-300', border: 'border-violet-500/40', dot: 'bg-violet-500' },
  { key: 'dragon', zh: '龍', en: 'Dragon', bg: 'bg-blue-600/25', text: 'text-blue-300', border: 'border-blue-500/40', dot: 'bg-blue-500' },
  { key: 'dark', zh: '惡', en: 'Dark', bg: 'bg-slate-600/35', text: 'text-slate-200', border: 'border-slate-500/50', dot: 'bg-slate-400' },
  { key: 'steel', zh: '鋼', en: 'Steel', bg: 'bg-zinc-400/20', text: 'text-zinc-200', border: 'border-zinc-400/40', dot: 'bg-zinc-300' },
  { key: 'fairy', zh: '妖精', en: 'Fairy', bg: 'bg-rose-400/20', text: 'text-rose-200', border: 'border-rose-400/40', dot: 'bg-rose-400' }
]

const TYPE_MAP = Object.fromEntries(ALL_TYPES.map((t) => [t.key, t]))

/**
 * 取得屬性中繼資料
 * @param {string} typeKey
 */
export function getTypeMeta(typeKey) {
  return TYPE_MAP[typeKey] || ALL_TYPES[0]
}

/**
 * 計算單一攻擊屬性對單/雙防守屬性的 Pokémon GO 實際倍率
 * @param {string} attackType 攻擊方屬性 key
 * @param {string} defenseType1 防守方第一屬性 key
 * @param {string|null} defenseType2 防守方第二屬性 key（可選）
 * @returns {number} 精確倍率（如 2.56, 1.6, 1, 0.625, 0.390625, 0.244140625）
 */
export function getDamageMultiplier(attackType, defenseType1, defenseType2 = null) {
  const m1 = typeChart[defenseType1]?.[attackType] ?? 1
  if (!defenseType2 || defenseType2 === defenseType1) {
    return Number(m1.toFixed(6))
  }
  const m2 = typeChart[defenseType2]?.[attackType] ?? 1
  return Number((m1 * m2).toFixed(6))
}

/**
 * 完整計算單/雙屬性防守方的弱點、中性與抗性分組
 * @param {string} type1 防守方第一屬性 key
 * @param {string|null} type2 防守方第二屬性 key（可選）
 */
export function analyzeDefenseProfile(type1, type2 = null) {
  const doubleWeak = [] // >= 2.56x (雙剋)
  const weak = []       // 1.6x (單剋)
  const neutral = []    // 1.0x (一般)
  const resist = []     // 0.625x (單抗)
  const doubleResist = [] // 0.390625x (雙抗或免疫)
  const tripleResist = [] // <= 0.25x (三抗，例如免疫+抗性)

  const allResults = ALL_TYPES.map((atkType) => {
    const multiplier = getDamageMultiplier(atkType.key, type1, type2)
    const entry = {
      ...atkType,
      multiplier,
      label: formatMultiplier(multiplier)
    }

    if (multiplier >= 2.5) {
      doubleWeak.push(entry)
    } else if (multiplier > 1.01) {
      weak.push(entry)
    } else if (multiplier >= 0.99) {
      neutral.push(entry)
    } else if (multiplier >= 0.5) {
      resist.push(entry)
    } else if (multiplier >= 0.3) {
      doubleResist.push(entry)
    } else {
      tripleResist.push(entry)
    }

    return entry
  })

  return {
    types: type2 && type2 !== type1 ? [type1, type2] : [type1],
    doubleWeak,
    weak,
    neutral,
    resist,
    doubleResist,
    tripleResist,
    allResults
  }
}

/**
 * 格式化倍率顯示文字
 * @param {number} m
 */
export function formatMultiplier(m) {
  if (m >= 2.5) return '2.56×'
  if (m > 1.01) return '1.6×'
  if (m >= 0.99) return '1.0×'
  if (m >= 0.5) return '0.625×'
  if (m >= 0.3) return '0.391×'
  return '0.244×'
}
