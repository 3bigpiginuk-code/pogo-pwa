import cpmData from '../data/cpm.json'
import stardustData from '../data/stardust.json'

/**
 * 支援的所有寶可夢等級（Lv.1 ~ Lv.51，含半級，共 101 筆）
 */
export const ALL_LEVELS = Array.from({ length: 101 }, (_, i) => 1 + i * 0.5)

/**
 * 對戰聯盟 CP 上限常數
 */
export const LEAGUE_CAPS = {
  little: 500,
  great: 1500,
  ultra: 2500,
  master: Infinity
}

/**
 * 常見遭遇等級標籤（田野調查、一般團戰/孵蛋、天氣加成團戰）
 */
export const ENCOUNTER_LEVELS = [
  { level: 15, key: 'research', label: '田野調查 / 特殊調查', shortLabel: 'Lv.15 任務' },
  { level: 20, key: 'raid', label: '一般團戰 / 孵蛋', shortLabel: 'Lv.20 團戰' },
  { level: 25, key: 'raidWeather', label: '天氣加成團戰', shortLabel: 'Lv.25 天氣' }
]

/**
 * 強化折扣／加成規則（對應 Pokémon GO 官方規則）
 */
export const VARIANT_MULTIPLIERS = {
  normal: { label: '一般', dust: 1.0, candy: 1.0, xlCandy: 1.0 },
  shadow: { label: '暗影', dust: 1.2, candy: 1.2, xlCandy: 1.2 },
  lucky: { label: '亮晶晶', dust: 0.5, candy: 1.0, xlCandy: 1.0 },
  purified: { label: '淨化', dust: 0.9, candy: 0.9, xlCandy: 0.9 }
}

/**
 * 將數字等級正規化為 JSON 查找鍵（例如 20 -> "20", 20.5 -> "20.5"）
 * @param {number} level
 * @returns {string}
 */
export function formatLevelKey(level) {
  const clamped = Math.max(1, Math.min(51, Math.round(Number(level) * 2) / 2))
  return Number.isInteger(clamped) ? String(clamped) : clamped.toFixed(1)
}

/**
 * 取得指定等級的 CPM（CP Multiplier）乘數
 * @param {number} level 1 ~ 51（支援半級）
 * @returns {number}
 */
export function getCpm(level) {
  const key = formatLevelKey(level)
  return cpmData[key] ?? cpmData['1']
}

/**
 * 計算寶可夢 CP（嚴格遵守 Pokémon GO 官方公式）
 * @param {{ atk: number, def: number, sta: number }} baseStats 基礎種族值
 * @param {{ atk: number, def: number, sta: number }} ivs 個體值（0 ~ 15）
 * @param {number} level 等級（1 ~ 51）
 * @returns {number}
 */
export function calculateCP(baseStats, ivs, level) {
  const cpm = getCpm(level)
  const totalAtk = baseStats.atk + ivs.atk
  const totalDef = baseStats.def + ivs.def
  const totalSta = baseStats.sta + ivs.sta
  return Math.max(
    10,
    Math.floor((totalAtk * Math.sqrt(totalDef) * Math.sqrt(totalSta) * Math.pow(cpm, 2)) / 10)
  )
}

/**
 * 計算寶可夢實際 HP
 * @param {number} baseSta 基礎耐力種族值
 * @param {number} ivSta 耐力個體值（0 ~ 15）
 * @param {number} level 等級（1 ~ 51）
 * @returns {number}
 */
export function calculateHP(baseSta, ivSta, level) {
  const cpm = getCpm(level)
  return Math.max(10, Math.floor((baseSta + ivSta) * cpm))
}

/**
 * 計算指定等級與 IV 下的實際能力值、CP、HP 與 Stat Product
 * @param {{ atk: number, def: number, sta: number }} baseStats
 * @param {{ atk: number, def: number, sta: number }} ivs
 * @param {number} level
 */
