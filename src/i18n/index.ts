import { en } from './en.js'
import { zhHans } from './zh-Hans.js'
import { zhHant } from './zh-Hant.js'
import { ja } from './ja.js'
import { ko } from './ko.js'

export const messages = { 'zh-Hans': zhHans, 'zh-Hant': zhHant, ja, en, ko }
export type Locale = keyof typeof messages
export type Preference = Locale | 'auto'
export const names: Record<Locale, string> = {
  'zh-Hans': '简体中文',
  'zh-Hant': '繁體中文',
  ja: '日本語',
  en: 'English',
  ko: '한국어',
}

export function preference(value: string | null): Preference {
  return value && Object.hasOwn(messages, value) ? (value as Locale) : 'auto'
}

// Preserve the browser's preference order and explicit script, e.g. zh-Hans-HK.
export function resolveLocale(choice: Preference, languages: readonly string[]): Locale {
  if (choice !== 'auto') return choice
  for (const tag of languages) {
    try {
      const locale = new Intl.Locale(tag.replaceAll('_', '-'))
      const language = locale.language
      if (language === 'zh') return locale.maximize().script === 'Hant' ? 'zh-Hant' : 'zh-Hans'
      if (language === 'en' || language === 'ja' || language === 'ko') return language
    } catch {
      /* Ignore malformed tags and continue to the next preference. */
    }
  }
  return 'en'
}
