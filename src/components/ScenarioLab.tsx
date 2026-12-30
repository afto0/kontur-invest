import { useMemo, useState } from 'react'
import { ArrowRight, Info, Settings2 } from 'lucide-react'
import { Slider } from '@/components/ui/slider'
import { calculateScenario, formatMoney, formatNumber, formatPercent } from '@/lib/finance'
import type { AssetId, Currency, MarketData, RateSettings, TaxInflationSettings } from '@/types/finance'

export function ScenarioLab({
  data,
  currency,
  settings,
  taxInflation,
  onOpenSettings,
  onOpenTaxSettings,
}: {
  data: MarketData
  currency: Currency
  settings: RateSettings
  taxInflation: TaxInflationSettings
  onOpenSettings: () => void
  onOpenTaxSettings: () => void
}) {
  const [amount, setAmount] = useState(10000)
  const [months, setMonths] = useState(12)
  const [assetId, setAssetId] = useState<AssetId>('BTC')
  const [expectedReturn, setExpectedReturn] = useState(0.15)
  const [fxChange, setFxChange] = useState(0.1)

  const asset = data.assets.find((item) => item.id === assetId) ?? data.assets[0]
  const results = useMemo(
    () =>
      amount > 0
        ? calculateScenario({
            amount,
            currency,
            months,
            assetReturnUsd: expectedReturn,
            fxChange,
            usdByn: data.usdByn,
            bynDeposit: settings.bynDeposit / 100,
            usdDeposit: settings.usdDeposit / 100,
            usdBond: settings.usdBond / 100,
            assetId,
            assetName: asset.name,
            taxInflation,
          })
        : [],
    [amount, asset.name, assetId, currency, data.usdByn, expectedReturn, fxChange, months, settings, taxInflation],
  )

  const positiveMax = Math.max(0.01, ...results.map((item) => Math.max(0, item.netReturnPct)))
  const negativeMax = Math.max(0.01, ...results.map((item) => Math.max(0, -item.netReturnPct)))
  const combinedBynReturn = (1 + expectedReturn) * (1 + fxChange) - 1
  const currencyContribution = combinedBynReturn - expectedReturn
  const exitFx = data.usdByn * (1 + fxChange)

  return (
    <div className="scenario-grid">
      <div className="scenario-controls">
        <div className="scenario-control-head">
          <span className="control-index">Ваши допущения</span>
          <div className="scenario-setting-actions">
            <button type="button" className="text-button" onClick={onOpenSettings}>
              <Settings2 size={16} /> Ставки
            </button>
            <button type="button" className="text-button" onClick={onOpenTaxSettings}>
              <Settings2 size={16} /> Налоги и инфляция
            </button>
          </div>
        </div>

        <div className="field-group">
          <label htmlFor="scenario-amount">Сумма на старте</label>
          <div className="amount-input">
            <input
              id="scenario-amount"
              type="number"
              min="1"
              step="100"
              value={amount}
              onChange={(event) => setAmount(Number(event.target.value))}
              required
            />
            <span>{currency}</span>
          </div>
          {amount <= 0 ? <small className="form-error">Введите сумму больше нуля.</small> : null}
        </div>

        <div className="field-group">
          <span className="field-label">Что покупаем</span>
          <div className="segmented three">
            {data.assets.map((item) => (
              <button
                type="button"
                key={item.id}
                className={assetId === item.id ? 'selected' : ''}
                onClick={() => setAssetId(item.id)}
                aria-pressed={assetId === item.id}
              >
                {item.id}
              </button>
            ))}
          </div>
        </div>

        <div className="field-group">
          <span className="field-label">Горизонт</span>
          <div className="segmented three">
            {[12, 24, 36].map((value) => (
              <button
                type="button"
                key={value}
                className={months === value ? 'selected' : ''}
                onClick={() => setMonths(value)}
                aria-pressed={months === value}
              >
                {value} мес.
              </button>
            ))}
          </div>
        </div>

        <div className="slider-field">
          <div className="slider-label">
            <label htmlFor="asset-return-slider">Изменение {asset.id} в USD</label>
            <output>{formatPercent(expectedReturn, 0)}</output>
          </div>
          <Slider
            id="asset-return-slider"
            min={-80}
            max={150}
            step={1}
            value={[expectedReturn * 100]}
            onValueChange={(value) => setExpectedReturn(value[0] / 100)}
            aria-label="Ожидаемое изменение цены актива в долларах"
          />
          <div className="range-labels"><span>−80%</span><span>+150%</span></div>
        </div>

        <div className="slider-field">
          <div className="slider-label">
            <label htmlFor="fx-change-slider">Изменение курса USD/BYN</label>
            <output>{formatPercent(fxChange, 0)}</output>
          </div>
          <Slider
            id="fx-change-slider"
            min={-40}
            max={60}
            step={1}
            value={[fxChange * 100]}
            onValueChange={(value) => setFxChange(value[0] / 100)}
            aria-label="Ожидаемое изменение курса доллара к белорусскому рублю"
          />
          <div className="range-labels"><span>BYN крепче</span><span>BYN слабее</span></div>
        </div>

        <div className="preset-row" aria-label="Готовые валютные сценарии">
          {[
            { label: 'BYN крепче', value: -0.1 },
            { label: 'Курс без изменений', value: 0 },
            { label: 'BYN слабее', value: 0.1 },
          ].map((preset) => (
            <button
              type="button"
              key={preset.label}
              className={fxChange === preset.value ? 'preset active' : 'preset'}
              onClick={() => setFxChange(preset.value)}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="scenario-results" aria-live="polite">
        <div className="result-heading">
          <div>
            <span className="control-index">Чистый капитал через {months} мес.</span>
            <h3>{amount > 0 ? formatMoney(results[0].netFinalValue, currency) : '—'}</h3>
            <p>{asset.name} · после модельного налога · в {currency}</p>
          </div>
          <span className={results[0]?.netReturnPct >= 0 ? 'result-change positive' : 'result-change negative'}>
            {formatPercent(results[0]?.netReturnPct ?? 0)}
          </span>
        </div>

        <div className="scenario-net-summary">
          <div><span>Валовой капитал</span><strong>{amount > 0 ? formatMoney(results[0].finalValue, currency) : '—'}</strong><small>доходность {formatPercent(results[0]?.returnPct ?? 0)}</small></div>
          <div><span>Модельный налог</span><strong>{amount > 0 ? formatMoney(results[0].tax, currency) : '—'}</strong><small>только с положительной прибыли</small></div>
          <div className="real-result"><span>Реальный капитал</span><strong>{amount > 0 ? formatMoney(results[0].realFinalValue, currency) : '—'}</strong><small>после инфляции {formatPercent(results[0]?.realReturnPct ?? 0)}</small></div>
        </div>

        <div className="decomposition">
          <div>
            <span>Доходность актива в USD</span>
            <strong>{formatPercent(expectedReturn)}</strong>
          </div>
          <ArrowRight size={18} />
          <div>
            <span>Валютный эффект в BYN</span>
            <strong className={currencyContribution >= 0 ? 'positive' : 'negative'}>
              {formatPercent(currencyContribution)}
            </strong>
          </div>
          <ArrowRight size={18} />
          <div className="decomposition-total">
            <span>Итого в BYN</span>
            <strong>{formatPercent(combinedBynReturn)}</strong>
          </div>
        </div>

        <div className="comparison-list">
          <div className="comparison-header">
            <span>Если вложить ту же сумму</span>
            <span>Чистый итог / реальный результат</span>
          </div>
          {results.map((result) => {
            const positive = result.netReturnPct >= 0
            const width = positive
              ? (result.netReturnPct / positiveMax) * 65
              : (Math.abs(result.netReturnPct) / negativeMax) * 25
            const left = positive ? 30 : 30 - width
            return (
              <div className="comparison-row" key={result.id}>
                <div className="comparison-name">
                  <i style={{ backgroundColor: result.color }} />
                  <div><strong>{result.name}</strong><span>{result.note}</span></div>
                </div>
                <div className="comparison-value">
                  <strong>{formatMoney(result.netFinalValue, currency)}</strong>
                  <span className={positive ? 'positive' : 'negative'}>{formatPercent(result.netReturnPct)} чистыми</span>
                  <span className={result.realReturnPct >= 0 ? 'comparison-real positive' : 'comparison-real negative'}>
                    Реально: {formatMoney(result.realFinalValue, currency)} · {formatPercent(result.realReturnPct)}
                  </span>
                </div>
                <div className="return-track" aria-hidden="true">
                  <span className="zero-line" />
                  <span
                    className={positive ? 'return-bar positive-bar' : 'return-bar negative-bar'}
                    style={{ left: `${left}%`, width: `${Math.max(width, 0.8)}%`, backgroundColor: positive ? result.color : undefined }}
                  />
                </div>
              </div>
            )
          })}
        </div>

        <div className="exit-rate">
          <Info size={17} />
          <p>
            Курс на конец сценария: <strong>{formatNumber(exitFx, 4)} BYN за $1</strong>.
            Реальный результат дисконтирован на инфляцию {currency === 'USD' ? taxInflation.usdInflation : taxInflation.bynInflation}% годовых.
            Для облигаций показан только купонный доход; выпуски 11 / 12 рассчитаны на 2 года и не предусматривают досрочный выкуп.
          </p>
        </div>
      </div>
    </div>
  )
}
