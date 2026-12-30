import { solveQP } from 'quadprog'
import { fxAt } from '@/lib/finance'
import type { Currency, MarketData, RateSettings } from '@/types/finance'

export type PortfolioAssetId = 'BTC' | 'ETH' | 'XAU' | 'BYN_DEPOSIT' | 'USD_DEPOSIT' | 'USD_BOND'
export type ProfileId = 'conservative' | 'balanced' | 'aggressive'

export interface PortfolioAssetDefinition {
  id: PortfolioAssetId
  name: string
  shortName: string
  color: string
  group: 'crypto' | 'gold' | 'fixed'
}

export const PORTFOLIO_ASSETS: PortfolioAssetDefinition[] = [
  { id: 'BTC', name: 'Биткоин', shortName: 'BTC', color: '#1f6b52', group: 'crypto' },
  { id: 'ETH', name: 'Эфир', shortName: 'ETH', color: '#4c6f82', group: 'crypto' },
  { id: 'XAU', name: 'Золото XAUUSDT', shortName: 'XAU', color: '#b58a48', group: 'gold' },
  { id: 'BYN_DEPOSIT', name: 'Вклад BYN', shortName: 'Вклад BYN', color: '#91a89d', group: 'fixed' },
  { id: 'USD_DEPOSIT', name: 'Вклад USD', shortName: 'Вклад USD', color: '#6f8794', group: 'fixed' },
  { id: 'USD_BOND', name: 'Гособлигации USD', shortName: 'Облигации', color: '#c2a26d', group: 'fixed' },
]

export interface ProfileDefinition {
  id: ProfileId
  name: string
  tagline: string
  description: string
  riskAversion: number
  color: string
  maxWeights: Record<PortfolioAssetId, number>
  groups: Record<'crypto' | 'gold' | 'fixed', { min: number; max: number }>
  constraintText: string
}

export const PROFILE_DEFINITIONS: ProfileDefinition[] = [
  {
    id: 'conservative',
    name: 'Консервативный',
    tagline: 'Приоритет сохранения капитала',
    description: 'Минимум рыночных колебаний и небольшая доля рисковых активов для потенциального роста.',
    riskAversion: 12,
    color: '#4c6f82',
    maxWeights: { BTC: 0.03, ETH: 0.02, XAU: 0.15, BYN_DEPOSIT: 1, USD_DEPOSIT: 0.5, USD_BOND: 0.5 },
    groups: { crypto: { min: 0, max: 0.05 }, gold: { min: 0, max: 0.15 }, fixed: { min: 0.8, max: 1 } },
    constraintText: '≥80% во вкладах и облигациях · ≤5% крипты · ≤15% золота',
  },
  {
    id: 'balanced',
    name: 'Сбалансированный',
    tagline: 'Компромисс роста и защиты',
    description: 'Заметная доля рыночных активов, но не менее половины портфеля остаётся в инструментах с купоном или ставкой.',
    riskAversion: 5,
    color: '#1f6b52',
    maxWeights: { BTC: 0.15, ETH: 0.1, XAU: 0.25, BYN_DEPOSIT: 0.8, USD_DEPOSIT: 0.5, USD_BOND: 0.5 },
    groups: { crypto: { min: 0.1, max: 0.25 }, gold: { min: 0.05, max: 0.25 }, fixed: { min: 0.5, max: 0.85 } },
    constraintText: '10–25% крипты · 5–25% золота · 50–85% вкладов и облигаций',
  },
  {
    id: 'aggressive',
    name: 'Рисковый',
    tagline: 'Приоритет потенциального роста',
    description: 'Высокая доля криптовалют и допуск крупных просадок, с сохранением защитной части портфеля.',
    riskAversion: 2,
    color: '#b58a48',
    maxWeights: { BTC: 0.4, ETH: 0.25, XAU: 0.3, BYN_DEPOSIT: 0.5, USD_DEPOSIT: 0.35, USD_BOND: 0.35 },
    groups: { crypto: { min: 0.35, max: 0.65 }, gold: { min: 0.05, max: 0.3 }, fixed: { min: 0.1, max: 0.55 } },
    constraintText: '35–65% крипты · 5–30% золота · 10–55% вкладов и облигаций',
  },
]

