import { useEffect, useState } from 'react'
import { messages, preference, resolveLocale, type Preference } from './index'

const key = 'myaiworld.language'
function initial(): Preference {
  try {
    return preference(localStorage.getItem(key))
  } catch {
    return 'auto'
  }
}
function browserLanguages() {
  return navigator.languages?.length ? navigator.languages : [navigator.language]
}

export function useLanguage() {
  const [choice, setChoice] = useState(initial)
  const [languages, setLanguages] = useState(browserLanguages)
  const locale = resolveLocale(choice, languages)
  const t = messages[locale]
  useEffect(() => {
    const sync = () => setLanguages(browserLanguages())
    window.addEventListener('languagechange', sync)
    return () => window.removeEventListener('languagechange', sync)
  }, [])
  useEffect(() => {
    document.documentElement.lang = locale
    document.title = 'My AI World · ' + t.title
  }, [locale, t])
  function change(value: string) {
    const next = preference(value)
    setChoice(next)
    try {
      if (next === 'auto') localStorage.removeItem(key)
      else localStorage.setItem(key, next)
    } catch {
      /* The current tab can still change language when storage is disabled. */
    }
  }
  return { t, locale, choice, change }
}
