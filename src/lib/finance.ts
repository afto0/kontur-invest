import { calculateNetPerformance, taxRateForAsset } from '@/lib/netReturns'
import type { AssetId, Currency, FxPoint, HistoryPoint, MarketAsset, TaxInflationSettings } from '@/types/finance'

export const formatNumber = (value: number, maximumFractionDigits = 2) =>
  new Intl.NumberFormat('ru-RU', { maximumFractionDigits }).format(value)

export const formatMoney = (value: number, currency: Currency) => {
  const digits = Math.abs(value) >= 1000 ? 0 : 2
  const formatted = formatNumber(value, digits)
  return currency === 'USD' ? `$${formatted}` : `${formatted} BYN`
}

export const formatPercent = (value: number | null, digits = 1) => {
  if (value === null || !Number.isFinite(value)) return '—'
  const sign = value > 0 ? '+' : ''
  return `${sign}${formatNumber(value * 100, digits)}%`
}

export const convertFromUsd = (value: number, currency: Currency, usdByn: number) =>
  currency === 'USD' ? value : value * usdByn

export const fxAt = (time: number, history: FxPoint[], fallback: number) => {
  if (!history.length) return fallback
  const eligible = history.filter((point) => point.time <= time + 86_400_000 - 1)
  return (eligible.at(-1) ?? history[0]).rate
}

export const assetReturn = (
  asset: MarketAsset,
  currency: Currency,
  fxHistory: FxPoint[],
  usdByn: number,
) => {
  if (asset.history.length < 2) return null
  const recentHistory = asset.history.slice(-31)
  const first = recentHistory[0]
  const last = recentHistory.at(-1) as HistoryPoint
  if (currency === 'USD') return last.close / first.close - 1
  const startFx = fxAt(first.time, fxHistory, usdByn)
  return (last.close * usdByn) / (first.close * startFx) - 1
}

export const assetChange24h = (
  asset: MarketAsset,
  currency: Currency,
  usdByn: number,
  previousUsdByn: number,
) => {
  if (currency === 'USD') return asset.change24h
  const previousPrice = asset.priceUsd / (1 + asset.change24h)
  return (asset.priceUsd * usdByn) / (previousPrice * previousUsdByn) - 1
}

export interface ScenarioResult {
  id: string
  name: string
  note: string
  finalValue: number
  returnPct: number
  grossProfit: number
  tax: number
  netFinalValue: number
  netProfit: number
  netReturnPct: number
  realFinalValue: number
  realProfit: number
  realReturnPct: number
  color: string
}

export const calculateScenario = ({
  amount,
  currency,
  months,
  assetReturnUsd,
  fxChange,
  usdByn,
  bynDeposit,
  usdDeposit,
  usdBond,
  assetId,
  assetName,
  taxInflation,
}: {
  amount: number
  currency: Currency
  months: number
  assetReturnUsd: number
  fxChange: number
  usdByn: number
  bynDeposit: number
  usdDeposit: number
  usdBond: number
  assetId: AssetId
  assetName: string
  taxInflation: TaxInflationSettings
}): ScenarioResult[] => {
  const years = months / 12
  const initialUsd = currency === 'USD' ? amount : amount / usdByn
  const initialByn = currency === 'BYN' ? amount : amount * usdByn
  const exitFx = usdByn * (1 + fxChange)
  const inflation = (currency === 'USD' ? taxInflation.usdInflation : taxInflation.bynInflation) / 100

  const assetUsd = initialUsd * (1 + assetReturnUsd)
  const bynDepositByn = initialByn * (1 + bynDeposit * years)
  const usdDepositUsd = initialUsd * (1 + usdDeposit * years)
  const bondUsd = initialUsd * (1 + usdBond * years)

  const definitions = [
    {
      id: 'asset',
      taxableId: assetId,
      name: assetName,
      note: 'сценарий цены актива',
      grossValue: currency === 'USD' ? assetUsd : assetUsd * exitFx,
      color: '#1f6b52',
    },
    {
      id: 'byn-deposit',
      taxableId: 'BYN_DEPOSIT' as const,
      name: 'Вклад BYN',
      note: `${formatNumber(bynDeposit * 100, 1)}% годовых`,
      grossValue: currency === 'BYN' ? bynDepositByn : bynDepositByn / exitFx,
      color: '#91a89d',
    },
    {
      id: 'usd-deposit',
      taxableId: 'USD_DEPOSIT' as const,
      name: 'Вклад USD',
      note: `${formatNumber(usdDeposit * 100, 1)}% годовых`,
      grossValue: currency === 'USD' ? usdDepositUsd : usdDepositUsd * exitFx,
      color: '#4c6f82',
    },
    {
      id: 'bond',
      taxableId: 'USD_BOND' as const,
      name: 'Гособлигации USD',
      note: `${formatNumber(usdBond * 100, 1)}% купон · налог по умолчанию 0%`,
      grossValue: currency === 'USD' ? bondUsd : bondUsd * exitFx,
      color: '#b58a48',
    },
  ]

  return definitions.map((definition) => {
    const net = calculateNetPerformance(
      amount,
      definition.grossValue,
      years,
      taxRateForAsset(definition.taxableId, taxInflation),
      inflation,
    )
    return {
      id: definition.id,
      name: definition.name,
      note: definition.note,
      finalValue: net.grossFinalValue,
      returnPct: net.grossFinalValue / amount - 1,
      grossProfit: net.grossProfit,
      tax: net.estimatedTax,
      netFinalValue: net.netFinalValue,
      netProfit: net.netProfit,
      netReturnPct: net.netTotalReturn,
      realFinalValue: net.realFinalValue,
      realProfit: net.realProfit,
      realReturnPct: net.realTotalReturn,
      color: definition.color,
    }
  })
}
