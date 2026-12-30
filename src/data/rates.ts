import type { RateSettings, TaxInflationSettings } from '@/types/finance'

export const DEFAULT_RATES: RateSettings = { bynDeposit: 13, usdDeposit: 2, usdBond: 2.7 }

export const DEFAULT_TAX_INFLATION: TaxInflationSettings = {
  cryptoTax: 13,
  goldTax: 13,
  bynDepositTax: 13,
  usdDepositTax: 13,
  usdBondTax: 0,
  usdInflation: 3.7,
  bynInflation: 5,
}

const taxInflationKeys = Object.keys(DEFAULT_TAX_INFLATION) as (keyof TaxInflationSettings)[]

export function normalizeTaxInflationSettings(value: unknown): TaxInflationSettings {
  const candidate = value && typeof value === 'object'
    ? value as Partial<Record<keyof TaxInflationSettings, unknown>>
    : {}
  const normalized = { ...DEFAULT_TAX_INFLATION }

  taxInflationKeys.forEach((key) => {
    const setting = candidate[key]
    if (typeof setting === 'number' && Number.isFinite(setting) && setting >= 0 && setting <= 100) {
      normalized[key] = setting
    }
  })
  return normalized
}
