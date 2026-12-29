import type { Report } from '../time/calculate.ts'
import type { Ring } from '../time/scale.ts'

export type MarkerName = 'start' | 'end' | 'reminder'

export interface Marker {
  name: MarkerName
  date: number
  year: number
  angle: number
  track: number
  radius: number
  hit: number
  handle: boolean
}

// Keep each date on its true ray. Only the grips move, with a leader back to the track.
export function arrangeMarkers(scales: Ring[], radius: (index: number) => number, report: Report, value: number, pair: boolean) {
  function locate(name: MarkerName, handle: boolean): Marker | undefined {
    const date = report[name]
    if (date === undefined) return
    const index = scales.findIndex(ring => ring.contains(date))
    if (index < 0) return
    const ring = scales[index]
    const track = radius(index)
    return { name, date, year: ring.year, angle: ring.angle(date), track, radius: track, handle,
      hit: handle ? 21 : name === 'reminder' ? 13 : 11 }
  }
  // An interval input can be either boundary, including a reversed second range.
  // On coinciding dates keep only the actual input draggable in single-input tools.
  const interval = report.headline === 'bounds' || report.headline === 'overlap'
  const fromStart = report.headline === 'target' || report.headline === 'repeatResult'
  const editableEnd = !fromStart && report.end === value
  const start = locate('start', pair || ((fromStart || interval) && !editableEnd && report.start === value))
  const end = locate('end', pair || editableEnd)
  const reminder = locate('reminder', false)
  // The chord at the inner edge gives a lower bound even as the grips separate.
  function clearance(a: Marker, b: Marker) {
    const chord = 2 * (Math.min(a.track, b.track) - 22) * Math.sin((a.angle - b.angle) * Math.PI / 360)
    return Math.sqrt(Math.max(0, (a.hit + b.hit + 2) ** 2 - chord ** 2))
  }
  if (start && end) {
    const [outer, inner] = start.track >= end.track ? [start, end] : [end, start]
    const extra = Math.max(0, clearance(outer, inner) - (outer.track - inner.track))
    const outward = Math.min(extra / 2, (reminder ? 186 : 208) - outer.track)
    outer.radius += outward
    inner.radius -= extra - outward
  }
  if (reminder) {
    for (const other of [start, end]) {
      if (other) reminder.radius = Math.max(reminder.radius, other.radius + clearance(reminder, other))
    }
  }
  return [start, end, reminder].filter((marker): marker is Marker => !!marker)
}
