import { useState, type FormEvent } from 'react'
import { RotateCcw, X } from 'lucide-react'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { DEFAULT_RATES } from '@/data/rates'
import type { RateSettings } from '@/types/finance'

interface SettingsProps {
  settings: RateSettings
  onSave: (settings: RateSettings) => void
  onOpenChange: (open: boolean) => void
}

function SettingsContent({ settings, onSave, onOpenChange }: SettingsProps) {
  const [form, setForm] = useState(settings)
  const [error, setError] = useState('')

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const values = Object.values(form)
    if (values.some((value) => !Number.isFinite(value) || value < 0 || value > 100)) {
      setError('Укажите ставки в диапазоне от 0 до 100%.')
      return
    }
    onSave(form)
    onOpenChange(false)
  }

  const update = (key: keyof RateSettings, value: string) => {
    setForm((current) => ({ ...current, [key]: Number(value) }))
  }

  return (
    <DialogContent className="settings-dialog" showCloseButton={false}>
      <DialogClose className="dialog-close" aria-label="Закрыть настройки">
        <X size={19} />
      </DialogClose>
      <DialogHeader>
        <DialogTitle>Ставки для сравнения</DialogTitle>
        <DialogDescription>
          Подставьте условия именно ваших продуктов. Значения сохраняются только в этом браузере.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="settings-form">
        <label>
          <span>Вклад в белорусских рублях</span>
          <div className="rate-input">
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              required
              value={form.bynDeposit}
              onChange={(event) => update('bynDeposit', event.target.value)}
              aria-label="Ставка вклада BYN"
            />
            <span>% годовых</span>
          </div>
        </label>
        <label>
          <span>Вклад в долларах США</span>
          <div className="rate-input">
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              required
              value={form.usdDeposit}
              onChange={(event) => update('usdDeposit', event.target.value)}
              aria-label="Ставка вклада USD"
            />
            <span>% годовых</span>
          </div>
        </label>
        <label>
          <span>Гособлигации, выпуски 11 / 12</span>
          <div className="rate-input">
            <input
              type="number"
              min="0"
              max="100"
              step="0.1"
              required
              value={form.usdBond}
              onChange={(event) => update('usdBond', event.target.value)}
              aria-label="Купон гособлигаций USD"
            />
            <span>% годовых</span>
          </div>
        </label>
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        <div className="settings-note">
          Для вкладов используется простой процент без капитализации. Для облигаций — купон, без учёта изменения рыночной цены.
        </div>
        <div className="settings-actions">
          <button type="button" className="button button-ghost" onClick={() => setForm(DEFAULT_RATES)}>
            <RotateCcw size={16} /> Сбросить
          </button>
          <button type="submit" className="button button-primary">Сохранить ставки</button>
        </div>
      </form>
    </DialogContent>
  )
}

export function RateSettingsDialog({
  open,
  onOpenChange,
  settings,
  onSave,
}: SettingsProps & { open: boolean }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? <SettingsContent settings={settings} onSave={onSave} onOpenChange={onOpenChange} /> : null}
    </Dialog>
  )
}