export interface PortfolioAssetStat extends PortfolioAssetDefinition {
  expectedReturn: number
  volatility: number
}

export interface PortfolioMetrics {
  expectedReturn: number
  volatility: number
  sharpe: number | null
  maxDrawdown: number
  cvar95: number
  utility: number
  fxStress: { down: number; base: number; up: number }
}

export interface PortfolioResult {
  definition: ProfileDefinition
  weights: Record<PortfolioAssetId, number>
  metrics: PortfolioMetrics
}

export interface PortfolioModel {
  currency: Currency
  observations: number
  periodStart: string
  periodEnd: string
  fxAnnualChange: number
  assets: PortfolioAssetStat[]
  profiles: PortfolioResult[]
}

const assetIndex = (id: PortfolioAssetId) => PORTFOLIO_ASSETS.findIndex((asset) => asset.id === id)
const utcDay = (time: number) => new Date(time).toISOString().slice(0, 10)
const dailyRate = (annualRate: number) => Math.pow(1 + annualRate, 1 / 365) - 1
export const geometricReturn = (values: number[], observations: number) =>
  Math.pow(values.at(-1)! / values[0], 365 / observations) - 1

export function covarianceMatrix(returns: number[][]) {
  const observations = returns[0].length
  const means = returns.map((series) => series.reduce((sum, value) => sum + value, 0) / observations)
  const matrix = Array.from({ length: returns.length }, () => Array<number>(returns.length).fill(0))

  for (let row = 0; row < returns.length; row += 1) {
    for (let column = row; column < returns.length; column += 1) {
      let sum = 0
      for (let index = 0; index < observations; index += 1) {
        sum += (returns[row][index] - means[row]) * (returns[column][index] - means[column])
      }
      const covariance = (sum / Math.max(1, observations - 1)) * 365
      matrix[row][column] = covariance
      matrix[column][row] = covariance
    }
  }
  return matrix
}

export function optimizeWeights(
  definition: ProfileDefinition,
  expectedReturns: number[],
  covariance: number[][],
): number[] {
  const count = PORTFOLIO_ASSETS.length
  const dmat = Array.from({ length: count + 1 }, () => Array<number>(count + 1).fill(0))
  const dvec = Array<number>(count + 1).fill(0)
  const amat: number[][] = Array.from({ length: count + 1 }, () => [])
  const bvec = Array<number>(1).fill(0)
  let constraint = 0

  for (let row = 1; row <= count; row += 1) {
    dvec[row] = expectedReturns[row - 1]
    for (let column = 1; column <= count; column += 1) {
      dmat[row][column] = definition.riskAversion * covariance[row - 1][column - 1]
    }
    dmat[row][row] += 1e-7
  }

  const addConstraint = (values: number[], bound: number) => {
    constraint += 1
    for (let row = 1; row <= count; row += 1) amat[row][constraint] = values[row - 1] ?? 0
    bvec[constraint] = bound
  }

  addConstraint(Array(count).fill(1), 1)
  PORTFOLIO_ASSETS.forEach((asset, index) => {
    const unit = Array(count).fill(0)
    unit[index] = 1
    addConstraint(unit, 0)
    const maximum = definition.maxWeights[asset.id]
    if (maximum < 1) addConstraint(unit.map((value) => -value), -maximum)
  })

  const groups = ['crypto', 'gold', 'fixed'] as const
  groups.forEach((group) => {
    const values = PORTFOLIO_ASSETS.map((asset) => asset.group === group ? 1 : 0)
    const limits = definition.groups[group]
    addConstraint(values, limits.min)
    addConstraint(values.map((value) => -value), -limits.max)
  })

  const result = solveQP(dmat, dvec, amat, bvec, 1)
  if (result.message) throw new Error(result.message)

  const rawWeights = PORTFOLIO_ASSETS.map((_, index) => Math.max(0, result.solution[index + 1] ?? 0))
  const total = rawWeights.reduce((sum, value) => sum + value, 0)
  if (!Number.isFinite(total) || total <= 0) throw new Error('Не удалось найти допустимый состав портфеля')
  return rawWeights.map((value) => value / total)
}

