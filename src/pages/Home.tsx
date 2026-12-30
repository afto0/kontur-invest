import { useState, type ReactNode } from 'react'
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bitcoin,
  ChevronDown,
  CircleDollarSign,
  Coins,
  Diamond,
  ExternalLink,
  Landmark,
  PiggyBank,
  RefreshCw,
  ScanLine,
  ShieldAlert,
} from 'lucide-react'
import '../App.css'
import { MarketChart } from '@/components/MarketChart'
import { PortfolioLab } from '@/components/PortfolioLab'
import { ScenarioLab } from '@/components/ScenarioLab'
import { RateSettingsDialog } from '@/components/RateSettingsDialog'
import { TaxInflationDialog } from '@/components/TaxInflationDialog'
import { DEFAULT_RATES, DEFAULT_TAX_INFLATION, normalizeTaxInflationSettings } from '@/data/rates'
import { useMarketData } from '@/hooks/useMarketData'
import { usePersistentState } from '@/hooks/usePersistentState'
import {
  assetChange24h,
  assetReturn,
  convertFromUsd,
  formatMoney,
  formatNumber,
  formatPercent,
} from '@/lib/finance'
import type { AssetId, Currency, MarketAsset, RateSettings, TaxInflationSettings } from '@/types/finance'

const assetIcons: Record<AssetId, ReactNode> = {
  BTC: <Bitcoin size={22} />,
  ETH: <Diamond size={22} />,
  XAU: <Coins size={22} />,
}

function Change({ value, label }: { value: number | null; label: string }) {
  const positive = (value ?? 0) >= 0
  return (
    <div className="quote-change">
      <span>{label}</span>
      <strong className={value === null ? '' : positive ? 'positive' : 'negative'}>
        {value !== null && value !== 0 ? positive ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} /> : null}
        {formatPercent(value)}
      </strong>
    </div>
  )
}

function QuoteCard({ asset, currency, data }: { asset: MarketAsset; currency: Currency; data: ReturnType<typeof useMarketData>['data'] }) {
  const otherCurrency: Currency = currency === 'USD' ? 'BYN' : 'USD'
  const price = convertFromUsd(asset.priceUsd, currency, data.usdByn)
  const otherPrice = convertFromUsd(asset.priceUsd, otherCurrency, data.usdByn)
  const change = assetChange24h(asset, currency, data.usdByn, data.previousUsdByn)
  const monthReturn = assetReturn(asset, currency, data.fxHistory, data.usdByn)

  return (
    <article className="quote-card">
      <div className="quote-card-top">
        <div className="asset-identity">
          <span className="asset-icon" style={{ color: asset.color }}>{assetIcons[asset.id]}</span>
          <div><strong>{asset.name}</strong><span>{asset.ticker}</span></div>
        </div>
        <span className="source-label">{asset.source}</span>
      </div>
      <div className="quote-price">
        <strong>{formatMoney(price, currency)}</strong>
        <span>≈ {formatMoney(otherPrice, otherCurrency)}</span>
      </div>
      <div className="quote-metrics">
        <Change value={change} label="24 часа" />
        <Change value={monthReturn} label="30 дней" />
      </div>
    </article>
  )
}

