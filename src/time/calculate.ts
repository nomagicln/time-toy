import { day, elapsed, firstDay, isoWeek, lastDay, monthLength, monthOf, move,
  ordered, pad, period, weekday, workCalendar, yearOf, type Range } from './calendar.ts'
import type { Inputs, Mode } from './model.ts'

type Metric = 'weeks' | 'workdays' | 'rest' | 'total' | 'wholeMonths' | 'fromToday' |
  'weekNumber' | 'skipped' | 'untilStart' | 'ageDays' | 'nextAnniversary' |
  'untilNext' | 'dayIndex' | 'quarter' | 'yearType' | 'monthDays' | 'progress' |
  'remaining' | 'passed' | 'firstLength' | 'secondLength' | 'occurrences'
type Headline = 'distanceResult' | 'calendarResult' | 'target' | 'workingResult' | 'latest' |
  'left' | 'ago' | 'age' | 'weekday' | 'repeatResult' | 'bounds' | 'overlap'
type Value =
  | { kind: 'days' | 'weeks' | 'weekday' | 'date' | 'signed' | 'months', amount: number }
  | { kind: 'duration', amount: ReturnType<typeof elapsed> }
  | { kind: 'period', amount: Range }
  | { kind: 'text', amount: string | number }
  | { kind: 'key', amount: 'leap' | 'common' | 'none' }

export interface Report {
  headline: Headline
  result: Value
  stats: [Metric, Value][]
  start: number
  end: number
  reminder?: number
  ranges: Range[]
  note?: 'reversed' | 'beforeBirth' | 'missing' | 'separate' | 'insideFirst' |
    'insideSecond' | 'partial' | 'today' | 'outside' | 'excludesStart'
  isWork: (date: number) => boolean
}

const days = (amount: number): Value => ({ kind: 'days', amount })
const weeks = (amount: number): Value => ({ kind: 'weeks', amount })
const date = (amount: number): Value => ({ kind: 'date', amount })
const text = (amount: string | number): Value => ({ kind: 'text', amount })
const week = (value: number) => text(`W${pad(isoWeek(value))}`)