function optimize(
  definition: ProfileDefinition,
  expectedReturns: number[],
  covariance: number[][],
  dailyReturns: number[][],
  expectedUsd: Record<PortfolioAssetId, number>,
  fxAnnualChange: number,
  currency: Currency,
): PortfolioResult {
  const count = PORTFOLIO_ASSETS.length
  const normalized = optimizeWeights(definition, expectedReturns, covariance)
  const weights = Object.fromEntries(PORTFOLIO_ASSETS.map((asset, index) => [asset.id, normalized[index]])) as Record<PortfolioAssetId, number>

  const expectedReturn = normalized.reduce((sum, weight, index) => sum + weight * expectedReturns[index], 0)
  let variance = 0
  for (let row = 0; row < count; row += 1) {
    for (let column = 0; column < count; column += 1) {
      variance += normalized[row] * normalized[column] * covariance[row][column]
    }
  }
  const volatility = Math.sqrt(Math.max(0, variance))
  const riskFree = currency === 'BYN' ? expectedReturns[assetIndex('BYN_DEPOSIT')] : expectedReturns[assetIndex('USD_DEPOSIT')]

  const portfolioDailyReturns = dailyReturns[0].map((_, timeIndex) =>
    normalized.reduce((sum, weight, assetPosition) => sum + weight * dailyReturns[assetPosition][timeIndex], 0),
  )
  let wealth = 1
  let peak = 1
  let maxDrawdown = 0
  portfolioDailyReturns.forEach((value) => {
    wealth *= 1 + value
    peak = Math.max(peak, wealth)
    maxDrawdown = Math.min(maxDrawdown, wealth / peak - 1)
  })
  const sortedReturns = [...portfolioDailyReturns].sort((a, b) => a - b)
  const tailCount = Math.max(1, Math.ceil(sortedReturns.length * 0.05))
  const cvar95 = sortedReturns.slice(0, tailCount).reduce((sum, value) => sum + value, 0) / tailCount

  const stressedReturn = (shock: number) => {
    const stressedFx = Math.max(-0.95, fxAnnualChange + shock)
    return PORTFOLIO_ASSETS.reduce((sum, asset) => {
      let assetReturn: number
      if (asset.id === 'BYN_DEPOSIT') {
        assetReturn = currency === 'BYN'
          ? expectedUsd.BYN_DEPOSIT
          : (1 + expectedUsd.BYN_DEPOSIT) / (1 + stressedFx) - 1
      } else if (currency === 'BYN') {
        assetReturn = (1 + expectedUsd[asset.id]) * (1 + stressedFx) - 1
      } else {
        assetReturn = expectedUsd[asset.id]
      }
      return sum + weights[asset.id] * assetReturn
    }, 0)
  }

  return {
    definition,
    weights,
    metrics: {
      expectedReturn,
      volatility,
      sharpe: volatility > 1e-8 ? (expectedReturn - riskFree) / volatility : null,
      maxDrawdown,
      cvar95,
      utility: expectedReturn - 0.5 * definition.riskAversion * variance,
      fxStress: { down: stressedReturn(-0.1), base: stressedReturn(0), up: stressedReturn(0.1) },
    },
  }
}

export interface PortfolioInputs {
  dates: string[]
  observations: number
  fxSeries: number[]
  usdSeries: number[][]
  dailyReturns: number[][]
  expectedReturns: number[]
  expectedUsd: Record<PortfolioAssetId, number>
  fxAnnualChange: number
  covariance: number[][]
}