export default function Home() {
  const { data, loading, error, refresh } = useMarketData()
  const [currency, setCurrency] = usePersistentState<Currency>('kontur-currency', 'BYN')
  const [settings, setSettings] = usePersistentState<RateSettings>('kontur-rates', DEFAULT_RATES)
  const [taxInflation, setTaxInflation] = usePersistentState<TaxInflationSettings>(
    'kontur-tax-inflation-v1',
    DEFAULT_TAX_INFLATION,
    normalizeTaxInflationSettings,
  )
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [taxSettingsOpen, setTaxSettingsOpen] = useState(false)
  const fxDayChange = data.usdByn / data.previousUsdByn - 1
  const rateDate = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }).format(
    new Date(data.rateDate),
  )

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="app-shell" id="top">
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Контур — наверх">
          <span className="brand-mark"><ScanLine size={22} /></span>
          <span>КОНТУР<small>инвестиции без валютных иллюзий</small></span>
        </a>
        <nav className="main-nav" aria-label="Основная навигация">
          <a href="#market">Рынок</a>
          <a href="#portfolio">Портфель</a>
          <a href="#backtest">Backtest</a>
          <a href="#scenarios">Сценарии</a>
          <a href="#methodology">Методика</a>
        </nav>
        <div className="currency-switch" role="group" aria-label="Валюта отображения">
          {(['USD', 'BYN'] as Currency[]).map((item) => (
            <button
              type="button"
              key={item}
              className={currency === item ? 'selected' : ''}
              onClick={() => setCurrency(item)}
              aria-pressed={currency === item}
            >
              {item}
            </button>
          ))}
        </div>
      </header>

      <main>
        <section className="hero section-container">
          <div className="hero-copy">
            <div className="hero-kicker"><span /> Единая валютная линза для ваших решений</div>
            <h1>Сравнивайте активы.<br /><em>Учитывайте валюту.</em></h1>
            <p>
              Криптовалюты, золото, вклады и гособлигации — в одном срезе. Показываем не только цену актива, но и то, что происходит с вашим результатом в долларах и белорусских рублях.
            </p>
            <div className="hero-actions">
              <button type="button" className="button button-primary" onClick={() => scrollTo('scenarios')}>
                Проверить сценарий <ArrowRight size={18} />
              </button>
              <a className="button button-secondary" href="#market">Смотреть рынок</a>
            </div>
            <div className="hero-note"><ShieldAlert size={17} /> Рост в USD не всегда означает такой же рост в BYN — и наоборот.</div>
          </div>

          <aside className="fx-panel" aria-label="Официальный курс доллара">
            <div className="fx-panel-head">
              <span>Официальный курс НБРБ</span>
              <span className={data.live ? 'live-badge' : 'live-badge offline'}><i />{data.live ? 'LIVE' : 'СНИМОК'}</span>
            </div>
            <div className="fx-symbol">USD <ArrowRight size={22} /> BYN</div>
            <div className="fx-rate">{formatNumber(data.usdByn, 4)}</div>
            <div className="fx-rate-caption">белорусских рублей за 1 доллар США</div>
            <div className="fx-day">
              <span>Изменение за день</span>
              <strong className={fxDayChange >= 0 ? 'positive-on-dark' : 'negative-on-dark'}>{formatPercent(fxDayChange, 2)}</strong>
            </div>
            <div className="fx-footer">
              <span>{rateDate}</span>
              <span>Источник: api.nbrb.by</span>
            </div>
          </aside>
        </section>

        <section className="market-section section-container" id="market">
          <div className="section-heading">
            <div>
              <span className="section-kicker">Рыночный срез</span>
              <h2>Одна цена. Два денежных результата.</h2>
              <p>Переключатель USD/BYN в шапке меняет все котировки, динамику и сценарии.</p>
            </div>
            <div className="data-freshness">
              <span className={data.live ? 'status-dot' : 'status-dot offline'} />
              <div>
                <strong>{data.live ? 'Данные обновляются' : 'Резервный снимок'}</strong>
                <span>{data.updatedAt ? `Обновлено в ${data.updatedAt.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}` : 'Проверьте подключение к источникам'}</span>
              </div>
              <button type="button" onClick={() => void refresh()} disabled={loading} aria-label="Обновить котировки" title="Обновить котировки">
                <RefreshCw size={18} className={loading ? 'spinning' : ''} />
              </button>
            </div>
          </div>
          {error ? <div className="data-warning" role="status">{error}</div> : null}

          <div className="quotes-grid">
            {data.assets.map((asset) => <QuoteCard key={asset.id} asset={asset} currency={currency} data={data} />)}
          </div>

          <MarketChart data={data} currency={currency} />

          <div className="screener-block">
            <div className="screener-heading">
              <div><h3>Скринер инструментов</h3><p>Рыночная динамика и договорная доходность — без смешения понятий.</p></div>
              <div className="screener-actions">
                <button type="button" className="text-button" onClick={() => setSettingsOpen(true)}>Изменить ставки <ArrowRight size={15} /></button>
                <button type="button" className="text-button" onClick={() => setTaxSettingsOpen(true)}>Налоги и инфляция <ArrowRight size={15} /></button>
              </div>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Инструмент</th>
                    <th>Цена / ставка</th>
                    <th>24 часа</th>
                    <th>30 дней</th>
                    <th>Условие</th>
                    <th>Риск</th>
                  </tr>
                </thead>
                <tbody>
                  {data.assets.map((asset) => (
                    <tr key={asset.id}>
                      <td data-label="Инструмент">
                        <div className="table-asset"><span style={{ color: asset.color }}>{assetIcons[asset.id]}</span><div><strong>{asset.name}</strong><small>{asset.ticker} · {asset.source}</small></div></div>
                      </td>
                      <td data-label="Цена / ставка"><strong className="numeric">{formatMoney(convertFromUsd(asset.priceUsd, currency, data.usdByn), currency)}</strong></td>
                      <td data-label="24 часа"><span className={assetChange24h(asset, currency, data.usdByn, data.previousUsdByn) >= 0 ? 'positive numeric' : 'negative numeric'}>{formatPercent(assetChange24h(asset, currency, data.usdByn, data.previousUsdByn))}</span></td>
                      <td data-label="30 дней"><span className={(assetReturn(asset, currency, data.fxHistory, data.usdByn) ?? 0) >= 0 ? 'positive numeric' : 'negative numeric'}>{formatPercent(assetReturn(asset, currency, data.fxHistory, data.usdByn))}</span></td>
                      <td data-label="Условие"><span className="muted-cell">{asset.id === 'XAU' ? 'Бессрочный контракт' : 'Рыночная цена'}</span></td>
                      <td data-label="Риск"><span className={asset.id === 'XAU' ? 'risk-badge medium' : 'risk-badge high'}>{asset.id === 'XAU' ? 'Средний' : 'Высокий'}</span></td>
                    </tr>
                  ))}
                  <tr>
                    <td data-label="Инструмент"><div className="table-asset"><span><PiggyBank size={21} /></span><div><strong>Вклад BYN</strong><small>Пользовательская ставка</small></div></div></td>
                    <td data-label="Цена / ставка"><strong className="numeric">{formatNumber(settings.bynDeposit, 1)}% годовых</strong></td>
                    <td data-label="24 часа" className="muted-cell">—</td><td data-label="30 дней" className="muted-cell">—</td>
                    <td data-label="Условие"><span className="muted-cell">Простой процент</span></td><td data-label="Риск"><span className="risk-badge low">Ниже рыночного</span></td>
                  </tr>
                  <tr>
                    <td data-label="Инструмент"><div className="table-asset"><span><CircleDollarSign size={21} /></span><div><strong>Вклад USD</strong><small>Пользовательская ставка</small></div></div></td>
                    <td data-label="Цена / ставка"><strong className="numeric">{formatNumber(settings.usdDeposit, 1)}% годовых</strong></td>
                    <td data-label="24 часа" className="muted-cell">—</td><td data-label="30 дней" className="muted-cell">—</td>
                    <td data-label="Условие"><span className="muted-cell">Есть валютный риск</span></td><td data-label="Риск"><span className="risk-badge low">Ниже рыночного</span></td>
                  </tr>
                  <tr>
                    <td data-label="Инструмент"><div className="table-asset"><span><Landmark size={21} /></span><div><strong>Гособлигации USD</strong><small>11 / 12 выпуски · Минфин РБ</small></div></div></td>
                    <td data-label="Цена / ставка"><strong className="numeric">{formatNumber(settings.usdBond, 1)}% купон</strong></td>
                    <td data-label="24 часа" className="muted-cell">—</td><td data-label="30 дней" className="muted-cell">—</td>
                    <td data-label="Условие"><span className="muted-cell">2 года · номинал $1 000 / $5 000</span></td><td data-label="Риск"><span className="risk-badge medium">Кредитный + FX</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section className="portfolio-section" id="portfolio">
          <div className="section-container">
            <div className="section-heading portfolio-title">
              <div>
                <span className="section-kicker">Оптимальный портфель</span>
                <h2>Не просто активы. Их пропорции.</h2>
                <p>Три модельных решения на основе доходности, ковариации и валютного риска — с явными ограничениями для каждого профиля.</p>
              </div>
              <div className="formula-chip">max μᵀw − γ/2 · wᵀΣw</div>
            </div>
            <PortfolioLab
              data={data}
              currency={currency}
              settings={settings}
              taxInflation={taxInflation}
              onOpenTaxSettings={() => setTaxSettingsOpen(true)}
            />
          </div>
        </section>

        <section className="scenario-section" id="scenarios">
          <div className="section-container">
            <div className="section-heading scenario-title">
              <div><span className="section-kicker">Сценарная лаборатория</span><h2>А если курс изменится?</h2><p>Задайте два допущения — по активу и по USD/BYN. Остальное посчитаем.</p></div>
              <div className="formula-chip">R<sub>BYN</sub> = (1 + R<sub>USD</sub>) × (1 + ΔFX) − 1</div>
            </div>
            <ScenarioLab
              data={data}
              currency={currency}
              settings={settings}
              taxInflation={taxInflation}
              onOpenSettings={() => setSettingsOpen(true)}
              onOpenTaxSettings={() => setTaxSettingsOpen(true)}
            />
          </div>
        </section>

        <section className="method-section section-container" id="methodology">
          <div className="method-intro">
            <span className="section-kicker">Методика и источники</span>
            <h2>Числам можно задать вопрос.</h2>
            <p>Каждый показатель имеет источник и ограничение. Никаких «средних гарантированных доходностей» для рыночных активов.</p>
          </div>
          <div className="method-details">
            <details open>
              <summary>Как считается валютный эффект <ChevronDown size={19} /></summary>
              <div className="details-body">
                <p>Если актив вырос на 10% в USD, а USD/BYN снизился на 8%, результат в BYN составит не 2%, а <strong>1,2%</strong>: 1,10 × 0,92 − 1. Перекрёстный член важен именно при сильных движениях рынка.</p>
                <code>R(BYN) = [P₁ / P₀] × [FX₁ / FX₀] − 1</code>
              </div>
            </details>
            <details>
              <summary>Как учитываются налоги и инфляция <ChevronDown size={19} /></summary>
              <div className="details-body source-links">
                <p><strong>Базовый профиль.</strong> Частное физическое лицо — налоговый резидент Республики Беларусь. Ставки редактируются в диалоге «Налоги и инфляция». По умолчанию используется модельная эффективная ставка 13% для BTC, ETH, XAUUSDT и вкладов; для 11-го и 12-го выпусков гособлигаций — 0%, поскольку Минфин прямо указывает освобождение доходов физических лиц от подоходного налога. Для вклада можно поставить 0%, если конкретный договор соответствует условиям льготы: универсальное освобождение здесь не предполагается.</p>
                <p><strong>Сценарий.</strong> Налог начисляется только на положительную модельную прибыль: <code>Налог = max(0, Vgross − V₀) × τ</code>. Затем <code>Vnet = Vgross − Налог</code>. При убытке модельный налог равен нулю; автоматический зачёт убытков, вычеты и льготы не моделируются. Простой процент вкладов и купона по-прежнему применяется до налога.</p>
                <p><strong>Реальный доход.</strong> Чистый капитал переводится в покупательную способность начала периода: <code>Vreal = Vnet / (1 + π)^T</code>, где T — срок в годах. Реальная совокупная доходность: <code>Vreal / V₀ − 1</code>; реальная годовая: <code>Rreal = (1 + Rnet) / (1 + π) − 1</code>. Для USD используется инфляция США, для BYN — инфляция Беларуси. Валютный эффект и налог считаются последовательно, а не складываются.</p>
                <p><strong>Допущения по инфляции.</strong> Начальные 3,7% для USD — CPI-U за 12 месяцев к ноябрю 2026 года по релизу BLS от 10 декабря 2026 года. Начальные 5,0% для BYN — ИПЦ ноября 2026 года к ноябрю 2025 года по Белстату. Это постоянная пользовательская годовая ставка для всего срока, а не прогноз и не историческая месячная CPI-серия.</p>
                <p><strong>Важное налоговое ограничение.</strong> Формула «прибыль × ставка» не заменяет декларацию. Для разрешённых операций с токенами на зарубежных площадках МНС указывает, что фактическая база может определяться по фактически полученным деньгам без учёта расходов на приобретение токенов. Операции через резидентов ПВТ могут иметь иной режим. Повышенные ставки для отдельных совокупностей доходов, льготы и вычеты автоматически не определяются. XAUUSDT модельно отнесён к цифровому деривативу с отдельной ставкой; юридическая квалификация конкретного контракта может отличаться.</p>
                <p><strong>Backtest.</strong> При продаже налоговая база позиции уменьшается пропорционально проданной доле, при покупке увеличивается на вложенную сумму. Положительная реализованная прибыль накапливается отдельно по каждому активу; в конце добавляется положительная нереализованная прибыль открытых позиций. Убытки между активами не зачитываются. Налог не списывается из промежуточного капитала, поэтому это оценка при реализации без моделирования дат уплаты и потери реинвестирования. График и риск-метрики остаются валовыми. Оптимизатор использует валовые ожидаемые доходности.</p>
                <div>
                  <a href="https://nalog.gov.by/news/34207/" target="_blank" rel="noreferrer">МНС · ставки подоходного налога <ExternalLink size={14} /></a>
                  <a href="https://nalog.gov.by/clarifications/clarifications/29122/" target="_blank" rel="noreferrer">МНС · операции с токенами <ExternalLink size={14} /></a>
                  <a href="https://www.minfin.gov.by/ru/public_debt/pressreleases/394642df07c34eca.html" target="_blank" rel="noreferrer">Минфин · налоговые условия выпусков <ExternalLink size={14} /></a>
                  <a href="https://www.belstat.gov.by/o-belstate_2/novosti-i-meropriyatiya/novosti/ob_izmenenii_potrebitelskikh_tsen_v_noyabre_2026_g/" target="_blank" rel="noreferrer">Белстат · ИПЦ за ноябрь 2026 <ExternalLink size={14} /></a>
                  <a href="https://www.bls.gov/news.release/cpi.nr0.htm" target="_blank" rel="noreferrer">BLS · CPI-U <ExternalLink size={14} /></a>
                </div>
                <p>Это сценарная оценка, а не налоговая консультация. Комиссии и спреды по-прежнему не учитываются.</p>
              </div>
            </details>
            <details>
              <summary>Как строится оптимальный портфель <ChevronDown size={19} /></summary>
              <div className="details-body">
                <p><strong>Выборка.</strong> Используются общие даты BTC, ETH и XAUUSDT — до 365 дней, фактическая глубина ограничена доступной историей золота. Для каждой даты берём официальный USD/BYN. Дневные доходности в BYN: <code>r(BYN) = (1 + r(USD)) × FX₁ / FX₀ − 1</code>. Для BYN-вклада в USD курс входит обратно: <code>(1 + r(BYN)) × FX₀ / FX₁ − 1</code>.</p>
                <p><strong>Ожидаемая доходность.</strong> Для рыночных активов — аннуализированная геометрическая историческая доходность: <code>μ = (P₁ / P₀)^(365 / N) − 1</code>. Для вкладов и облигаций — текущая пользовательская годовая ставка, переведённая в валюту результата через историческое изменение FX. Дневная ставка защитных инструментов: <code>(1 + r)^(1 / 365) − 1</code>.</p>
                <p><strong>Риск.</strong> Выборочная ковариация дневных простых доходностей умножается на 365. Решается задача Марковица: <code>max μᵀw − γ/2 × wᵀΣw</code> при <code>Σwᵢ = 1</code> и <code>wᵢ ≥ 0</code>. Короткие продажи и заёмные средства запрещены. Для численной устойчивости к диагонали матрицы добавляется 10⁻⁷.</p>
                <div className="method-table-scroll">
                  <table className="methodology-table">
                    <thead><tr><th>Профиль</th><th>γ</th><th>Крипта</th><th>Золото</th><th>Вклады и облигации</th></tr></thead>
                    <tbody>
                      <tr><td>Консервативный</td><td>12</td><td>0–5%</td><td>0–15%</td><td>80–100%</td></tr>
                      <tr><td>Сбалансированный</td><td>5</td><td>10–25%</td><td>5–25%</td><td>50–85%</td></tr>
                      <tr><td>Рисковый</td><td>2</td><td>35–65%</td><td>5–30%</td><td>10–55%</td></tr>
                    </tbody>
                  </table>
                </div>
                <p><strong>Индивидуальные максимумы.</strong> BTC: 3 / 15 / 40%; ETH: 2 / 10 / 25%; XAU: 15 / 25 / 30%; BYN-вклад: 100 / 80 / 50%; USD-вклад: 50 / 50 / 35%; облигации: 50 / 50 / 35% для консервативного / сбалансированного / рискового профиля соответственно. Решение находится двойственным методом Голдфарба—Иднани.</p>
                <a href="https://www.npmjs.com/package/quadprog" target="_blank" rel="noreferrer">Библиотека решателя quadprog <ExternalLink size={14} /></a>
              </div>
            </details>
            <details>
              <summary>Как измеряются риски портфеля <ChevronDown size={19} /></summary>
              <div className="details-body">
                <p><strong>Волатильность:</strong> <code>σₚ = √(wᵀΣw)</code>. <strong>Шарп:</strong> <code>(μₚ − rᶠ) / σₚ</code>, где безрисковая ставка условно равна ставке BYN-вклада для расчёта в BYN и USD-вклада для расчёта в USD. Это допущение, а не утверждение об отсутствии риска банка.</p>
                <p><strong>Максимальная просадка</strong> — наибольшее снижение смоделированной стоимости от предыдущего пика. <strong>CVaR 95%</strong> — средняя доходность худших 5% дней; это ожидаемый убыток в хвосте, а не максимально возможная потеря. Для обеих исторических метрик портфель ежедневно возвращается к целевым долям.</p>
                <p><strong>Валютный стресс-тест</strong> прибавляет или вычитает 10 процентных пунктов из аннуализированного изменения USD/BYN. Долларовые активы пересчитываются в BYN через новый FX, BYN-вклад в USD — через обратный курс. Веса портфеля внутри теста не меняются.</p>
              </div>
            </details>
            <details>
              <summary>Как устроен исторический backtest <ChevronDown size={19} /></summary>
              <div className="details-body">
                <p><strong>Схема walk-forward.</strong> Первые 120 общих дневных доходностей образуют начальное обучающее окно и не входят в проверяемый результат. Тест начинается со следующей доходности. На каждой ребалансировке обучающее окно расширяется: оценки μ и Σ используют только наблюдения до даты решения. Будущие цены не участвуют ни в текущем составе, ни в последующих его изменениях.</p>
                <p><strong>Ежемесячная ребалансировка.</strong> Первая происходит в начале теста, следующие — на первой общей дате каждого нового календарного месяца. В этот момент решается та же задача Марковица с ограничениями выбранного профиля. Между ребалансировками доли не удерживаются искусственно, а меняются вместе с ценами: <code>Vᵢ,t = Vᵢ,t−1 × (1 + rᵢ,t)</code>, <code>Vₚ,t = ΣVᵢ,t</code>. При ребалансировке стоимость каждой позиции возвращается к <code>wᵢ × Vₚ</code>.</p>
                <p><strong>Результаты.</strong> Совокупная валовая доходность: <code>Vₜ / V₀ − 1</code>; валовая аннуализированная: <code>(Vₜ / V₀)^(365 / N) − 1</code>. Чистые показатели вычитают оценку налога при реализации, а реальные дополнительно дисконтируются на пользовательскую инфляцию за фактический срок теста. Волатильность — выборочное стандартное отклонение реализованных валовых дневных доходностей × √365. Шарп использует валовую реализованную CAGR и ту же условную безрисковую ставку, что и текущий портфель. Просадка и CVaR рассчитываются только на валовом тестовом отрезке.</p>
                <p><strong>Оборот.</strong> На ребалансировке он равен <code>0,5 × Σ|wᵢ,целевой − wᵢ,дрейфовый|</code>; значения суммируются по тесту. Стартовое размещение в оборот не входит. Это мера торговой активности, а не списанные издержки: комиссии из стоимости не вычитаются. Налог рассчитывается отдельно по налоговой базе позиций и также не уменьшает промежуточный валовой капитал.</p>
                <p><strong>Бенчмарк.</strong> Портфель сравнивается с вкладом BYN для расчёта в BYN и вкладом USD для расчёта в USD. Оба ряда начинаются со 100. Текущие пользовательские ставки вкладов и купон применяются задним числом ко всему периоду, поэтому backtest не восстанавливает историю изменения банковских условий.</p>
              </div>
            </details>
            <details>
              <summary>Откуда поступают данные <ChevronDown size={19} /></summary>
              <div className="details-body source-links">
                <p>BTC и ETH: спотовые пары Binance. XAUUSDT: бессрочный контракт Bybit, поэтому цена может отличаться от спотового золота и включает риск дериватива. Официальный курс и его история: Национальный банк Республики Беларусь.</p>
                <div>
                  <a href="https://www.nbrb.by/apihelp/exrates" target="_blank" rel="noreferrer">API НБРБ <ExternalLink size={14} /></a>
                  <a href="https://developers.binance.com/docs/binance-spot-api-docs/rest-api/market-data-endpoints" target="_blank" rel="noreferrer">Binance Market Data <ExternalLink size={14} /></a>
                  <a href="https://bybit-exchange.github.io/docs/v5/market/tickers" target="_blank" rel="noreferrer">Bybit Tickers <ExternalLink size={14} /></a>
                </div>
              </div>
            </details>
            <details>
              <summary>Что модель пока не учитывает <ChevronDown size={19} /></summary>
              <div className="details-body">
                <p>Не учитываются комиссии, спреды обмена, фандинг XAUUSDT, ограничения по досрочному снятию вклада и изменение цены облигации. Налоги и инфляция оцениваются по упрощённым пользовательским ставкам: фактическая налоговая база, даты уплаты, льготы, вычеты, зачёт убытков и потеря реинвестирования автоматически не моделируются. Для текущего портфеля и backtest не моделируются издержки ребалансировки. Backtest применяет сегодняшние ставки задним числом и доступен только на коротком отрезке после начальных 120 наблюдений. Историческая доходность используется как ожидаемая только для прозрачного модельного сравнения: это не прогноз. Ковариации нестабильны, а CVaR и просадка по прошлым данным не ограничивают будущие потери. Это не персональная инвестиционная или налоговая рекомендация.</p>
                <a href="https://www.minfin.gov.by/ru/public_debt/pressreleases/394642df07c34eca.html" target="_blank" rel="noreferrer">Условия 11-го и 12-го выпусков Минфина <ExternalLink size={14} /></a>
              </div>
            </details>
          </div>
        </section>
      </main>

      <footer className="site-footer section-container">
        <a className="brand footer-brand" href="#top"><span className="brand-mark"><ScanLine size={20} /></span><span>КОНТУР</span></a>
        <p>Сначала валюта измерения. Потом вывод о доходности.</p>
        <span>Прототип · данные не являются рекомендацией</span>
      </footer>

      <RateSettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} settings={settings} onSave={setSettings} />
      <TaxInflationDialog
        open={taxSettingsOpen}
        onOpenChange={setTaxSettingsOpen}
        settings={taxInflation}
        onSave={setTaxInflation}
      />
    </div>
  )
}
