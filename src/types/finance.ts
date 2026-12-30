export type Currency = 'USD' | 'BYN'
export type AssetId = 'BTC' | 'ETH' | 'XAU'

export interface HistoryPoint {
  time: number
  close: number
}

export interface MarketAsset {
  id: AssetId
  name: string
  ticker: string
  priceUsd: number
  change24h: number
  history: HistoryPoint[]
  source: string
  color: string
}

export interface FxPoint {
  time: number
  rate: number
}

export interface MarketData {
  assets: MarketAsset[]
  usdByn: number
  previousUsdByn: number
  fxHistory: FxPoint[]
  rateDate: string
  updatedAt: Date | null
  live: boolean
}

export interface RateSettings {
  bynDeposit: number
  usdDeposit: number
  usdBond: number
}

export interface TaxInflationSettings {
  cryptoTax: number
  goldTax: number
  bynDepositTax: number
  usdDepositTax: number
  usdBondTax: number
  usdInflation: number
  bynInflation: number
}
