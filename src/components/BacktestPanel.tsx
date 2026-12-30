import { useMemo } from 'react'
import { CalendarClock, ChevronDown, History, Settings2, ShieldCheck } from 'lucide-react'
import { BacktestChart } from '@/components/BacktestChart'
import { buildBacktestModel } from '@/lib/backtest'
import { formatMoney, formatNumber, formatPercent } from '@/lib/finance'
import { PORTFOLIO_ASSETS, type ProfileId } from '@/lib/portfolio'
import type { Currency, MarketData, RateSettings, TaxInflationSettings } from '@/types/finance'

const formatDate = (date: string, short = false) => new Intl.DateTimeFormat('ru-RU', short
  ? { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }
  : { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' },
).format(Date.parse(`${date}T00:00:00Z`))

interface BacktestPanelProps {
  data: MarketData
  currency: Currency
  settings: RateSettings
  taxInflation: TaxInflationSettings
  selectedId: ProfileId
  amount: number
  onSelectProfile: (id: ProfileId) => void
  onOpenTaxSettings: () => void
}

export function BacktestPanel({
  data,
  currency,
  settings,
  taxInflation,
  selectedId,
  amount,
  onSelectProfile,
  onOpenTaxSettings,
}: BacktestPanelProps) {
  const model = useMemo(
    () => buildBacktestModel(data, currency, settings, taxInflation),
    [currency, data, settings, taxInflation],
  )

  if (!model) {
    return (
      <div className="backtest-unavailable">
        <History size={22} />
        <div><strong>Для backtest пока недостаточно общей истории</strong><p>Нужно не менее 150 дневных наблюдений: 120 для первоначального обучения и 30 для проверки.</p></div>
      </div>
    )
  }

  const selected = model.profiles.find((profile) => profile.definition.id === selectedId) ?? model.profiles[0]
  const metrics = selected.metrics
  const hasCapital = Number.isFinite(amount) && amount > 0
  const capital = (value: number) => hasCapital ? formatMoney(amount * value, currency) : '—'
  const inflation = currency === 'USD' ? taxInflation.usdInflation : taxInflation.bynInflation

  return (
    <section className="backtest-panel" id="backtest" aria-labelledby="backtest-title">
      <div className="backtest-head">
        <div>
          <span className="section-kicker">Историческая проверка · walk-forward</span>
          <h3 id="backtest-title">Решение — только из прошлых данных.</h3>
          <p>Каждый месяц модель заново оценивает доходность и риск по уже доступной истории, меняет состав и проверяет его на следующем отрезке.</p>
        </div>
        <div className="backtest-actions">
          <span className="backtest-badge"><ShieldCheck size={16} /> Без подглядывания вперёд</span>
          <button type="button" className="text-button" onClick={onOpenTaxSettings}><Settings2 size={15} /> Налоги и инфляция</button>
        </div>
      </div>

      <div className="backtest-windows" aria-label="Периоды обучения и проверки">
        <div><span>01 · Первое обучение</span><strong>{model.trainingObservations} наблюдений</strong><small>{formatDate(model.trainingStart, true)} — {formatDate(model.trainingEnd, true)}</small></div>
        <div><span>02 · Проверка с ежемесячной ребалансировкой</span><strong>{model.observations} дней · {selected.rebalances.length} ребалансировок</strong><small>{formatDate(model.periodStart, true)} — {formatDate(model.periodEnd, true)}</small></div>
      </div>

      <div className="backtest-result-title">
        <div><span>Результат выбранного профиля</span><h4>{selected.definition.name}</h4></div>
        <p>{model.benchmarkName}: валовая <strong className={metrics.benchmarkReturn >= 0 ? 'positive' : 'negative'}>{formatPercent(metrics.benchmarkReturn)}</strong> · чистая <strong>{formatPercent(selected.benchmarkNetTotalReturn)}</strong> · реальная <strong>{formatPercent(selected.benchmarkRealTotalReturn)}</strong></p>
      </div>

      <div className="backtest-net-grid" aria-live="polite" aria-label="Результат после налогов и инфляции">
        <div className="backtest-net-card"><span>Валовой капитал</span><strong>{capital(selected.finalValue)}</strong><small>{formatPercent(metrics.totalReturn)} за период · CAGR {formatPercent(metrics.cagr)}</small></div>
        <div className="backtest-net-card tax-card"><span>Модельный налог</span><strong>{capital(selected.estimatedTax)}</strong><small>при реализации · не списан из пути</small></div>
        <div className="backtest-net-card primary"><span>Чистый капитал после налога</span><strong>{capital(selected.netFinalValue)}</strong><small>{formatPercent(selected.netTotalReturn)} за период · CAGR {formatPercent(selected.netCagr)}</small></div>
        <div className="backtest-net-card real-card"><span>Реальный капитал</span><strong>{capital(selected.realFinalValue)}</strong><small>{formatPercent(selected.realTotalReturn)} за период · CAGR {formatPercent(selected.realCagr)}</small></div>
      </div>
      <p className="backtest-inflation-note">Реальный результат выражен в покупательной способности начала периода при постоянной инфляции {formatNumber(inflation, 1)}% годовых. Риск-метрики ниже рассчитаны по валовому дневному пути.</p>

      <div className="backtest-metric-grid" aria-label="Валовые метрики риска">
        <div className="backtest-metric"><span>Максимальная просадка</span><strong className={metrics.maxDrawdown < 0 ? 'negative' : ''}>{formatPercent(metrics.maxDrawdown)}</strong><small>по валовой дневной стоимости</small></div>
        <div className="backtest-metric"><span>Годовая волатильность</span><strong>{formatNumber(metrics.volatility * 100, 1)}%</strong><small>дневные доходности × 365</small></div>
        <div className="backtest-metric"><span>Коэффициент Шарпа</span><strong>{metrics.sharpe === null ? '—' : formatNumber(metrics.sharpe, 2)}</strong><small>валовой · на тестовом отрезке</small></div>
        <div className="backtest-metric"><span>CVaR 95% · 1 день</span><strong className={metrics.cvar95 >= 0 ? 'positive' : 'negative'}>{formatPercent(metrics.cvar95, 2)}</strong><small>худшие 5% дней</small></div>
        <div className="backtest-metric"><span>Совокупный оборот</span><strong>{formatNumber(metrics.turnover * 100, 1)}%</strong><small>без стартового размещения</small></div>
        <div className="backtest-metric"><span>Налог бенчмарка</span><strong>{capital(selected.benchmarkEstimatedTax)}</strong><small>{model.benchmarkName} · модельная оценка</small></div>
      </div>

      <div className="backtest-main-grid">
        <BacktestChart result={selected} benchmarkName={model.benchmarkName} />
        <div className="backtest-profile-comparison">
          <div><span className="control-index">Сравнение профилей</span><h4>Чистый итог на одном отрезке</h4></div>
          <div className="backtest-profile-list" role="group" aria-label="Профили backtest">
            {model.profiles.map((profile) => {
              const active = profile.definition.id === selected.definition.id
              return (
                <button
                  type="button"
                  key={profile.definition.id}
                  className={active ? 'backtest-profile active' : 'backtest-profile'}
                  onClick={() => onSelectProfile(profile.definition.id)}
                  aria-pressed={active}
                >
                  <span><i style={{ backgroundColor: profile.definition.color }} />{profile.definition.name}<strong>{formatPercent(profile.netTotalReturn)}</strong></span>
                  <small>{capital(profile.netFinalValue)} · реально {formatPercent(profile.realTotalReturn)}<br />валовая {formatPercent(profile.metrics.totalReturn)} · просадка {formatPercent(profile.metrics.maxDrawdown)}</small>
                </button>
              )
            })}
          </div>
          <p>Выбор здесь синхронизирован с оптимальным составом выше.</p>
        </div>
      </div>

      <details className="rebalance-journal">
        <summary><span><CalendarClock size={18} /> Журнал ребалансировок</span><small>{selected.rebalances.length} записей</small><ChevronDown size={18} /></summary>
        <ol>
          {selected.rebalances.map((event, eventIndex) => {
            const allocation = PORTFOLIO_ASSETS
              .filter((asset) => event.weights[asset.id] >= 0.0005)
              .map((asset) => `${asset.shortName} ${formatNumber(event.weights[asset.id] * 100, 1)}%`)
              .join(' · ')
            return (
              <li key={event.date}>
                <time dateTime={event.date}>{formatDate(event.date, true)}</time>
                <span className="rebalance-allocation">{allocation}</span>
                <span className="rebalance-index">Индекс {formatNumber(event.value * 100, 2)}</span>
                <strong>{eventIndex === 0 ? 'Старт' : `Оборот ${formatNumber(event.turnover * 100, 1)}%`}</strong>
              </li>
            )
          })}
        </ol>
      </details>

      <p className="backtest-footnote">Налог — оценка при реализации без моделирования дат уплаты и потери реинвестирования. Автоматического зачёта убытков между активами нет. Комиссии, спреды, фандинг и издержки ребалансировки не учитываются. Текущие ставки вкладов и купон применяются ко всему историческому периоду. Короткий тестовый отрезок не доказывает устойчивость стратегии и не гарантирует будущий результат.</p>
    </section>
  )
}
