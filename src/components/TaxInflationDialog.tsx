import { useState, type FormEvent } from 'react'
import { ExternalLink, RotateCcw, X } from 'lucide-react'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { DEFAULT_TAX_INFLATION } from '@/data/rates'
import type { TaxInflationSettings } from '@/types/finance'

interface TaxInflationDialogProps {
  open: boolean
  settings: TaxInflationSettings
  onSave: (settings: TaxInflationSettings) => void
  onOpenChange: (open: boolean) => void
}

const taxFields: { key: keyof TaxInflationSettings; label: string; note: string }[] = [
  { key: 'cryptoTax', label: 'BTC и ETH', note: 'Эффективная ставка на модельную прибыль' },
  { key: 'goldTax', label: 'Золото XAUUSDT', note: 'Отдельное допущение для цифрового дериватива' },
  { key: 'bynDepositTax', label: 'Вклад BYN', note: 'Поставьте 0%, если ваш вклад соответствует условиям освобождения' },
  { key: 'usdDepositTax', label: 'Вклад USD', note: 'Проверьте льготу по сроку и условиям конкретного договора' },
  { key: 'usdBondTax', label: 'Гособлигации USD, выпуски 11 / 12', note: 'По условиям Минфина доходы физических лиц освобождены' },
]

const inflationFields: { key: keyof TaxInflationSettings; label: string; note: string }[] = [
  { key: 'usdInflation', label: 'Инфляция США', note: 'CPI-U за 12 месяцев к ноябрю 2026 года · по умолчанию 3,7%' },
  { key: 'bynInflation', label: 'Инфляция Беларуси', note: 'ИПЦ за 12 месяцев к ноябрю 2026 года · по умолчанию 5,0%' },
]

function RateField({
  field,
  value,
  onChange,
}: {
  field: { key: keyof TaxInflationSettings; label: string; note: string }
  value: number
  onChange: (key: keyof TaxInflationSettings, value: string) => void
}) {
  return (
    <label className="tax-rate-field">
      <span><strong>{field.label}</strong><small>{field.note}</small></span>
      <div className="rate-input">
        <input
          type="number"
          min="0"
          max="100"
          step="0.1"
          required
          value={value}
          onChange={(event) => onChange(field.key, event.target.value)}
          aria-label={`${field.label}, процентов`}
        />
        <span>%</span>
      </div>
    </label>
  )
}

function TaxInflationContent({ settings, onSave, onOpenChange }: Omit<TaxInflationDialogProps, 'open'>) {
  const [form, setForm] = useState({ ...settings })
  const [error, setError] = useState('')

  const update = (key: keyof TaxInflationSettings, value: string) => {
    setForm((current) => ({ ...current, [key]: Number(value) }))
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const values = Object.values(form)
    if (values.some((value) => !Number.isFinite(value) || value < 0 || value > 100)) {
      setError('Укажите все значения в диапазоне от 0 до 100%.')
      return
    }
    onSave(form)
    onOpenChange(false)
  }

  return (
    <DialogContent className="settings-dialog tax-dialog" showCloseButton={false}>
      <DialogClose className="dialog-close" aria-label="Закрыть настройки налогов и инфляции">
        <X size={19} />
      </DialogClose>
      <DialogHeader>
        <DialogTitle>Налоги и инфляция</DialogTitle>
        <DialogDescription>
          Модель частного лица — налогового резидента Беларуси. Измените ставки под свой режим: настройки сохраняются в этом браузере.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="settings-form tax-settings-form">
        <fieldset>
          <legend>Эффективные налоговые ставки</legend>
          {taxFields.map((field) => <RateField key={field.key} field={field} value={form[field.key]} onChange={update} />)}
        </fieldset>
        <fieldset>
          <legend>Годовая инфляция</legend>
          {inflationFields.map((field) => <RateField key={field.key} field={field} value={form[field.key]} onChange={update} />)}
        </fieldset>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <div className="settings-note tax-warning">
          Налог рассчитывается как положительная модельная прибыль × ставка. Для операций с токенами на зарубежных площадках фактическая база может включать полученные деньги без вычета расходов на приобретение. Режим через резидентов ПВТ, вычеты, льготы и зачёт убытков здесь автоматически не определяются. Юридическая квалификация XAUUSDT зависит от конкретного контракта.
        </div>
        <div className="tax-source-links" aria-label="Официальные источники">
          <a href="https://nalog.gov.by/clarifications/clarifications/29122/" target="_blank" rel="noreferrer">МНС · токены <ExternalLink size={13} /></a>
          <a href="https://nalog.gov.by/news/34207/" target="_blank" rel="noreferrer">МНС · ставки <ExternalLink size={13} /></a>
          <a href="https://www.minfin.gov.by/ru/public_debt/pressreleases/394642df07c34eca.html" target="_blank" rel="noreferrer">Минфин · облигации <ExternalLink size={13} /></a>
          <a href="https://www.belstat.gov.by/o-belstate_2/novosti-i-meropriyatiya/novosti/ob_izmenenii_potrebitelskikh_tsen_v_noyabre_2026_g/" target="_blank" rel="noreferrer">Белстат · ИПЦ <ExternalLink size={13} /></a>
          <a href="https://www.bls.gov/news.release/cpi.nr0.htm" target="_blank" rel="noreferrer">BLS · CPI-U <ExternalLink size={13} /></a>
        </div>
        <p className="tax-disclaimer">Это сценарная оценка, а не налоговая консультация или готовая налоговая декларация.</p>
        <div className="settings-actions">
          <button type="button" className="button button-ghost" onClick={() => setForm({ ...DEFAULT_TAX_INFLATION })}>
            <RotateCcw size={16} /> Сбросить
          </button>
          <button type="submit" className="button button-primary">Сохранить и пересчитать</button>
        </div>
      </form>
    </DialogContent>
  )
}

export function TaxInflationDialog({ open, settings, onSave, onOpenChange }: TaxInflationDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? <TaxInflationContent settings={settings} onSave={onSave} onOpenChange={onOpenChange} /> : null}
    </Dialog>
  )
}