export function calculateRealStats(baseStats, ivs, level) {
  const clampedLevel = Math.max(1, Math.min(51, Math.round(Number(level) * 2) / 2))
  const cpm = getCpm(clampedLevel)
  const realAtk = (baseStats.atk + ivs.atk) * cpm
  const realDef = (baseStats.def + ivs.def) * cpm
  const realSta = (baseStats.sta + ivs.sta) * cpm
  const hp = Math.max(10, Math.floor(realSta))
  const cp = Math.max(
    10,
    Math.floor(((baseStats.atk + ivs.atk) * Math.sqrt(baseStats.def + ivs.def) * Math.sqrt(baseStats.sta + ivs.sta) * Math.pow(cpm, 2)) / 10)
  )
  const statProduct = realAtk * realDef * hp

  return {
    level: clampedLevel,
    cpm,
    cp,
    atk: Number(realAtk.toFixed(2)),
    def: Number(realDef.toFixed(2)),
    sta: Number(realSta.toFixed(2)),
    hp,
    statProduct: Number(statProduct.toFixed(2))
  }
}

/**
 * 計算 IV 百分比（0 ~ 100%）
 * @param {{ atk: number, def: number, sta: number }} ivs
 * @returns {number}
 */
export function getIvPercentage(ivs) {
  return Number((((ivs.atk + ivs.def + ivs.sta) / 45) * 100).toFixed(1))
}

/**
 * 取得田野調查（Lv.15）、一般團戰/孵蛋（Lv.20）、天氣加成團戰（Lv.25）的 CP 速查範圍表
 * 同時附帶 Lv.40 / Lv.50 / Lv.51 滿等 100% IV CP 供養成參考
 * @param {{ atk: number, def: number, sta: number }} baseStats
 */
export function getHundoCPTable(baseStats) {
  const hundoIV = { atk: 15, def: 15, sta: 15 }
  const floorIV = { atk: 10, def: 10, sta: 10 }

  const encounters = ENCOUNTER_LEVELS.map((item) => ({
    ...item,
    minCP: calculateCP(baseStats, floorIV, item.level),
    maxCP: calculateCP(baseStats, hundoIV, item.level)
  }))

  const maxLevels = [
    { level: 40, label: 'Lv.40 一般上限', cp: calculateCP(baseStats, hundoIV, 40) },
    { level: 50, label: 'Lv.50 XL 上限', cp: calculateCP(baseStats, hundoIV, 50) },
    { level: 51, label: 'Lv.51 最佳夥伴', cp: calculateCP(baseStats, hundoIV, 51) }
  ]

  return {
    encounters,
    maxLevels
  }
}

/**
 * 找出在指定 CP 上限與等級上限內，該組 IV 可達到的最高等級
 * @param {{ atk: number, def: number, sta: number }} baseStats
 * @param {{ atk: number, def: number, sta: number }} ivs
 * @param {number} cpCap 聯盟 CP 上限（如 1500、2500、Infinity）
 * @param {number} [maxLevel=50] 等級上限（50 或開啟夥伴加成 51）
 * @returns {number|null} 若 Lv.1 即超過 CP 上限則回傳 null
 */
export function getMaxLevelForCap(baseStats, ivs, cpCap, maxLevel = 50) {
  const cap = Number.isFinite(cpCap) ? cpCap : Infinity
  const topLevel = Math.max(1, Math.min(51, Math.round(maxLevel * 2) / 2))

  if (cap === Infinity) {
    return topLevel
  }

  for (let lv = topLevel; lv >= 1; lv -= 0.5) {
    if (calculateCP(baseStats, ivs, lv) <= cap) {
      return lv
    }
  }
  return null
}

/**
 * 遍歷 0~15 所有 IV 組合（4096 種），計算指定對戰聯盟的 PvP Stat Product 排名
 * @param {{ atk: number, def: number, sta: number }} baseStats 基礎種族值
 * @param {object} [options]
 * @param {number} [options.cpCap=1500] 聯盟上限（1500 超級聯盟 / 2500 高級聯盟）
 * @param {boolean} [options.bestBuddy=false] 是否包含最佳夥伴加成（Lv.51）
 * @param {number} [options.maxLevel] 直接指定等級上限（若未傳則依 bestBuddy 決定 50/51）
 * @param {number} [options.ivFloor=0] IV 下限篩選（0 野生 / 10 團戰 / 12 亮晶晶）
 * @param {number} [options.topN=0] 若 > 0，僅回傳前 N 名清單（rank1 仍完整提供）
 */
