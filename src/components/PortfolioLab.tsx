import { useMemo, useState, type CSSProperties } from 'react'
import { AlertTriangle, Scale, ShieldCheck, TrendingUp } from 'lucide-react'
import { BacktestPanel } from '@/components/BacktestPanel'
import { PortfolioScatter } from '@/components/PortfolioScatter'
import { formatMoney, formatNumber, formatPercent } from '@/lib/finance'
import { buildPortfolioModel, PORTFOLIO_ASSETS, type ProfileId } from '@/lib/portfolio'
import type { Currency, MarketData, RateSettings, TaxInflationSettings } from '@/types/finance'

const profileIcons = {
  conservative: ShieldCheck,
  balanced: Scale,
  aggressive: TrendingUp,
}

export function PortfolioLab({
  data,
  currency,
  settings,
  taxInflation,
  onOpenTaxSettings,
}: {
  data: MarketData
  currency: Currency
  settings: RateSettings
  taxInflation: TaxInflationSettings
  onOpenTaxSettings: () => void
}) {
  const [selectedId, setSelectedId] = useState<ProfileId>('balanced')
  const [amount, setAmount] = useState(10000)
  const model = useMemo(() => buildPortfolioModel(data, currency, settings), [currency, data, settings])

  if (!model) {
    return (
      <div className="portfolio-unavailable">
        <AlertTriangle size={24} />
        <div><strong>Для оптимизации нужна общая история активов</strong><p>Раздел станет доступен после загрузки не менее 60 синхронизированных дневных наблюдений.</p></div>
      </div>
    )
  }

  const selected = model.profiles.find((profile) => profile.definition.id === selectedId) ?? model.profiles[0]
  const period = `${new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(Date.parse(`${model.periodStart}T00:00:00Z`))} — ${new Intl.DateTimeFormat('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(Date.parse(`${model.periodEnd}T00:00:00Z`))}`

  return (
    <div className="portfolio-workspace">
      <div className="portfolio-toolbar">
        <div>
          <span className="control-index">Капитал для распределения</span>
          <div className="amount-input portfolio-amount">
            <input
              id="portfolio-amount"
              aria-label="Капитал для оптимального портфеля"
              type="number"
              min="1"
              step="100"
              value={amount}
              onChange={(event) => setAmount(Number(event.target.value))}
            />
            <span>{currency}</span>
          </div>
        </div>
        <div className="model-sample">
          <span>Обучающая выборка</span>
          <strong>{model.observations} дневных наблюдений</strong>
          <small>{period} · доходность и риск в {currency}</small>
        </div>
      </div>

      <div className="profile-grid" role="group" aria-label="Профили оптимального портфеля">
        {model.profiles.map((profile) => {
          const Icon = profileIcons[profile.definition.id]
          const active = profile.definition.id === selected.definition.id
          return (
            <button
              type="button"
              key={profile.definition.id}
              className={active ? 'profile-card active' : 'profile-card'}
              onClick={() => setSelectedId(profile.definition.id)}
              aria-pressed={active}
              style={{ '--profile-color': profile.definition.color } as CSSProperties}
            >
              <span className="profile-card-top"><Icon size={21} /><span>{active ? 'Выбран' : 'Сравнить'}</span></span>
              <strong>{profile.definition.name}</strong>
              <p>{profile.definition.tagline}</p>
              <div className="profile-card-metrics">
                <span><small>Доходность*</small><b>{formatPercent(profile.metrics.expectedReturn)}</b></span>
                <span><small>Волатильность</small><b>{formatNumber(profile.metrics.volatility * 100, 1)}%</b></span>
                <span><small>Шарп</small><b>{profile.metrics.sharpe === null ? '—' : formatNumber(profile.metrics.sharpe, 2)}</b></span>
              </div>
            </button>
          )
        })}
      </div>

      <div className="portfolio-result">
        <div className="portfolio-result-head">
          <div>
            <span className="section-kicker">Оптимальный состав · {currency}</span>
            <h3>{selected.definition.name} портфель</h3>
            <p>{selected.definition.description}</p>
          </div>
          <span className="portfolio-constraint">{selected.definition.constraintText}</span>
        </div>

        <div className="portfolio-metric-strip">
          <div><span>Ожидаемая доходность*</span><strong>{formatPercent(selected.metrics.expectedReturn)}</strong></div>
          <div><span>Годовая волатильность</span><strong>{formatNumber(selected.metrics.volatility * 100, 1)}%</strong></div>
          <div><span>Коэффициент Шарпа</span><strong>{selected.metrics.sharpe === null ? '—' : formatNumber(selected.metrics.sharpe, 2)}</strong></div>
          <div><span>Макс. просадка · история</span><strong className="negative">{formatPercent(selected.metrics.maxDrawdown)}</strong></div>
          <div><span>CVaR 95% · 1 день</span><strong className={selected.metrics.cvar95 >= 0 ? 'positive' : 'negative'}>{formatPercent(selected.metrics.cvar95, 2)}</strong></div>
        </div>

        <div className="allocation-section">
          <div className="allocation-heading"><h4>Распределение капитала</h4><span>{amount > 0 ? formatMoney(amount, currency) : 'Введите сумму больше нуля'}</span></div>
          <div className="allocation-bar" aria-label="Доли активов в выбранном портфеле">
            {PORTFOLIO_ASSETS.map((asset) => selected.weights[asset.id] > 0.0001 ? (
              <span
                key={asset.id}
                style={{ width: `${selected.weights[asset.id] * 100}%`, backgroundColor: asset.color }}
                title={`${asset.name}: ${formatNumber(selected.weights[asset.id] * 100, 1)}%`}
              />
            ) : null)}
          </div>
        </div>

        <div className="portfolio-detail-grid">
          <div className="allocation-table-wrap">
            <table className="allocation-table">
              <thead><tr><th>Актив</th><th>Доходность*</th><th>Риск</th><th>Доля</th><th>Капитал</th></tr></thead>
              <tbody>
                {model.assets.map((asset) => (
                  <tr key={asset.id}>
                    <td data-label="Актив"><div className="allocation-asset"><i style={{ backgroundColor: asset.color }} /><strong>{asset.name}</strong></div></td>
                    <td data-label="Доходность*"><span className={asset.expectedReturn >= 0 ? 'positive numeric' : 'negative numeric'}>{formatPercent(asset.expectedReturn)}</span></td>
                    <td data-label="Риск"><span className="numeric">{formatNumber(asset.volatility * 100, 1)}%</span></td>
                    <td data-label="Доля"><strong className="numeric">{formatNumber(selected.weights[asset.id] * 100, 1)}%</strong></td>
                    <td data-label="Капитал"><strong className="numeric">{amount > 0 ? formatMoney(amount * selected.weights[asset.id], currency) : '—'}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PortfolioScatter model={model} />
        </div>

        <div className="fx-stress-block">
          <div className="fx-stress-intro">
            <h4>Валютный стресс-тест</h4>
            <p>Как изменится ожидаемая годовая доходность этого состава при дополнительном сдвиге USD/BYN на 10 процентных пунктов.</p>
          </div>
          <div className="fx-stress-grid">
            {[
              { key: 'down' as const, name: 'BYN крепче', shock: '−10 п.п. к ΔUSD/BYN' },
              { key: 'base' as const, name: 'Базовый сценарий', shock: 'Без дополнительного шока' },
              { key: 'up' as const, name: 'BYN слабее', shock: '+10 п.п. к ΔUSD/BYN' },
            ].map((scenario) => (
              <div key={scenario.key} className={scenario.key === 'base' ? 'stress-scenario base' : 'stress-scenario'}>
                <span>{scenario.name}</span>
                <small>{scenario.shock}</small>
                <strong className={selected.metrics.fxStress[scenario.key] >= 0 ? 'positive' : 'negative'}>{formatPercent(selected.metrics.fxStress[scenario.key])}</strong>
              </div>
            ))}
          </div>
        </div>

        <p className="portfolio-footnote">* Историческая оценка, а не прогноз. Оптимизация использует валовые ожидаемые доходности; налоги и инфляция применяются к результатам backtest ниже. Комиссии, спреды, фандинг и стоимость ребалансировки не учитываются. Прошлая доходность не гарантирует будущую.</p>
      </div>

      <BacktestPanel
        data={data}
        currency={currency}
        settings={settings}
        taxInflation={taxInflation}
        selectedId={selected.definition.id}
        amount={amount}
        onSelectProfile={setSelectedId}
        onOpenTaxSettings={onOpenTaxSettings}
      />
    </div>
  )
}
