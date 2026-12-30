import { useMemo, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ChartNoAxesColumnIncreasing } from 'lucide-react'
import { fxAt, formatNumber } from '@/lib/finance'
import type { AssetId, Currency, MarketData } from '@/types/finance'

interface ChartRow {
  time: number
  label: string
  BTC?: number
  ETH?: number
  XAU?: number
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: { name: string; value: number; color: string }[]
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tooltip">
      <span>{label}</span>
      {payload.map((item) => (
        <div key={item.name}>
          <i style={{ backgroundColor: item.color }} />
          <strong>{item.name}</strong>
          <b>{formatNumber(item.value, 2)}</b>
        </div>
      ))}
    </div>
  )
}

export function MarketChart({ data, currency }: { data: MarketData; currency: Currency }) {
  const [visible, setVisible] = useState<Record<AssetId, boolean>>({ BTC: true, ETH: true, XAU: true })

  const rows = useMemo(() => {
    const pointMaps = data.assets.map(
      (asset) => new Map(asset.history.slice(-31).map((point) => [new Date(point.time).toISOString().slice(0, 10), point])),
    )
    const dates = Array.from(
      new Set(data.assets.flatMap((asset) => asset.history.slice(-31).map((point) => new Date(point.time).toISOString().slice(0, 10)))),
    ).sort()
    const firstValues = new Map<string, number>()

    return dates.map((day): ChartRow => {
      const time = new Date(`${day}T00:00:00Z`).getTime()
      const row: ChartRow = {
        time,
        label: new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(time),
      }
      data.assets.forEach((asset, index) => {
        const point = pointMaps[index].get(day)
        if (!point) return
        const fx = currency === 'BYN' ? fxAt(time, data.fxHistory, data.usdByn) : 1
        const value = point.close * fx
        if (!firstValues.has(asset.id)) firstValues.set(asset.id, value)
        row[asset.id] = (value / (firstValues.get(asset.id) as number)) * 100
      })
      return row
    })
  }, [currency, data])

  const toggle = (id: AssetId) => {
    const count = Object.values(visible).filter(Boolean).length
    if (visible[id] && count === 1) return
    setVisible((current) => ({ ...current, [id]: !current[id] }))
  }

  return (
    <div className="chart-panel">
      <div className="chart-head">
        <div>
          <h3>Динамика без искажения масштаба</h3>
          <p>30 дней · значение в начале периода = 100 · {currency}</p>
        </div>
        <div className="chart-legend" aria-label="Инструменты на графике">
          {data.assets.map((asset) => (
            <button
              key={asset.id}
              type="button"
              className={visible[asset.id] ? 'legend-button active' : 'legend-button'}
              onClick={() => toggle(asset.id)}
              aria-pressed={visible[asset.id]}
              title={visible[asset.id] ? `Скрыть ${asset.id}` : `Показать ${asset.id}`}
            >
              <i style={{ backgroundColor: asset.color }} />
              {asset.id}
            </button>
          ))}
        </div>
      </div>
      {rows.length ? (
        <div className="chart-canvas" aria-label={`График динамики активов в ${currency}`}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={rows} margin={{ top: 16, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="2 5" />
              <XAxis dataKey="label" axisLine={false} tickLine={false} minTickGap={38} tick={{ fill: '#69756f', fontSize: 12 }} />
              <YAxis
                axisLine={false}
                tickLine={false}
                domain={['auto', 'auto']}
                tickFormatter={(value: number) => formatNumber(value, 0)}
                tick={{ fill: '#69756f', fontSize: 12 }}
                width={48}
              />
              <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#9aa8a1', strokeDasharray: '3 3' }} />
              {data.assets.map((asset) =>
                visible[asset.id] ? (
                  <Line
                    key={`${asset.id}-${currency}`}
                    type="monotone"
                    dataKey={asset.id}
                    stroke={asset.color}
                    strokeWidth={asset.id === 'BTC' ? 2.6 : 2}
                    dot={false}
                    activeDot={{ r: 4, strokeWidth: 2, fill: '#f5f7f4' }}
                    connectNulls
                    isAnimationActive={false}
                  />
                ) : null,
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="chart-empty">
          <ChartNoAxesColumnIncreasing size={28} />
          <strong>История появится после подключения</strong>
          <span>Котировки и сценарный расчёт доступны и без графика.</span>
        </div>
      )}
    </div>
  )
}
