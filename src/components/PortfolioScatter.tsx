import { CartesianGrid, LabelList, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, Cell } from 'recharts'
import { formatNumber } from '@/lib/finance'
import type { PortfolioModel } from '@/lib/portfolio'

interface RiskPoint {
  name: string
  risk: number
  reward: number
  color: string
}

function RiskTooltip({ active, payload }: { active?: boolean; payload?: { payload: RiskPoint }[] }) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  return (
    <div className="risk-tooltip">
      <strong>{point.name}</strong>
      <span>Риск: {formatNumber(point.risk, 1)}%</span>
      <span>Доходность: {formatNumber(point.reward, 1)}%</span>
    </div>
  )
}

interface RiskLabelProps {
  x?: number
  y?: number
  value?: string
  kind?: 'asset' | 'portfolio'
}

function RiskLabel({ x = 0, y = 0, value = '', kind = 'asset' }: RiskLabelProps) {
  const assetOffsets: Record<string, { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' }> = {
    'Вклад BYN': { dx: 0, dy: -13, anchor: 'middle' },
    'Вклад USD': { dx: -10, dy: 16, anchor: 'end' },
    'Облигации': { dx: 10, dy: -12, anchor: 'start' },
  }
  const portfolioOffsets: Record<string, { dx: number; dy: number; anchor: 'start' | 'middle' | 'end' }> = {
    'Консервативный': { dx: 10, dy: 0, anchor: 'start' },
    'Сбалансированный': { dx: 10, dy: 24, anchor: 'start' },
    'Рисковый': { dx: 0, dy: 19, anchor: 'middle' },
  }
  const fallback = kind === 'asset'
    ? { dx: 0, dy: -10, anchor: 'middle' as const }
    : { dx: 0, dy: 18, anchor: 'middle' as const }
  const offset = (kind === 'asset' ? assetOffsets[value] : portfolioOffsets[value]) ?? fallback

  return (
    <text
      x={x + offset.dx}
      y={y + offset.dy}
      textAnchor={offset.anchor}
      fill={kind === 'asset' ? '#69756f' : '#15231e'}
      fontSize={9}
      fontWeight={kind === 'portfolio' ? 600 : 400}
    >
      {value}
    </text>
  )
}

export function PortfolioScatter({ model }: { model: PortfolioModel }) {
  const assets: RiskPoint[] = model.assets.map((asset) => ({
    name: asset.shortName,
    risk: asset.volatility * 100,
    reward: asset.expectedReturn * 100,
    color: asset.color,
  }))
  const portfolios: RiskPoint[] = model.profiles.map((portfolio) => ({
    name: portfolio.definition.name,
    risk: portfolio.metrics.volatility * 100,
    reward: portfolio.metrics.expectedReturn * 100,
    color: portfolio.definition.color,
  }))

  return (
    <div className="risk-map">
      <div className="risk-map-head">
        <div><h4>Карта риска и доходности</h4><p>Годовые оценки · {model.currency}</p></div>
        <span><i /> Активы <b /> Портфели</span>
      </div>
      <div className="risk-map-canvas" aria-label="Диаграмма риска и доходности активов и портфелей">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 26, right: 18, bottom: 8, left: 0 }}>
            <CartesianGrid stroke="var(--line)" strokeDasharray="2 5" />
            <XAxis
              type="number"
              dataKey="risk"
              domain={[0, 'auto']}
              tick={{ fill: '#69756f', fontSize: 10 }}
              tickFormatter={(value: number) => `${formatNumber(value, 0)}%`}
              axisLine={false}
              tickLine={false}
              label={{ value: 'Волатильность', position: 'insideBottomRight', offset: -5, fill: '#69756f', fontSize: 10 }}
            />
            <YAxis
              type="number"
              dataKey="reward"
              domain={['auto', 'auto']}
              tick={{ fill: '#69756f', fontSize: 10 }}
              tickFormatter={(value: number) => `${formatNumber(value, 0)}%`}
              axisLine={false}
              tickLine={false}
              width={48}
            />
            <Tooltip content={<RiskTooltip />} cursor={{ strokeDasharray: '3 3', stroke: '#9aa8a1' }} />
            <Scatter data={assets} isAnimationActive={false}>
              {assets.map((point) => <Cell key={point.name} fill={point.color} fillOpacity={0.65} />)}
              <LabelList dataKey="name" content={<RiskLabel kind="asset" />} />
            </Scatter>
            <Scatter data={portfolios} shape="diamond" isAnimationActive={false}>
              {portfolios.map((point) => <Cell key={point.name} fill={point.color} stroke="#fafbf9" strokeWidth={2} />)}
              <LabelList dataKey="name" content={<RiskLabel kind="portfolio" />} />
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
