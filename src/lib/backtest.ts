import type { Currency, MarketData, RateSettings, TaxInflationSettings } from '@/types/finance'
import {
  calculateNetPerformance,
  createTaxLot,
  estimateOpenPositionTax,
  growTaxLot,
  realAnnualReturn,
  rebalanceTaxLot,
  taxRateForAsset,
  type PositionTaxLot,
} from '@/lib/netReturns'
import {
  buildPortfolioInputs,
  covarianceMatrix,
  geometricReturn,
  optimizeWeights,
  PORTFOLIO_ASSETS,
  PROFILE_DEFINITIONS,
  type PortfolioAssetId,
  type PortfolioInputs,
  type ProfileDefinition,
} from '@/lib/portfolio'

export const BACKTEST_TRAINING_OBSERVATIONS = 120
const MIN_TEST_OBSERVATIONS = 30

export interface BacktestPoint {
  date: string
  value: number
  benchmark: number
}

export interface RebalanceEvent {
  date: string
  value: number
  turnover: number
  weights: Record<PortfolioAssetId, number>
}

export interface BacktestMetrics {
  totalReturn: number
  cagr: number
  volatility: number
  sharpe: number | null
  maxDrawdown: number
  cvar95: number
  turnover: number
  benchmarkReturn: number
}

export interface BacktestResult {
  definition: ProfileDefinition
  finalValue: number
  finalBenchmark: number
  estimatedTax: number
  netFinalValue: number
  realFinalValue: number
  netTotalReturn: number
  netCagr: number
  realTotalReturn: number
  realCagr: number
  benchmarkEstimatedTax: number
  benchmarkNetFinalValue: number
  benchmarkRealFinalValue: number
  benchmarkNetTotalReturn: number
  benchmarkNetCagr: number
  benchmarkRealTotalReturn: number
  benchmarkRealCagr: number
  metrics: BacktestMetrics
  points: BacktestPoint[]
  rebalances: RebalanceEvent[]
}

export interface BacktestModel {
  currency: Currency
  trainingObservations: number
  observations: number
  trainingStart: string
  trainingEnd: string
  periodStart: string
  periodEnd: string
  benchmarkName: string
  profiles: BacktestResult[]
}

function trainingExpectedReturns(
  inputs: PortfolioInputs,
  currency: Currency,
  settings: RateSettings,
  timeIndex: number,
): number[] {
  const trainingFx = geometricReturn(inputs.fxSeries.slice(0, timeIndex + 1), timeIndex)
  const bynRate = settings.bynDeposit / 100
  const usdRate = settings.usdDeposit / 100
  const bondRate = settings.usdBond / 100

  return PORTFOLIO_ASSETS.map((asset, assetPosition) => {
    let expectedUsd: number
    if (assetPosition < 3) {
      expectedUsd = geometricReturn(inputs.usdSeries[assetPosition].slice(0, timeIndex + 1), timeIndex)
    } else if (asset.id === 'BYN_DEPOSIT') {
      expectedUsd = bynRate
    } else if (asset.id === 'USD_DEPOSIT') {
      expectedUsd = usdRate
    } else {
      expectedUsd = bondRate
    }

    if (asset.id === 'BYN_DEPOSIT') {
      return currency === 'BYN' ? bynRate : (1 + bynRate) / (1 + trainingFx) - 1
    }
    return currency === 'USD' ? expectedUsd : (1 + expectedUsd) * (1 + trainingFx) - 1
  })
}

