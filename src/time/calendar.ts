import { datePartsInZone } from './timezone.ts'

const millisecondsPerDay = 86_400_000

export function day(year: number, month = 1, date = 1) {
  const instant = new Date(0)
  instant.setUTCFullYear(year, month - 1, date)
  return instant.getTime() / millisecondsPerDay
}

export function localDay(instant: Date, timeZone: string) {
  const { year, month, day: date } = datePartsInZone(instant, timeZone)
  return day(year, month, date)
}

export function millisecondsUntilNextDay(instant: Date, timeZone: string) {
  const current = localDay(instant, timeZone)
  let low = instant.getTime() + 1
  let high = low + 30 * 3_600_000
  if (localDay(new Date(high), timeZone) === current) return high - instant.getTime()
  while (low < high) {
    const middle = Math.floor((low + high) / 2)
    if (localDay(new Date(middle), timeZone) > current) high = middle
    else low = middle + 1
  }
  return low - instant.getTime()
}

export const firstDay = day(1)
export const lastDay = day(10000) - 1
export const asDate = (value: number) => new Date(value * millisecondsPerDay)
export const yearOf = (value: number) => asDate(value).getUTCFullYear()
export const monthOf = (value: number) => asDate(value).getUTCMonth() + 1
export const weekday = (value: number) => ((value + 4) % 7 + 7) % 7
export const monthLength = (year: number, month: number) => day(year, month + 1) - day(year, month)
export const pad = (value: number) => String(value).padStart(2, '0')
export const iso = (value: number) => asDate(value).toISOString().slice(0, 10)
export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
export const ordered = (start: number, end: number): Range => start <= end ? [start, end] : [end, start]
export type Range = [number, number]
export type Unit = 'day' | 'week' | 'month' | 'quarter' | 'year'

export function parseDate(text: string) {
  const match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(text.trim())
  if (!match) return null
  const [, year, month, date] = match.map(Number)
  if (!year || month < 1 || month > 12 || date < 1 || date > monthLength(year, month)) return null
  return day(year, month, date)
}

export function move(value: number, count: number, unit: Unit, roll = false) {
  if (unit === 'day') return value + count
  if (unit === 'week') return value + count * 7
  const year = yearOf(value)
  const month = monthOf(value) + count * { month: 1, quarter: 3, year: 12 }[unit]
  const date = asDate(value).getUTCDate()
  return day(year, month, roll ? date : Math.min(date, monthLength(year, month)))
}

export function elapsed(start: number, end: number) {
  const [from, to] = ordered(start, end)
  let months = (yearOf(to) - yearOf(from)) * 12 + monthOf(to) - monthOf(from)
  if (move(from, months, 'month') > to) months--
  return { years: Math.floor(months / 12), months: months % 12, days: to - move(from, months, 'month') }
}

export function isoWeek(value: number) {
  const thursday = value + 3 - ((weekday(value) + 6) % 7)
  return Math.floor((thursday - day(yearOf(thursday))) / 7) + 1
}

export function period(value: number, unit: Exclude<Unit, 'day'>, weekStart: number): Range {
  if (unit === 'week') {
    const start = value - (weekday(value) - weekStart + 7) % 7
    return [start, start + 6]
  }
  const size = { month: 1, quarter: 3, year: 12 }[unit]
  const month = monthOf(value) - (monthOf(value) - 1) % size
  return [day(yearOf(value), month), day(yearOf(value), month + size) - 1]
}

const businessDay = (value: number) => weekday(value) % 6 !== 0

export function workCalendar(holidays: number[], makeup: number[]) {
  const exceptions = new Map<number, boolean>()
  for (const value of holidays) exceptions.set(value, false)
  for (const value of makeup) exceptions.set(value, true)
  const isWork = (value: number) => exceptions.get(value) ?? businessDay(value)

  function shift(origin: number, count: number) {
    let value = origin
    let remaining = Math.abs(count)
    while (remaining) {
      value += Math.sign(count)
      if (isWork(value)) remaining--
    }
    return value
  }

  function span(start: number, end: number, includeStart = false, includeEnd = true) {
    const [low, high] = ordered(start, end)
    const forward = start <= end
    const from = low + Number(!(forward ? includeStart : includeEnd))
    const to = high - Number(!(forward ? includeEnd : includeStart))
    const total = Math.max(0, to - from + 1)
    let work = Math.floor(total / 7) * 5
    for (let offset = 0; offset < total % 7; offset++) work += Number(businessDay(from + offset))
    for (const [date, override] of exceptions) {
      if (from <= date && date <= to) work += Number(override) - Number(businessDay(date))
    }
    return { total, work, rest: total - work, from, to }
  }
  return { isWork, shift, span }
}
