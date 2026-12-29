import { day, monthOf, move, yearOf, type Range } from './calendar.ts'
import type { Report } from './calculate.ts'

export function limits(report: Report) {
  const low = Math.min(report.start, report.end, report.reminder ?? report.start, ...report.ranges.map(range => range[0]))
  const high = Math.max(report.start, report.end, ...report.ranges.map(range => range[1]))
  const first = yearOf(low)
  const last = yearOf(high)
  const wrap = first !== last && high < move(low, 1, 'year')
  return { low, high, first, last, wrap }
}

export function rings(report: Report, focusYear: number) {
  const { low, first, last, wrap } = limits(report)
  const startYear = Math.max(first, Math.min(last - 2, focusYear - 1))
  const count = wrap ? 1 : Math.min(3, last - first + 1)
  return Array.from({ length: count }, (_, index) => {
    const year = startYear + index
    const from = wrap ? low : day(year)
    const until = move(from, 1, 'year')
    const length = until - from
    const january = day(wrap ? last : year)
    const angle = (date: number) => (date - january) / length * 360
    const contains = (date: number) => date >= from && date < until
    const months = Array.from({ length: 12 }, (_, offset) => {
      const month = offset + 1
      return day(wrap && month < monthOf(low) ? last : year, month, 15)
    })
    return { year, from, until, length, angle, contains, months }
  })
}

export type Ring = ReturnType<typeof rings>[number]

export function tapeMonths(report: Report, focusYear: number) {
  const { first, last, low, high } = limits(report)
  const monthCount = (last - first) * 12 + monthOf(high) - monthOf(low) + 1
  const start = monthCount <= 12 && first !== last ? day(first, monthOf(low)) : day(focusYear)
  return Array.from({ length: 12 }, (_, index) => move(start, index, 'month'))
}

export function dayMarks(report: Report) {
  const discrete = report.ranges.length > 2
  const points = discrete ? new Set(report.ranges.map(([start]) => start)) : null
  return (date: number) => {
    if (points) return Number(points.has(date))
    return report.ranges.reduce((total, [start, end]) => total + Number(date >= start && date <= end), 0)
  }
}

export function arcRanges(report: Report): Range[] {
  if (report.ranges.length > 2) return [[report.start, report.end]]
  return report.ranges
}