export function rankPvPIVs(baseStats, options = {}) {
  const {
    cpCap = LEAGUE_CAPS.great,
    bestBuddy = false,
    maxLevel = bestBuddy ? 51 : 50,
    ivFloor = 0,
    topN = 0
  } = options

  const safeFloor = Math.max(0, Math.min(15, Math.floor(ivFloor)))
  const safeMaxLevel = Math.max(1, Math.min(51, Math.round(maxLevel * 2) / 2))
  const results = []

  // 預先快取各等級 CPM 以加速 4096 種組合遍歷
  const validLevels = []
  for (let lv = safeMaxLevel; lv >= 1; lv -= 0.5) {
    validLevels.push({ level: lv, cpm: getCpm(lv) })
  }

  for (let atk = safeFloor; atk <= 15; atk += 1) {
    const totalAtk = baseStats.atk + atk
    for (let def = safeFloor; def <= 15; def += 1) {
      const totalDef = baseStats.def + def
      const sqrtDef = Math.sqrt(totalDef)
      for (let sta = safeFloor; sta <= 15; sta += 1) {
        const totalSta = baseStats.sta + sta
        const sqrtSta = Math.sqrt(totalSta)

        let chosen = null
        for (let i = 0; i < validLevels.length; i += 1) {
          const { level, cpm } = validLevels[i]
          const cp = Math.max(
            10,
            Math.floor((totalAtk * sqrtDef * sqrtSta * cpm * cpm) / 10)
          )
          if (cp <= cpCap) {
            const realAtk = totalAtk * cpm
            const realDef = totalDef * cpm
            const hp = Math.max(10, Math.floor(totalSta * cpm))
            const statProduct = realAtk * realDef * hp
            chosen = {
              iv: { atk, def, sta },
              ivKey: `${atk}/${def}/${sta}`,
              ivPercent: Number((((atk + def + sta) / 45) * 100).toFixed(1)),
              level,
              cp,
              atk: Number(realAtk.toFixed(2)),
              def: Number(realDef.toFixed(2)),
              hp,
              statProduct
            }
            break
          }
        }

        if (chosen) {
          results.push(chosen)
        }
      }
    }
  }

  // 依 Stat Product 由高到低排序；同分時依 CP 高者、HP 高者、防禦高者排序
  results.sort((a, b) => {
    if (b.statProduct !== a.statProduct) return b.statProduct - a.statProduct
    if (b.cp !== a.cp) return b.cp - a.cp
    if (b.hp !== a.hp) return b.hp - a.hp
    return b.def - a.def
  })

  const maxProduct = results[0]?.statProduct ?? 0
  const rankedList = results.map((entry, idx) => ({
    rank: idx + 1,
    ...entry,
    statProduct: Number(entry.statProduct.toFixed(2)),
    statProductPercent: maxProduct > 0
      ? Number(((entry.statProduct / maxProduct) * 100).toFixed(2))
      : 0
  }))

  const rankMap = new Map(rankedList.map((item) => [item.ivKey, item]))

  return {
    cpCap,
    maxLevel: safeMaxLevel,
    ivFloor: safeFloor,
    totalCombinations: rankedList.length,
    rank1: rankedList[0] ?? null,
    rankings: topN > 0 ? rankedList.slice(0, topN) : rankedList,
    findByIV: (atk, def, sta) => rankMap.get(`${atk}/${def}/${sta}`) ?? null
  }
}

/**
 * 評估單一 IV 組合在指定對戰聯盟中的排名與詳細能力值
 * @param {{ atk: number, def: number, sta: number }} baseStats
 * @param {{ atk: number, def: number, sta: number }} ivs
 * @param {object} [options]
 */
