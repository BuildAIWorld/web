import { Select } from './controls'
import { ChevronDown } from 'lucide-react'
import { names, type Locale } from '../i18n'
import type { useLanguage } from '../i18n/useLanguage'

const flags: Record<Locale, string> = {
  'zh-Hans': '🇨🇳',
  'zh-Hant': '🇹🇼',
  ja: '🇯🇵',
  en: '🇺🇸',
  ko: '🇰🇷',
}
export function Language({ locale, choice, t, change }: ReturnType<typeof useLanguage>) {
  return (
    <label className="language" title={t.language}>
      <b className="flag" aria-hidden="true">
        {flags[locale]}
      </b>
      <span>{names[locale]}</span>
      <ChevronDown aria-hidden="true" />
      <Select
        overlay
        aria-label={t.language}
        value={choice}
        onChange={(e) => change(e.target.value)}
      >
        <option value="auto">🌐 {t.auto}</option>
        {Object.entries(names).map(([id, label]) => (
          <option lang={id} key={id} value={id}>
            {flags[id as Locale]} {label}
          </option>
        ))}
      </Select>
    </label>
  )
}