export function buildPortfolioInputs(data: MarketData, currency: Currency, settings: RateSettings): PortfolioInputs | null {
  if (data.assets.some((asset) => asset.history.length < 60) || data.fxHistory.length < 60) return null

  const assetDateMaps = data.assets.map((asset) => new Map(asset.history.map((point) => [utcDay(point.time), point.close])))
  const dates = Array.from(assetDateMaps[0].keys())
    .filter((day) => assetDateMaps.every((map) => map.has(day)))
    .sort()
  if (dates.length < 60) return null

  const times = dates.map((day) => Date.parse(`${day}T00:00:00Z`))
  const fxSeries = times.map((time) => fxAt(time, data.fxHistory, data.usdByn))
  const observations = dates.length - 1
  const fxAnnualChange = geometricReturn(fxSeries, observations)
  const bynRate = settings.bynDeposit / 100
  const usdRate = settings.usdDeposit / 100
  const bondRate = settings.usdBond / 100
  const bynDaily = dailyRate(bynRate)
  const usdDaily = dailyRate(usdRate)
  const bondDaily = dailyRate(bondRate)

  const marketIds: PortfolioAssetId[] = ['BTC', 'ETH', 'XAU']
  const usdSeries = marketIds.map((_, index) => dates.map((day) => assetDateMaps[index].get(day)!))
  const expectedUsd: Record<PortfolioAssetId, number> = {
    BTC: geometricReturn(usdSeries[0], observations),
    ETH: geometricReturn(usdSeries[1], observations),
    XAU: geometricReturn(usdSeries[2], observations),
    BYN_DEPOSIT: bynRate,
    USD_DEPOSIT: usdRate,
    USD_BOND: bondRate,
  }

  const expectedReturns = PORTFOLIO_ASSETS.map((asset) => {
    if (asset.id === 'BYN_DEPOSIT') {
      return currency === 'BYN' ? bynRate : (1 + bynRate) / (1 + fxAnnualChange) - 1
    }
    if (currency === 'USD') return expectedUsd[asset.id]
    return (1 + expectedUsd[asset.id]) * (1 + fxAnnualChange) - 1
  })

  const dailyReturns = PORTFOLIO_ASSETS.map(() => Array<number>(observations).fill(0))
  for (let timeIndex = 1; timeIndex < dates.length; timeIndex += 1) {
    const fxRatio = fxSeries[timeIndex] / fxSeries[timeIndex - 1]
    marketIds.forEach((_, marketIndex) => {
      const usdReturn = usdSeries[marketIndex][timeIndex] / usdSeries[marketIndex][timeIndex - 1] - 1
      dailyReturns[marketIndex][timeIndex - 1] = currency === 'USD' ? usdReturn : (1 + usdReturn) * fxRatio - 1
    })
    dailyReturns[assetIndex('BYN_DEPOSIT')][timeIndex - 1] = currency === 'BYN'
      ? bynDaily
      : (1 + bynDaily) / fxRatio - 1
    dailyReturns[assetIndex('USD_DEPOSIT')][timeIndex - 1] = currency === 'USD'
      ? usdDaily
      : (1 + usdDaily) * fxRatio - 1
    dailyReturns[assetIndex('USD_BOND')][timeIndex - 1] = currency === 'USD'
      ? bondDaily
      : (1 + bondDaily) * fxRatio - 1
  }

  const covariance = covarianceMatrix(dailyReturns)
  return {
    dates,
    observations,
    fxSeries,
    usdSeries,
    dailyReturns,
    expectedReturns,
    expectedUsd,
    fxAnnualChange,
    covariance,
  }
}

export function buildPortfolioModel(data: MarketData, currency: Currency, settings: RateSettings): PortfolioModel | null {
  const inputs = buildPortfolioInputs(data, currency, settings)
  if (!inputs) return null
  const { dates, observations, expectedReturns, expectedUsd, fxAnnualChange, dailyReturns, covariance } = inputs

  const assets = PORTFOLIO_ASSETS.map((asset, index) => ({
    ...asset,
    expectedReturn: expectedReturns[index],
    volatility: Math.sqrt(Math.max(0, covariance[index][index])),
  }))
  const profiles = PROFILE_DEFINITIONS.map((definition) =>
    optimize(definition, expectedReturns, covariance, dailyReturns, expectedUsd, fxAnnualChange, currency),
  )

  return {
    currency,
    observations,
    periodStart: dates[0],
    periodEnd: dates.at(-1)!,
    fxAnnualChange,
    assets,
    profiles,
  }
}