export function evaluateSinglePvPIVs(baseStats, ivs, options = {}) {
  const table = rankPvPIVs(baseStats, options)
  const target = table.findByIV(ivs.atk, ivs.def, ivs.sta)
  return {
    cpCap: table.cpCap,
    maxLevel: table.maxLevel,
    totalCombinations: table.totalCombinations,
    rank1: table.rank1,
    result: target
  }
}

/**
 * 計算從 fromLevel 強化至 toLevel 的總星塵、糖果與 XL 糖果需求
 * 嚴格遵守 Pokémon GO 規則（逐階套用並無條件進位）：
 * - 暗影 (shadow)：星塵、糖果、XL 糖果皆 ×1.2（Math.ceil）
 * - 亮晶晶 (lucky)：星塵 ×0.5（Math.ceil），糖果與 XL 糖果不變
 * - 淨化 (purified)：星塵、糖果、XL 糖果皆 ×0.9（Math.ceil）
 * @param {number} fromLevel 起始等級（1 ~ 51）
 * @param {number} toLevel 目標等級（1 ~ 51；50 → 51 為夥伴加成不額外消耗）
 * @param {'normal'|'shadow'|'lucky'|'purified'} [variant='normal']
 */
export function calculatePowerUpCost(fromLevel, toLevel, variant = 'normal') {
  const start = Math.max(1, Math.min(51, Math.round(Number(fromLevel) * 2) / 2))
  const end = Math.max(1, Math.min(51, Math.round(Number(toLevel) * 2) / 2))
  const rule = VARIANT_MULTIPLIERS[variant] ?? VARIANT_MULTIPLIERS.normal

  if (end <= start) {
    return {
      fromLevel: start,
      toLevel: end,
      variant,
      variantLabel: rule.label,
      powerUps: 0,
      stardust: 0,
      candy: 0,
      xlCandy: 0,
      includesBestBuddy: false
    }
  }

  const paidEnd = Math.min(end, 50)
  let stardust = 0
  let candy = 0
  let xlCandy = 0
  let powerUps = 0

  for (let lv = start; lv < paidEnd; lv += 0.5) {
    const step = stardustData[formatLevelKey(lv)]
    if (!step) continue
    stardust += Math.ceil(step.stardust * rule.dust)
    candy += Math.ceil(step.candy * rule.candy)
    xlCandy += Math.ceil(step.xlCandy * rule.xlCandy)
    powerUps += 1
  }

  return {
    fromLevel: start,
    toLevel: end,
    variant,
    variantLabel: rule.label,
    powerUps,
    stardust,
    candy,
    xlCandy,
    includesBestBuddy: end > 50
  }
}

/**
 * 比較同一強化區間下「一般 / 暗影 / 亮晶晶 / 淨化」四種型態的資源消耗
 * @param {number} fromLevel
 * @param {number} toLevel
 */
export function comparePowerUpVariants(fromLevel, toLevel) {
  return ['normal', 'shadow', 'lucky', 'purified'].map((variant) =>
    calculatePowerUpCost(fromLevel, toLevel, variant)
  )
}

/**
 * 依據輸入的 CP 反查可能的寶可夢等級（若傳入 ivs 則精確比對，否則掃描 100% ~ 0% 範圍）
 * @param {{ atk: number, def: number, sta: number }} baseStats
 * @param {number} targetCP
 * @param {{ atk: number, def: number, sta: number }|null} [ivs=null]
 * @returns {number[]}
 */
export function estimateLevelsFromCP(baseStats, targetCP, ivs = null) {
  const cp = Number(targetCP)
  if (!Number.isFinite(cp) || cp < 10) return []

  const matches = []
  for (let i = 0; i < ALL_LEVELS.length; i += 1) {
    const lv = ALL_LEVELS[i]
    if (ivs) {
      if (calculateCP(baseStats, ivs, lv) === cp) {
        matches.push(lv)
      }
    } else {
      const minCP = calculateCP(baseStats, { atk: 0, def: 0, sta: 0 }, lv)
      const maxCP = calculateCP(baseStats, { atk: 15, def: 15, sta: 15 }, lv)
      if (cp >= minCP && cp <= maxCP) {
        matches.push(lv)
      }
    }
  }
  return matches
}
