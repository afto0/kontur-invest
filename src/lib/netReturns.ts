import type { TaxInflationSettings } from '@/types/finance'

export type TaxableAssetId = 'BTC' | 'ETH' | 'XAU' | 'BYN_DEPOSIT' | 'USD_DEPOSIT' | 'USD_BOND'

export interface NetPerformance {
  grossFinalValue: number
  grossProfit: number
  estimatedTax: number
  netFinalValue: number
  netProfit: number
  netTotalReturn: number
  realFinalValue: number
  realProfit: number
  realTotalReturn: number
}

export function taxRateForAsset(assetId: TaxableAssetId, settings: TaxInflationSettings): number {
  const rate = assetId === 'BTC' || assetId === 'ETH'
    ? settings.cryptoTax
    : assetId === 'XAU'
      ? settings.goldTax
      : assetId === 'BYN_DEPOSIT'
        ? settings.bynDepositTax
        : assetId === 'USD_DEPOSIT'
          ? settings.usdDepositTax
          : settings.usdBondTax
  return rate / 100
}

export function calculateNetPerformance(
  initialValue: number,
  grossFinalValue: number,
  years: number,
  taxRate: number,
  inflationRate: number,
): NetPerformance {
  const grossProfit = grossFinalValue - initialValue
  const estimatedTax = Math.max(0, grossProfit) * taxRate
  const netFinalValue = grossFinalValue - estimatedTax
  const netProfit = netFinalValue - initialValue
  const realFinalValue = netFinalValue / Math.pow(1 + inflationRate, years)
  const realProfit = realFinalValue - initialValue

  return {
    grossFinalValue,
    grossProfit,
    estimatedTax,
    netFinalValue,
    netProfit,
    netTotalReturn: netFinalValue / initialValue - 1,
    realFinalValue,
    realProfit,
    realTotalReturn: realFinalValue / initialValue - 1,
  }
}

export function realAnnualReturn(netAnnualReturn: number, inflationRate: number): number {
  return (1 + netAnnualReturn) / (1 + inflationRate) - 1
}

export interface PositionTaxLot {
  value: number
  basis: number
  realizedGain: number
}

export function createTaxLot(value: number): PositionTaxLot {
  return { value, basis: value, realizedGain: 0 }
}

export function growTaxLot(position: PositionTaxLot, dailyReturn: number): PositionTaxLot {
  return { ...position, value: position.value * (1 + dailyReturn) }
}

export function rebalanceTaxLot(position: PositionTaxLot, targetValue: number): PositionTaxLot {
  if (targetValue >= position.value) {
    return {
      ...position,
      basis: position.basis + targetValue - position.value,
      value: targetValue,
    }
  }

  const soldValue = position.value - targetValue
  const soldFraction = position.value > 0 ? soldValue / position.value : 0
  const soldBasis = position.basis * soldFraction
  return {
    value: targetValue,
    basis: Math.max(0, position.basis - soldBasis),
    realizedGain: position.realizedGain + Math.max(0, soldValue - soldBasis),
  }
}

export function estimateOpenPositionTax(
  positions: PositionTaxLot[],
  taxRates: number[],
): number {
  return positions.reduce((total, position, index) => {
    const unrealizedGain = Math.max(0, position.value - position.basis)
    return total + (position.realizedGain + unrealizedGain) * taxRates[index]
  }, 0)
}
