import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { day, firstDay, yearOf } from '../src/time/calendar.ts'
import { initialInputs } from '../src/time/model.ts'
import { calculate } from '../src/time/calculate.ts'
import { dayMarks, limits, rings, tapeMonths } from '../src/time/scale.ts'
import { arrangeMarkers } from '../src/visuals/markers.ts'
import { makeLocale } from '../src/i18n/locale.ts'
import { languages } from '../src/i18n/messages.ts'
import { haptic } from '../src/ui/haptics.ts'

const today = day(2026, 12, 29)
const compute = (mode, patch = {}) => calculate(mode, { ...initialInputs(today), ...patch }, today)

test('mobile haptics respect touch activation, timing, input source and device settings', t => {
  const pulses = []
  const activation = { hasBeenActive: false }
  let coarse = true, reduce = false, now = 0
  const device = {
    userActivation: activation,
    vibrate(pattern) { pulses.push(pattern); return true },
  }
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: device })
  globalThis.window = {
    matchMedia: query => ({ matches: query === '(pointer: coarse)' ? coarse : reduce }),
  }
  t.after(() => {
    delete globalThis.window
    if (nav) Object.defineProperty(globalThis, 'navigator', nav)
    else delete globalThis.navigator
  })
  t.mock.method(performance, 'now', () => now)
  const down = { type: 'pointerdown', pointerType: 'touch', isTrusted: true, isPrimary: true }
  const move = { ...down, type: 'pointermove' }
  const up = { ...down, type: 'pointerup' }
  const click = { ...down, type: 'click', isPrimary: false }
  assert.equal(haptic('tap', down), 'deferred')
  assert.equal(haptic('tick', move), 'deferred')
  assert.deepEqual(pulses, [])
  activation.hasBeenActive = true
  assert.equal(haptic('tap', up), 'sent')
  assert.equal(haptic('select', down), 'sent')
  assert.equal(haptic('tick', move), 'sent')
  now = 69
  assert.equal(haptic('tick', move), 'skipped')
  now = 70
  assert.equal(haptic('tick', move), 'sent')
  assert.equal(haptic('success', click), 'sent')
  assert.deepEqual(pulses, [8, 14, 4, 4, [12, 26, 16]])
  pulses.length = 0
  for (const pointerType of ['mouse', 'pen', '']) haptic('success', { ...click, pointerType })
  haptic('success', { ...click, isTrusted: false })
  haptic('tap', { ...down, isPrimary: false })
  coarse = false
  haptic('tap', down)
  coarse = true
  reduce = true
  haptic('tap', down)
  assert.deepEqual(pulses, [])
  reduce = false
  for (const vibrate of [undefined, () => false, () => { throw new Error('unavailable') }]) {
    device.vibrate = vibrate
    assert.equal(haptic('tap', down), 'skipped')
  }
})

function markersFor(report, value, pair = false) {
  const scales = rings(report, yearOf(value))
  const width = scales.length === 2 ? 13 : 10
  const markers = arrangeMarkers(scales, i => 186 - i * (width + 11), report, value, pair)
  for (const [i, a] of markers.entries()) {
    const scale = scales.find(ring => ring.contains(a.date))
    assert.equal(a.angle, scale.angle(a.date))
    for (const b of markers.slice(i + 1)) {
      const angle = (a.angle - b.angle) * Math.PI / 180
      const distance = Math.hypot(a.radius - b.radius * Math.cos(angle), b.radius * Math.sin(angle))
      assert.ok(distance > a.hit + b.hit, `Overlapping markers on ${a.date}, ${b.date}`)
    }
  }
  return markers
}