function runBacktest(
  definition: ProfileDefinition,
  inputs: PortfolioInputs,
  currency: Currency,
  settings: RateSettings,
  taxInflation: TaxInflationSettings,
  trainingObservations: number,
): BacktestResult {
  const { dates, dailyReturns, observations } = inputs
  const testObservations = observations - trainingObservations
  const benchmarkIndex = PORTFOLIO_ASSETS.findIndex((asset) =>
    asset.id === (currency === 'BYN' ? 'BYN_DEPOSIT' : 'USD_DEPOSIT'),
  )
  const riskFree = currency === 'BYN' ? settings.bynDeposit / 100 : settings.usdDeposit / 100
  const points: BacktestPoint[] = [{
    date: dates[trainingObservations],
    value: 1,
    benchmark: 1,
  }]
  const rebalances: RebalanceEvent[] = []
  const portfolioReturns: number[] = []
  let taxLots: PositionTaxLot[] | null = null
  let value = 1
  let benchmark = 1
  let peak = 1
  let maxDrawdown = 0
  let previousRebalanceMonth = ''

  for (let timeIndex = trainingObservations; timeIndex < observations; timeIndex += 1) {
    const month = dates[timeIndex].slice(0, 7)
    if (!taxLots || month !== previousRebalanceMonth) {
      const expectedReturns = trainingExpectedReturns(inputs, currency, settings, timeIndex)
      const trainingReturns = dailyReturns.map((series) => series.slice(0, timeIndex))
      const covariance = covarianceMatrix(trainingReturns)
      const targetWeights = optimizeWeights(definition, expectedReturns, covariance)
      const currentWeights = taxLots
        ? taxLots.map((position) => position.value / value)
        : Array<number>(PORTFOLIO_ASSETS.length).fill(0)
      const turnover = taxLots
        ? 0.5 * targetWeights.reduce((sum, weight, index) => sum + Math.abs(weight - currentWeights[index]), 0)
        : 0
      const weights = Object.fromEntries(
        PORTFOLIO_ASSETS.map((asset, index) => [asset.id, targetWeights[index]]),
      ) as Record<PortfolioAssetId, number>

      rebalances.push({ date: dates[timeIndex], value, turnover, weights })
      taxLots = taxLots
        ? taxLots.map((position, index) => rebalanceTaxLot(position, targetWeights[index] * value))
        : targetWeights.map((weight) => createTaxLot(weight * value))
      previousRebalanceMonth = month
    }

    const previousValue = value
    taxLots = taxLots.map((position, index) => growTaxLot(position, dailyReturns[index][timeIndex]))
    value = taxLots.reduce((sum, position) => sum + position.value, 0)
    benchmark *= 1 + dailyReturns[benchmarkIndex][timeIndex]
    portfolioReturns.push(value / previousValue - 1)
    peak = Math.max(peak, value)
    maxDrawdown = Math.min(maxDrawdown, value / peak - 1)
    points.push({ date: dates[timeIndex + 1], value, benchmark })
  }

  const variance = covarianceMatrix([portfolioReturns])[0][0]
  const volatility = Math.sqrt(Math.max(0, variance))
  const years = testObservations / 365
  const cagr = Math.pow(value, 1 / years) - 1
  const sortedReturns = [...portfolioReturns].sort((a, b) => a - b)
  const tailCount = Math.max(1, Math.ceil(sortedReturns.length * 0.05))
  const cvar95 = sortedReturns.slice(0, tailCount).reduce((sum, item) => sum + item, 0) / tailCount
  const turnover = rebalances.reduce((sum, event) => sum + event.turnover, 0)
  const inflation = (currency === 'USD' ? taxInflation.usdInflation : taxInflation.bynInflation) / 100
  const taxRates = PORTFOLIO_ASSETS.map((asset) => taxRateForAsset(asset.id, taxInflation))
  const estimatedTax = estimateOpenPositionTax(taxLots!, taxRates)
  const netFinalValue = value - estimatedTax
  const netCagr = Math.pow(netFinalValue, 1 / years) - 1
  const realFinalValue = netFinalValue / Math.pow(1 + inflation, years)
  const benchmarkAsset = PORTFOLIO_ASSETS[benchmarkIndex]
  const benchmarkNet = calculateNetPerformance(
    1,
    benchmark,
    years,
    taxRateForAsset(benchmarkAsset.id, taxInflation),
    inflation,
  )
  const benchmarkNetCagr = Math.pow(benchmarkNet.netFinalValue, 1 / years) - 1

  return {
    definition,
    finalValue: value,
    finalBenchmark: benchmark,
    estimatedTax,
    netFinalValue,
    realFinalValue,
    netTotalReturn: netFinalValue - 1,
    netCagr,
    realTotalReturn: realFinalValue - 1,
    realCagr: realAnnualReturn(netCagr, inflation),
    benchmarkEstimatedTax: benchmarkNet.estimatedTax,
    benchmarkNetFinalValue: benchmarkNet.netFinalValue,
    benchmarkRealFinalValue: benchmarkNet.realFinalValue,
    benchmarkNetTotalReturn: benchmarkNet.netTotalReturn,
    benchmarkNetCagr,
    benchmarkRealTotalReturn: benchmarkNet.realTotalReturn,
    benchmarkRealCagr: realAnnualReturn(benchmarkNetCagr, inflation),
    metrics: {
      totalReturn: value - 1,
      cagr,
      volatility,
      sharpe: volatility > 1e-8 ? (cagr - riskFree) / volatility : null,
      maxDrawdown,
      cvar95,
      turnover,
      benchmarkReturn: benchmark - 1,
    },
    points,
    rebalances,
  }
}

export function buildBacktestModel(
  data: MarketData,
  currency: Currency,
  settings: RateSettings,
  taxInflation: TaxInflationSettings,
): BacktestModel | null {
  const inputs = buildPortfolioInputs(data, currency, settings)
  if (!inputs || inputs.observations < BACKTEST_TRAINING_OBSERVATIONS + MIN_TEST_OBSERVATIONS) return null

  return {
    currency,
    trainingObservations: BACKTEST_TRAINING_OBSERVATIONS,
    observations: inputs.observations - BACKTEST_TRAINING_OBSERVATIONS,
    trainingStart: inputs.dates[0],
    trainingEnd: inputs.dates[BACKTEST_TRAINING_OBSERVATIONS],
    periodStart: inputs.dates[BACKTEST_TRAINING_OBSERVATIONS],
    periodEnd: inputs.dates.at(-1)!,
    benchmarkName: currency === 'BYN' ? 'Вклад BYN' : 'Вклад USD',
    profiles: PROFILE_DEFINITIONS.map((definition) =>
      runBacktest(definition, inputs, currency, settings, taxInflation, BACKTEST_TRAINING_OBSERVATIONS),
    ),
  }
}
