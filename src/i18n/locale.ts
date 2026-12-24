import { asDate, day, iso, pad, yearOf } from '../time/calendar.ts'
import type { Report } from '../time/calculate.ts'
import { languages, messages, type Language, type Message } from './messages.ts'

export const languageDirection = (language: Language) => language === 'ar' ? 'rtl' : 'ltr'

export function makeLocale(language: Language) {
  const direction = languageDirection(language)
  const index = languages.findIndex(([code]) => code === language)
  const translate = (key: Message) => messages[key][index]
  const dateFormat = (options: Intl.DateTimeFormatOptions) => {
    const formatter = new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' })
    return (value: number) => formatter.format(asDate(value))
  }
  const fullDate = dateFormat({ year: 'numeric', month: 'long', day: 'numeric' })
  const shortDate = dateFormat({ month: 'short', day: 'numeric' })
  const weekDay = dateFormat({ weekday: 'long' })
  const shortWeekDay = dateFormat({ weekday: language === 'zh-CN' || language === 'ar' ? 'narrow' : 'short' })
  const weekdayLabel = language === 'ar' ? weekDay : shortWeekDay
  const monthName = dateFormat({ month: 'short' })
  const months = Array.from({ length: 12 }, (_, offset) => monthName(day(2000, offset + 1)).replace(/\.$/, ''))
  const weekdays = Array.from({ length: 7 }, (_, offset) => weekdayLabel(day(2023, 1, offset + 1)).replace(/\.$/, ''))
  const weekdaysNarrow = Array.from({ length: 7 }, (_, offset) => shortWeekDay(day(2023, 1, offset + 1)).replace(/\.$/, ''))
  const number = new Intl.NumberFormat(language)
  const unitFormat = (unit: string, unitDisplay: 'short' | 'long' = 'short') =>
    new Intl.NumberFormat(language, { style: 'unit', unit, unitDisplay })
  const fullDays = unitFormat('day', 'long')
  const days = unitFormat('day')
  const weeks = unitFormat('week')
  const years = unitFormat('year')
  const monthCount = unitFormat('month')

  function format(value: Report['result']): string {
    const { kind, amount } = value
    switch (kind) {
      case 'days': return fullDays.format(amount)
      case 'weeks': return `${weeks.format(Math.floor(amount / 7))} ${days.format(amount % 7)}`
      case 'signed': return (amount > 0 ? '+' : '') + fullDays.format(amount)
      case 'months': return monthCount.format(amount)
      case 'weekday': return weekDay(amount)
      case 'date': return iso(amount)
      case 'text': return typeof amount === 'number' ? number.format(amount) : amount
      case 'key': return translate(amount)
      case 'period': return `${shortDate(amount[0])} – ${shortDate(amount[1])}`
      case 'duration': return `${years.format(amount.years)} ${monthCount.format(amount.months)} ${days.format(amount.days)}`
    }
  }

  function display(value: Report['result']) {
    const { amount, kind } = value
    if (kind === 'days') {
      const unit = fullDays.formatToParts(amount).find(part => part.type === 'unit')?.value
      return { main: number.format(amount), sub: unit }
    }
    if (kind === 'date') {
      const instant = asDate(amount)
      return { main: `${pad(instant.getUTCMonth() + 1)}.${pad(instant.getUTCDate())}`, sub: `${yearOf(amount)} · ${weekDay(amount)}` }
    }
    if (kind === 'weekday') return { main: format(value), sub: fullDate(amount) }
    return { main: format(value), sub: undefined }
  }
  return { language, direction, translate, fullDate, weekDay, months, weekdays, weekdaysNarrow, format, display, number: (value: number) => number.format(value) }
}

export type Locale = ReturnType<typeof makeLocale>
