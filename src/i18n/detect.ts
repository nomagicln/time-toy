import { languages, type Language } from './messages'

const languagePreferenceKey = 'time-toy.language'

function browserLanguages(): readonly string[] {
  try {
    if (navigator.languages?.some(tag => tag?.trim())) return navigator.languages
    if (navigator.language?.trim()) return [navigator.language]
    return [Intl.DateTimeFormat().resolvedOptions().locale]
  } catch {
    return []
  }
}

export function detectLanguage(candidates: readonly string[] = browserLanguages()): Language {
  for (const tag of candidates) {
    if (typeof tag !== 'string') continue
    const primary = tag.trim().toLowerCase().split(/[-_]/, 1)[0]
    const matched = languages.find(([code]) => code.split('-')[0] === primary)
    if (matched) return matched[0]
  }
  return 'en'
}

function readStoredLanguage(): Language | null {
  try {
    const stored = localStorage.getItem(languagePreferenceKey)
    return languages.find(([code]) => code === stored)?.[0] ?? null
  } catch {
    return null
  }
}

export function resolveLanguage(): Language {
  return readStoredLanguage() ?? detectLanguage()
}

export function saveLanguage(language: Language) {
  try {
    localStorage.setItem(languagePreferenceKey, language)
  } catch {}
}
