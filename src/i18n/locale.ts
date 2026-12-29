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
  const dayNumber = new Intl.DateTimeFormat(language, { timeZone: 'UTC', day: 'numeric' })
  function periodParts(range: Extract<Report['result'], { kind: 'period' }>['amount']) {
    return range.map(value => ({
      text: shortDate(value),
      quantity: dayNumber.formatToParts(asDate(value)).find(part => part.type === 'day')!.value,
      unit: monthName(value),
    }))
  }
  const months = Array.from({ length: 12 }, (_, offset) => monthName(day(2000, offset + 1)).replace(/\.$/, ''))
  const weekdays = Array.from({ length: 7 }, (_, offset) => weekdayLabel(day(2023, 1, offset + 1)).replace(/\.$/, ''))
  const weekdaysNarrow = Array.from({ length: 7 }, (_, offset) => shortWeekDay(day(2023, 1, offset + 1)).replace(/\.$/, ''))
  const number = new Intl.NumberFormat(language)
  const percent = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 1 })
  function shares(ratio: number) {
    const work = Math.round(ratio * 1000)
    return { workdays: percent.format(work / 1000), rest: percent.format((1000 - work) / 1000) }
  }
  const unitFormat = (unit: string, unitDisplay: 'short' | 'long' = 'short') =>
    new Intl.NumberFormat(language, { style: 'unit', unit, unitDisplay })
  const fullDays = unitFormat('day', 'long')
  const days = unitFormat('day')
  const weeks = unitFormat('week')
  const years = unitFormat('year')
  const monthCount = unitFormat('month')

  // Keep the quantities separate from their localized units in the dial.
  function durationParts(amount: Extract<Report['result'], { kind: 'duration' }>['amount']) {
    const parts = [
      { count: amount.years, formatter: years, unit: 'year' },
      { count: amount.months, formatter: monthCount, unit: 'month' },
      { count: amount.days, formatter: days, unit: 'day' },
    ] as const
    return parts.filter(({ count, formatter }) =>
      count !== 0 || (formatter === days && !amount.years && !amount.months)
    ).map(({ count, formatter, unit }) => {
      const tokens = formatter.formatToParts(count)
      // Some singular and dual forms already include the count in the unit.
      const label = tokens.some(part => part.type === 'integer') && tokens.find(part => part.type === 'unit')?.value
      return { text: formatter.format(count), quantity: number.format(count), unit: label || translate(unit) }
    })
  }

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
      case 'duration': return durationParts(amount).map(part => part.text).join(' ')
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
  return {
    language, direction, translate, fullDate, weekDay, months, weekdays, weekdaysNarrow,
    format, display, durationParts, periodParts, shares, number: number.format,
  }
}

export type Locale = ReturnType<typeof makeLocale>