test('Motion renders all three markers rotating about the SVG origin', async t => {
  // Load the real TSX without listening on a port or attaching a file watcher.
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => vite.close())
  const { Wheel } = await vite.ssrLoadModule('/src/visuals/Wheel.tsx')
  const report = compute('deadline')
  const html = renderToStaticMarkup(createElement(Wheel, {
    report, year: yearOf(report.end), value: report.end, label: 'Deadline',
    hint: 'Adjust deadline', change: () => {}, resetCount: 0,
  }))
  const markers = html.match(/<g [^>]*data-marker=[^>]*>/g) ?? []
  assert.equal(markers.length, 3)
  for (const marker of markers) {
    assert.match(marker, /transform-box:view-box/)
    assert.match(marker, /transform-origin:0px 0px(?: |;|")/)
  }
})

test('same-day, adjacent, reversed, leap-day and cross-year inputs keep two distinct controls', () => {
  for (const start of [today, day(2024, 2, 29), day(2027, 1, 1)]) {
    for (const delta of [-366, -365, -3, -1, 0, 1, 3, 90, 365, 366]) {
      const report = compute('distance', { start, end: start + delta })
      const markers = markersFor(report, report.end, true)
      assert.deepEqual(markers.filter(m => m.handle).map(m => m.name), ['start', 'end'])
      if (delta === 90) assert.ok(markers.every(m => m.track === m.radius))
    }
  }
})

test('a calculated date stays fixed, even for zero offsets', () => {
  for (const quantity of [0, 1, 90]) {
    const report = compute('arithmetic', { quantity })
    assert.deepEqual(markersFor(report, report.start).map(m => m.handle), [true, false])
  }
})

test('the editable date stays draggable at either end of an interval', () => {
  for (const [patch, expected] of [
    [{ intervalMode: 'compare' }, 'end'],
    [{ intervalMode: 'compare', otherEnd: today + 3 }, 'start'],
    [{ intervalMode: 'compare', otherEnd: today + 14 }, 'end'],
    [{ start: day(2026, 12, 1) }, 'start'],
    [{ start: day(2026, 12, 31) }, 'end'],
  ]) {
    const inputs = { ...initialInputs(today), ...patch }
    const result = compute('interval', patch)
    const value = inputs.intervalMode === 'compare' ? inputs.otherEnd : inputs.start
    const handles = markersFor(result, value).filter(m => m.handle)
    assert.deepEqual(handles.map(m => [m.name, m.date]), [[expected, value]])
  }
})

test('only the deadline is draggable, and a reminder does not lengthen the highlighted period', () => {
  const result = compute('deadline')
  assert.equal(result.reminder, day(2027, 6, 30))
  assert.equal(result.start, day(2027, 7, 3))
  assert.equal(result.start, result.result.amount)
  assert.equal(result.end, day(2027, 10, 1))
  assert.equal(dayMarks(result)(result.reminder), 0)
  assert.equal(dayMarks(result)(result.start), 1)
  assert.equal(result.stats.find(([key]) => key === 'total')[1].amount, 90)
  for (const lead of ['day', 'workday', 'week']) {
    for (const quantity of [0, 1, 7, 90]) {
      for (const reminder of [0, 1, 3, 14]) {
        const report = compute('deadline', { lead, quantity, reminder })
        const markers = markersFor(report, report.end)
        assert.deepEqual(markers.map(m => m.name), ['start', 'end', 'reminder'])
        assert.deepEqual(markers.filter(m => m.handle).map(m => m.name), ['end'])
      }
    }
  }
})

test('an earlier reminder stays visible across New Year, with no date below year 1', () => {
  const result = compute('deadline', { end: day(2027, 1, 3), quantity: 1 })
  assert.equal(limits(result).low, day(2026, 12, 30))
  assert.equal(tapeMonths(result, 2027)[0], day(2026, 12, 1))
  assert.equal(markersFor(result, result.end).length, 3)
  const outside = compute('deadline', { end: firstDay, quantity: 0, reminder: 1 })
  assert.equal(outside.note, 'outside')
  assert.equal(outside.reminder, undefined)
})

test('calendar spans omit zero components but always display a same-day result', () => {
  for (const [lang] of languages) {
    const locale = makeLocale(lang)
    for (const [end, count] of [[today, 1], [day(2027, 10, 1), 2], [day(2028, 10, 1), 3]]) {
      const { result } = compute('calendar', { end })
      const parts = locale.durationParts(result.amount)
      assert.equal(parts.length, count)
      assert.ok(parts.every(part => part.quantity && part.unit))
      assert.equal(parts.map(part => part.text).join(' '), locale.format(result))
    }
  }
})

test('a week spanning New Year keeps both localized days and months in the dial', () => {
  const { result } = compute('interval', { period: 'week', weekStart: 1 })
  assert.deepEqual(result.amount, [day(2026, 12, 28), day(2027, 1, 3)])
  for (const [lang] of languages) {
    const locale = makeLocale(lang)
    const parts = locale.periodParts(result.amount)
    assert.deepEqual(parts.map(part => part.quantity), [locale.number(28), locale.number(3)])
    assert.deepEqual(parts.map(part => part.unit.replace(/\.$/, '')), [locale.months[11], locale.months[0]])
    assert.equal(parts.map(part => part.text).join(' – '), locale.format(result))
  }
})

test('calendar exceptions change workday counts without changing the total', () => {
  const holiday = day(2027, 1, 1)
  for (const mode of ['distance', 'countdown']) {
    for (const [holidays, makeup, work] of [[[], [], 198], [[holiday], [], 197], [[holiday], [holiday], 198]]) {
      const report = compute(mode, { holidays, makeup })
      assert.equal(report.result.amount, 276)
      assert.equal(report.stats.find(([key]) => key === 'workdays')[1].amount, work)
    }
  }
})

test('rounded work and rest shares add up to 100% on a rounding boundary', () => {
  const { shares } = makeLocale('zh-CN')
  assert.deepEqual(shares(114 / 160), { workdays: '71.3%', rest: '28.7%' })
  assert.deepEqual(shares(0), { workdays: '0%', rest: '100%' })
  assert.deepEqual(shares(1), { workdays: '100%', rest: '0%' })
})

test('Arabic dial labels leave the number to the separate quantity', () => {
  const locale = makeLocale('ar')
  const parts = locale.durationParts({ years: 1, months: 2, days: 1 })
  assert.deepEqual(parts.map(part => part.unit), ['year', 'month', 'day'].map(locale.translate))
  assert.deepEqual(parts.map(part => part.quantity), [1, 2, 1].map(locale.number))
})
