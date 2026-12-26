import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import content from './en-content.json'
import drawings from './en-drawings.json'

const LocaleContext = createContext(null)
const storageKey = 'funnnny-lang'
const translations = { ...content, ...drawings }

function readLanguage() {
  if (typeof window === 'undefined') return 'zh'
  const requested = new URLSearchParams(window.location.search).get('lang')
  if (requested === 'zh' || requested === 'en') return requested
  try {
    return window.localStorage.getItem(storageKey) === 'en' ? 'en' : 'zh'
  } catch {
    return 'zh'
  }
}

function translate(value, dictionary) {
  if (typeof value === 'string') {
    if (/^(?:[a-z][a-z0-9+.-]*:|\/|\.{1,2}\/|#)/i.test(value) || !/\p{Script=Han}/u.test(value)) return value
    const result = Object.hasOwn(dictionary, value) ? dictionary[value] : null
    return typeof result === 'string' && result.trim() ? result : value
  }
  if (Array.isArray(value)) return value.map(item => translate(item, dictionary))
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, translate(item, dictionary)]))
  }
  return value
}

export function LocaleProvider({ children, overrides }) {
  const [lang, setLang] = useState(readLanguage)
  const en = lang === 'en'
  const toggle = useCallback(() => setLang(current => current === 'en' ? 'zh' : 'en'), [])
  const t = useCallback((chinese, english) => en ? english : chinese, [en])
  const dictionary = useMemo(() => overrides ? { ...translations, ...overrides } : translations, [overrides])
  const localize = useCallback(value => en ? translate(value, dictionary) : value, [en, dictionary])
  const locale = useMemo(() => ({ lang, en, toggle, t, localize }), [lang, en, toggle, t, localize])

  useEffect(() => {
    const sync = () => setLang(readLanguage())
    window.addEventListener('popstate', sync)
    return () => window.removeEventListener('popstate', sync)
  }, [])

  useEffect(() => {
    try {
      // A workbench preview should not change the preferred language of the main tab.
      if (window.parent === window) window.localStorage.setItem(storageKey, lang)
    } catch {
      // The explicit URL still works when the browser blocks storage.
    }
    const url = new URL(window.location.href)
    if (url.searchParams.get('lang') !== lang) {
      url.searchParams.set('lang', lang)
      window.history.replaceState(window.history.state, '', url)
    }
    document.documentElement.lang = en ? 'en' : 'zh-CN'
    const title = t('范钦威建筑设计作品集', 'Qinwei Fan’s Architecture Portfolio')
    const description = t('建筑设计 / 可持续实践 / 空间研究', 'Architecture / Sustainable Practice / Spatial Research')
    document.title = 'FUNNNNNY STUDIO | ' + title
    document.querySelector('meta[name="description"]')?.setAttribute('content', t(
      '范钦威，建筑设计师个人作品集。关注可持续建筑、空间体验与在地表达。',
      'Qinwei Fan’s architectural portfolio explores sustainable design, spatial experience and the character of each place.'
    ))
    for (const tag of document.querySelectorAll('meta[property="og:title"],meta[name="twitter:title"]')) {
      tag.content = 'FUNNNNNY STUDIO — ' + title
    }
    for (const tag of document.querySelectorAll('meta[property="og:description"],meta[name="twitter:description"]')) {
      tag.content = description
    }
  }, [lang, en, t])

  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>
}

export function useLocale() {
  const locale = useContext(LocaleContext)
  if (!locale) throw new Error('useLocale requires a LocaleProvider')
  return locale
}

export function LanguageToggle() {
  const { en, toggle } = useLocale()
  const label = en ? 'Switch to Chinese' : 'Switch to English'
  return (
    <button type="button" className="language-toggle" onClick={toggle} aria-label={label} title={label}>
      {en ? 'ZH' : 'EN'}
    </button>
  )
}