export function calculate(mode: Mode, inputs: Inputs, today: number): Report {
  const { start, end, includeStart, includeEnd, direction, quantity, birthday } = inputs
  const { isWork, span, shift } = workCalendar(inputs.holidays, inputs.makeup)
  const year = yearOf(start)
  const month = monthOf(start)
  const offset = direction * quantity
  const report = (from: number, to: number, headline: Headline, result: Value,
    stats: Report['stats'], note?: Report['note'], ranges = [ordered(from, to)]): Report => {
    const reminder = headline === 'latest' ? from - inputs.reminder : undefined
    if (Math.min(from, to, reminder ?? from, ...ranges.map(range => range[0])) < firstDay ||
        Math.max(from, to, ...ranges.map(range => range[1])) > lastDay) {
      return { start, end: start, headline, result: { kind: 'key', amount: 'none' },
        stats: [], ranges: [], note: 'outside', isWork }
    }
    return { start: from, end: to, headline, result, stats, note, ranges, reminder, isWork }
  }

  switch (mode) {
    case 'distance':
    case 'business': {
      if (mode === 'business' && inputs.businessMode === 'shift') {
        const target = shift(start, offset)
        const total = Math.abs(target - start)
        return report(start, target, 'target', date(target), [
          ['total', days(total)], ['workdays', days(quantity)], ['skipped', days(total - quantity)],
        ], 'excludesStart')
      }
      const { total, work, rest, from, to } = span(start, end, includeStart, includeEnd)
      const natural = mode === 'distance'
      return report(start, end, natural ? 'distanceResult' : 'workingResult', days(natural ? total : work), [
        ['weeks', weeks(total)], natural ? ['workdays', days(work)] : ['total', days(total)], ['rest', days(rest)],
      ], end < start ? 'reversed' : undefined, total ? [[from, to]] : [])
    }
    case 'calendar': {
      const amount = elapsed(start, end)
      const total = Math.abs(end - start)
      return report(start, end, 'calendarResult', { kind: 'duration', amount }, [
        ['total', days(total)], ['weeks', weeks(total)], ['wholeMonths', { kind: 'months', amount: amount.years * 12 + amount.months }],
      ], end < start ? 'reversed' : undefined)
    }
    case 'arithmetic': {
      const target = move(start, offset, inputs.unit, inputs.roll)
      return report(start, target, 'target', date(target), [
        ['total', days(Math.abs(target - start))], ['fromToday', { kind: 'signed', amount: target - today }],
        ['weekNumber', week(target)],
      ])
    }
    case 'deadline': {
      const target = inputs.lead === 'workday' ? shift(end, -quantity) : move(end, -quantity, inputs.lead)
      return report(target, end, 'latest', date(target), [
        ['total', days(end - target)], ['untilStart', { kind: 'signed', amount: target - today }],
      ])
    }
    case 'countdown': {
      const total = Math.abs(end - today)
      const { work, rest } = span(today, end)
      return report(today, end, end < today ? 'ago' : 'left', days(total), [
        ['weeks', weeks(total)], ['workdays', days(work)], ['rest', days(rest)],
      ], total === 0 ? 'today' : undefined)
    }
    case 'anniversary': {
      if (birthday > end) return report(birthday, end, 'age', { kind: 'key', amount: 'none' }, [], 'beforeBirth', [])
      const years = yearOf(end) - yearOf(birthday)
      const candidate = move(birthday, years, 'year')
      const next = candidate < end || years === 0 ? move(birthday, years + 1, 'year') : candidate
      const stats: Report['stats'] = [['ageDays', days(end - birthday)]]
      if (next <= lastDay) stats.push(['nextAnniversary', date(next)], ['untilNext', days(next - end)])
      return report(birthday, end, 'age', { kind: 'duration', amount: elapsed(birthday, end) }, stats)
    }
    case 'properties': {
      const index = start - day(year) + 1
      const length = day(year + 1) - day(year)
      return report(day(year), start, 'weekday', { kind: 'weekday', amount: start }, [
        ['dayIndex', text(index)], ['weekNumber', week(start)], ['quarter', text(`Q${Math.ceil(month / 3)}`)],
        ['yearType', { kind: 'key', amount: length === 366 ? 'leap' : 'common' }],
        ['monthDays', days(monthLength(year, month))], ['progress', text(`${Math.round(index * 100 / length)}%`)],
      ])
    }
    case 'repeat': {
      const { recurrence, occurrence, frequency, nth } = inputs
      if (recurrence === 'cycle') {
        const dates = Array.from({ length: occurrence }, (_, index) => start + index * 7 * frequency)
        const target = dates[occurrence - 1]
        return report(start, target, 'repeatResult', date(target), [
          ['occurrences', text(occurrence)], ['total', days(target - start)], ['weekNumber', week(target)],
        ], undefined, dates.map(value => [value, value]))
      }
      const origin = recurrence === 'next' ? start + 1 : day(year, month)
      const target = origin + (inputs.weekday - weekday(origin) + 7) % 7 + (recurrence === 'nth' ? 7 * (nth - 1) : 0)
      if (recurrence === 'nth' && monthOf(target) !== month) {
        return report(start, start, 'repeatResult', { kind: 'key', amount: 'none' }, [], 'missing', [])
      }
      const from = recurrence === 'next' ? start : origin
      return report(from, target, 'repeatResult', date(target), [
        ['total', days(target - from)], ['weekNumber', week(target)],
      ], recurrence === 'next' ? 'excludesStart' : undefined)
    }
    case 'interval': {
      if (inputs.intervalMode === 'bounds') {
        const [from, to] = period(start, inputs.period, inputs.weekStart)
        return report(from, to, 'bounds', { kind: 'period', amount: [from, to] }, [
          ['total', days(to - from + 1)], ['passed', days(start - from + 1)], ['remaining', days(to - start)],
        ])
      }
      const first = ordered(start, end)
      const second = ordered(inputs.otherStart, inputs.otherEnd)
      const from = Math.max(first[0], second[0])
      const to = Math.min(first[1], second[1])
      const overlap = Math.max(0, to - from + 1)
      const note = !overlap ? 'separate' : first[0] <= second[0] && first[1] >= second[1] ? 'insideFirst'
        : second[0] <= first[0] && second[1] >= first[1] ? 'insideSecond' : 'partial'
      return report(overlap ? from : Math.min(...first, ...second), overlap ? to : Math.max(...first, ...second),
        'overlap', days(overlap), [['firstLength', days(first[1] - first[0] + 1)], ['secondLength', days(second[1] - second[0] + 1)]],
        note, [first, second])
    }
  }
}
