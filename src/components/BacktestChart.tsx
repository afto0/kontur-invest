import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatNumber } from '@/lib/finance'
import type { BacktestResult } from '@/lib/backtest'

interface ChartRow {
  date: string
  portfolio: number
  benchmark: number
}

interface BacktestTooltipProps {
  active?: boolean
  label?: string
  payload?: { dataKey?: string; value?: number }[]
}

function BacktestTooltip({ active, label, payload }: BacktestTooltipProps) {
  if (!active || !payload?.length || !label) return null
  const date = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(Date.parse(`${label}T00:00:00Z`))
  const names: Record<string, string> = { portfolio: 'Портфель до налога', benchmark: 'Вклад до налога' }
  return (
    <div className="backtest-tooltip">
      <strong>{date}</strong>
      {payload.map((item) => item.dataKey && item.value !== undefined ? (
        <span key={item.dataKey}>{names[item.dataKey]}: <b>{formatNumber(item.value, 2)}</b></span>
      ) : null)}
    </div>
  )
}

function RebalanceDot({ cx = 0, cy = 0, fill, stroke, strokeWidth }: {
  cx?: number
  cy?: number
  fill?: string
  stroke?: string
  strokeWidth?: number
}) {
  return <rect x={cx - 3.5} y={cy - 3.5} width={7} height={7} transform={`rotate(45 ${cx} ${cy})`} fill={fill} stroke={stroke} strokeWidth={strokeWidth} />
}

export function BacktestChart({ result, benchmarkName }: { result: BacktestResult; benchmarkName: string }) {
  const rows: ChartRow[] = result.points.map((point) => ({
    date: point.date,
    portfolio: point.value * 100,
    benchmark: point.benchmark * 100,
  }))
  const month = new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: 'short', timeZone: 'UTC' })

  return (
    <div className="backtest-chart">
      <div className="backtest-chart-head">
        <div><h4>Валовая стоимость без данных из будущего</h4><p>Старт = 100 · до налога и инфляции · ежедневно</p></div>
        <div className="backtest-legend" aria-label="Легенда графика">
          <span><i style={{ backgroundColor: result.definition.color }} />Портфель</span>
          <span><i className="dashed" />{benchmarkName}</span>
          <span><b />Ребалансировка</span>
        </div>
      </div>
      <div className="backtest-chart-canvas" aria-label={`Backtest портфеля ${result.definition.name} и сравнение с ${benchmarkName}`}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 16, right: 12, bottom: 4, left: -4 }}>
            <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="2 5" />
            <XAxis
              dataKey="date"
              minTickGap={38}
              tickFormatter={(value: string) => month.format(Date.parse(`${value}T00:00:00Z`))}
              tick={{ fill: '#69756f', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              domain={['auto', 'auto']}
              tickFormatter={(value: number) => formatNumber(value, 0)}
              tick={{ fill: '#69756f', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              width={44}
            />
            <Tooltip content={<BacktestTooltip />} cursor={{ stroke: '#9aa8a1', strokeDasharray: '3 3' }} />
            <Line
              type="monotone"
              dataKey="benchmark"
              stroke="#91a89d"
              strokeWidth={1.8}
              strokeDasharray="5 5"
              dot={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="portfolio"
              stroke={result.definition.color}
              strokeWidth={2.5}
              dot={false}
              isAnimationActive={false}
            />
            {result.rebalances.map((event) => (
              <ReferenceDot
                key={`${result.definition.id}-${event.date}`}
                x={event.date}
                y={event.value * 100}
                r={3.5}
                fill={result.definition.color}
                stroke="#fafbf9"
                strokeWidth={1.5}
                shape={RebalanceDot}
              />
            ))}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
