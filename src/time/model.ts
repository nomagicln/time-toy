import { day, monthOf, move, yearOf, type Unit } from './calendar.ts'

export const groups = {
  explore: ['properties', 'interval'],
  shift: ['arithmetic', 'business', 'deadline', 'repeat'],
  difference: ['distance', 'calendar', 'countdown', 'anniversary'],
} as const

export type Mode = (typeof groups)[keyof typeof groups][number]
export const modes = Object.values(groups).flat()
export type DateKey = 'start' | 'end' | 'otherStart' | 'otherEnd' | 'birthday'

export interface Inputs extends Record<DateKey, number> {
  includeStart: boolean
  includeEnd: boolean
  direction: 1 | -1
  quantity: number
  unit: Unit
  roll: boolean
  businessMode: 'shift' | 'count'
  holidays: number[]
  makeup: number[]
  lead: 'day' | 'workday' | 'week'
  reminder: number
  recurrence: 'next' | 'nth' | 'cycle'
  weekday: number
  nth: number
  frequency: number
  occurrence: number
  intervalMode: 'bounds' | 'compare'
  period: Exclude<Unit, 'day'>
  weekStart: 0 | 1
}

export function initialInputs(today: number): Inputs {
  const year = yearOf(today) + Number(monthOf(today) >= 10)
  return {
    start: today, end: day(year, 10), otherStart: today + 14, otherEnd: today + 60,
    birthday: move(today, -6, 'year'), includeStart: false, includeEnd: true,
    direction: 1, quantity: 90, unit: 'day', roll: false, businessMode: 'shift',
    holidays: [], makeup: [], lead: 'day', reminder: 3, recurrence: 'next',
    weekday: 5, nth: 2, frequency: 2, occurrence: 3, intervalMode: 'bounds',
    period: 'month', weekStart: 1,
  }
}

export function editableDate(mode: Mode, inputs: Inputs): DateKey {
  if (mode === 'interval' && inputs.intervalMode === 'compare') return 'otherEnd'
  if (mode === 'business' && inputs.businessMode === 'count') return 'end'
  if (mode === 'properties' || mode === 'interval' || mode === 'repeat' ||
      mode === 'arithmetic' || mode === 'business') return 'start'
  return 'end'
}
