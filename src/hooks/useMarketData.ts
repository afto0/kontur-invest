import { useCallback, useEffect, useRef, useState } from 'react'
import type { FxPoint, HistoryPoint, MarketAsset, MarketData } from '@/types/finance'

const FALLBACK_ASSETS: MarketAsset[] = [
  {
    id: 'BTC',
    name: 'Биткоин',
    ticker: 'BTC / USDT',
    priceUsd: 48852.49,
    change24h: 0.00649,
    history: [],
    source: 'Binance',
    color: '#1f6b52',
  },
  {
    id: 'ETH',
    name: 'Эфир',
    ticker: 'ETH / USDT',
    priceUsd: 1575.21,
    change24h: 0.00967,
    history: [],
    source: 'Binance',
    color: '#4c6f82',
  },
  {
    id: 'XAU',
    name: 'Золото',
    ticker: 'XAU / USDT',
    priceUsd: 3616.16,
    change24h: 0.00505,
    history: [],
    source: 'Bybit',
    color: '#b58a48',
  },
]

const FALLBACK_DATA: MarketData = {
  assets: FALLBACK_ASSETS,
  usdByn: 3.0065,
  previousUsdByn: 3.0069,
  fxHistory: [],
  rateDate: '2026-12-29T00:00:00',
  updatedAt: null,
  live: false,
}

const json = async <T,>(url: string): Promise<T> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return (await response.json()) as T
}

interface BinanceTicker {
  symbol: string
  lastPrice: string
  priceChangePercent: string
}

interface BybitResponse {
  retCode: number
  result: { list: Record<string, string>[] }
}

interface NbrbRate {
  Date: string
  Cur_OfficialRate: number
}

type BinanceKline = [number, string, string, string, string, ...unknown[]]

const binanceHistory = (rows: BinanceKline[]): HistoryPoint[] =>
  rows.map((row) => ({ time: Number(row[0]), close: Number(row[4]) }))

export function useMarketData() {
  const [data, setData] = useState<MarketData>(FALLBACK_DATA)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const hasLiveData = useRef(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const end = new Date()
      const start = new Date(end)
      start.setDate(start.getDate() - 365)
      const date = (value: Date) => value.toISOString().slice(0, 10)

      const [tickers, xauTicker, rate, fxRows, btcRows, ethRows, xauRows] = await Promise.all([
        json<BinanceTicker[]>(
          'https://api.binance.com/api/v3/ticker/24hr?symbols=%5B%22BTCUSDT%22%2C%22ETHUSDT%22%5D',
        ),
        json<BybitResponse>('https://api.bybit.com/v5/market/tickers?category=linear&symbol=XAUUSDT'),
        json<NbrbRate>('https://api.nbrb.by/exrates/rates/USD?parammode=2'),
        json<NbrbRate[]>(
          `https://api.nbrb.by/exrates/rates/dynamics/431?startdate=${date(start)}&enddate=${date(end)}`,
        ),
        json<BinanceKline[]>('https://api.binance.com/api/v3/klines?symbol=BTCUSDT&interval=1d&limit=365'),
        json<BinanceKline[]>('https://api.binance.com/api/v3/klines?symbol=ETHUSDT&interval=1d&limit=365'),
        json<BybitResponse>(
          'https://api.bybit.com/v5/market/kline?category=linear&symbol=XAUUSDT&interval=D&limit=365',
        ),
      ])

      if (xauTicker.retCode !== 0 || xauRows.retCode !== 0) throw new Error('Bybit data unavailable')
      const xau = xauTicker.result.list[0]
      const fxHistory: FxPoint[] = fxRows.map((item) => ({
        time: new Date(item.Date).getTime(),
        rate: item.Cur_OfficialRate,
      }))
      const bybitHistory: HistoryPoint[] = xauRows.result.list
        .map((row) => ({ time: Number(row[0]), close: Number(row[4]) }))
        .reverse()

      const binanceAssets = tickers.map((ticker, index): MarketAsset => {
        const isBtc = ticker.symbol === 'BTCUSDT'
        return {
          ...FALLBACK_ASSETS[index],
          priceUsd: Number(ticker.lastPrice),
          change24h: Number(ticker.priceChangePercent) / 100,
          history: isBtc ? binanceHistory(btcRows) : binanceHistory(ethRows),
        }
      })

      const gold: MarketAsset = {
        ...FALLBACK_ASSETS[2],
        priceUsd: Number(xau.lastPrice),
        change24h: Number(xau.price24hPcnt),
        history: bybitHistory,
      }

      hasLiveData.current = true
      setData({
        assets: [...binanceAssets, gold],
        usdByn: rate.Cur_OfficialRate,
        previousUsdByn: fxHistory.at(-2)?.rate ?? rate.Cur_OfficialRate,
        fxHistory,
        rateDate: rate.Date,
        updatedAt: new Date(),
        live: true,
      })
    } catch {
      setError('Не удалось обновить данные. Показан последний доступный снимок.')
      setData((previous) => (hasLiveData.current ? { ...previous, live: false } : FALLBACK_DATA))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const initial = window.setTimeout(() => void refresh(), 0)
    const timer = window.setInterval(() => void refresh(), 300_000)
    return () => {
      window.clearTimeout(initial)
      window.clearInterval(timer)
    }
  }, [refresh])

  return { data, loading, error, refresh }
}
