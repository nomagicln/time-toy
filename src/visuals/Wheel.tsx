import { memo, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { motion } from 'motion/react'
import { useLocale } from '../i18n/context'
import type { Report } from '../time/calculate'
import { asDate, clamp, firstDay, iso, lastDay, monthOf, move, yearOf } from '../time/calendar'
import { arcRanges, dayMarks, rings, type Ring } from '../time/scale'
import { Icon } from '../ui/controls'
import { haptic } from '../ui/haptics'
import { springs } from '../ui/motion'
import { arrangeMarkers, type Marker, type MarkerName } from './markers'
import { ReadoutValue } from './ReadoutValue'

interface Props {
  report: Report
  year: number
  value: number
  hint: string
  label: string
  boundary?: string
  change: (date: number) => void
  changeStart?: (date: number) => void
  resetCount: number
}

function point(angle: number, radius: number) {
  const radians = (angle - 90) * Math.PI / 180
  return `${(radius * Math.cos(radians)).toFixed(2)} ${(radius * Math.sin(radians)).toFixed(2)}`
}

function arc(angle: number, sweep: number, radius: number) {
  const middle = point(angle + sweep / 2, radius)
  const end = point(angle + sweep, radius)
  return `M${point(angle, radius)} A${radius} ${radius} 0 0 1 ${middle} A${radius} ${radius} 0 0 1 ${end}`
}

const Scale = memo(function Scale({ ring, report }: { ring: Ring, report: Report }) {
  const marks = dayMarks(report)
  const ticks = { rest: '', work: '', month: '', range: '' }
  for (let value = ring.from; value < ring.until; value++) {
    const work = report.isWork(value)
    const angle = ring.angle(value)
    const marked = marks(value) > 0
    const monthEdge = asDate(value).getUTCDate() === 1
    if (marked) ticks.range += `M${point(angle, 204)}L${point(angle, 230)}`
    else if (monthEdge) ticks.month += `M${point(angle, 211)}L${point(angle, 229)}`
    else if (work) ticks.work += `M${point(angle, 208)}L${point(angle, 226)}`
    else ticks.rest += `M${point(angle, 214)}L${point(angle, 226)}`
  }
  return <g className="ticks" fill="none" strokeLinecap="round">
    <path className="ticks-rest" d={ticks.rest} stroke="var(--tick-off)" strokeWidth="1.35" />
    <path className="ticks-work" d={ticks.work} stroke="var(--tick)" strokeWidth="1.6" />
    <path className="ticks-month" d={ticks.month} stroke="var(--tick-month)" strokeWidth="1.9" />
    <path className="ticks-range" d={ticks.range} stroke="var(--tick-lit)" strokeWidth="2" />
  </g>
})

function Orbit({ ring, report, radius, width, active }: {
  ring: Ring, report: Report, radius: number, width: number, active: boolean
}) {
  const ranges = arcRanges(report)
  const compare = report.headline === 'overlap'
  const discrete = report.headline === 'repeatResult' && report.ranges.every(([start, end]) => start === end)
  return <g data-year={ring.year}>
    <circle r={radius} stroke="var(--track)" strokeWidth={width + 3} />
    {ranges.map(([start, end], index) => {
      const from = Math.max(start, ring.from)
      const to = Math.min(end, ring.until - 1)
      if (from > to) return null
      const path = arc(ring.angle(from), 360 * (to - from + 1) / ring.length,
        radius + (compare ? (index ? -1 : 1) * width * .31 : 0))
      return <path key={index} d={path} className={active ? 'lit-arc' : undefined}
        stroke={index ? 'var(--blue)' : 'url(#sunlight)'} strokeWidth={compare ? width * .45 : width}
        strokeLinecap="round" opacity={active ? 1 : .62} />
    })}
    {discrete && report.ranges.filter(([value]) => ring.contains(value)).map(([value]) =>
      <circle key={value} transform={`rotate(${ring.angle(value)})`} cy={-radius} r={4} fill="var(--ink)" />)}
  </g>
}

function Knob({ marker, rotation, snap, active, onHover }: {
  marker: Marker, rotation: number, snap: boolean, active: boolean,
  onHover: (inside: boolean, name: MarkerName) => void
}) {
  const { name, angle, radius, track, hit, handle } = marker
  const color = name === 'reminder' ? 'var(--purple)' : name === 'end' ? 'var(--gold)' : 'var(--blue)'
  // The dial is centered on SVG (0, 0). Motion derives transformOrigin from these axes.
  return <motion.g className={`knob ${active ? 'is-active' : ''}`} data-marker={name} data-handle={handle ? name : undefined}
    onPointerEnter={event => { if (event.pointerType === 'mouse') onHover(true, name) }}
    onPointerLeave={event => { if (event.pointerType === 'mouse') onHover(false, name) }}
    initial={false} animate={{ rotate: angle }} transition={snap || name === 'reminder' ? { duration: 0 } : springs.rotary}
    style={{ transformBox: 'view-box', originX: '0px', originY: '0px' }}>
    {radius !== track && <g pointerEvents="none">
      <line y1={-track} y2={-radius} stroke={color} strokeWidth="2" />
      <circle cy={-track} r="3" fill={color} />
    </g>}
    <g transform={`translate(0 ${-radius})`}>
      <circle r={hit} fill="transparent" />
      {handle ? <>
        <circle className="knob-halo" r="17" fill={color} opacity=".15" />
        <g className="knob-core">
          <circle r="11.5" stroke="var(--knob-edge)" strokeWidth="3.5" fill={color} />
          <circle r="3.8" fill="var(--knob-edge)" />
        </g>
      </> : name === 'reminder' ? <g transform={`rotate(${-angle - rotation})`}>
        <circle r="12" stroke={color} strokeWidth="2" fill="var(--popup)" />
        <Icon name="bell" x={-8} y={-8} size={16} color={color} />
      </g> : <rect x="-7" y="-7" width="14" height="14" rx="3" transform="rotate(45)"
        fill={color} stroke="var(--canvas)" strokeWidth="2.5" />}
    </g>
  </motion.g>
}

interface Spin {
  previous: number
  rotation: number
  sum: number
  initial: number
  handle: boolean
  start: boolean
  pointer: number
  pendingTick?: boolean
}

function pointerAngle(event: PointerEvent<SVGSVGElement>) {
  const box = event.currentTarget.getBoundingClientRect()
  return Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2) * 180 / Math.PI
}

export const Wheel = memo(function Wheel({ report, year, value, hint, label, boundary, change, changeStart, resetCount }: Props) {
  const { translate, months, fullDate, language } = useLocale()
  const [rotation, setRotation] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [hover, setHover] = useState<MarkerName | null>(null)
  const spin = useRef<Spin | null>(null)
  useLayoutEffect(() => {
    spin.current = null
    setDragging(false)
    setHover(null)
    setRotation(0)
  }, [resetCount])
  const editingStart = hover === 'start' && !!changeStart
  const draggedDate = dragging ? (editingStart ? report.start : value) : undefined
  const scales = useMemo(() => {
    const visible = rings(report, year)
    if (draggedDate !== undefined && !visible.some(ring => ring.contains(draggedDate))) {
      return rings(report, yearOf(draggedDate))
    }
    return visible
  }, [report, year, draggedDate])
  const selected = scales.find(ring => ring.year === year) ?? scales[0]
  const count = scales.length
  const width = count === 1 ? 17 : count === 2 ? 13 : 10
  const radius = (index: number) => 186 - index * (width + 11)
  const markers = arrangeMarkers(scales, radius, report, value, !!changeStart)
  const labelAngle = [180, 0, 90, 270].find(angle =>
    markers.every(marker => Math.cos((angle - rotation - marker.angle) * Math.PI / 180) < .95)) ?? 180
  const marker = hover ? markers.find(item => item.name === hover)
    : dragging ? markers.find(item => item.handle && (!changeStart || item.name === 'end')) : undefined
  const tipDate = draggedDate ?? marker?.date ?? value
  const activeMonth = monthOf(tipDate)
  const tipRing = scales.findIndex(ring => ring.contains(tipDate))
  const tipAngle = marker?.angle ?? scales[tipRing]?.angle(tipDate) ?? 0
  const tipRadians = (tipAngle + rotation - 90) * Math.PI / 180
  const tipRadius = marker?.radius ?? (tipRing < 0 ? 186 : radius(tipRing))
  const tipX = 50 + tipRadius * Math.cos(tipRadians) / 560 * 100
  const tipY = 50 + tipRadius * Math.sin(tipRadians) / 560 * 100
  function tipLabel() {
    if (editingStart) return translate(report.headline === 'age' ? 'birthday' : 'dateA')
    if (!marker || marker.handle) return label
    if (marker.name === 'reminder') return translate('remindOn')
    if (report.headline === 'latest' || report.headline === 'target') return translate(report.headline)
    if (report.headline === 'left' || report.headline === 'ago') return translate('today')
    return translate(marker.name)
  }
  const set = (date: number) => change(clamp(date, firstDay, lastDay))
  function begin(event: PointerEvent<SVGSVGElement>) {
    if (!event.isPrimary || event.button !== 0) return
    const name = (event.target as Element).closest('[data-marker]')?.getAttribute('data-marker')
    const knob = markers.find(item => item.name === name)
    const box = event.currentTarget.getBoundingClientRect()
    if (!knob && Math.hypot(event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2) < box.width * .22) return
    event.stopPropagation()
    if (knob && !knob.handle) {
      setHover(knob.name)
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    const start = !!changeStart && knob?.name === 'start'
    spin.current = {
      previous: pointerAngle(event), rotation, sum: 0, initial: start ? report.start : value,
      handle: !!knob, start, pointer: event.pointerId,
    }
    setHover(knob?.name ?? null)
    setDragging(true)
  }
  function drag(event: PointerEvent<SVGSVGElement>) {
    const state = spin.current
    if (!state || event.pointerId !== state.pointer) return
    const angle = pointerAngle(event)
    state.sum += (angle - state.previous + 540) % 360 - 180
    state.previous = angle
    const turns = state.sum / 360 * (state.handle ? 1 : -1)
    const base = move(state.initial, Math.trunc(turns), 'year')
    const adjacent = move(base, Math.sign(turns), 'year')
    if (!state.handle) setRotation((state.rotation + state.sum) % 360)
    const next = clamp(base + Math.round((turns % 1) * Math.abs(adjacent - base)), firstDay, lastDay)
    if (next === (state.start ? report.start : value)) return
    if (event.pointerType === 'touch') state.pendingTick = haptic('tick', event.nativeEvent) === 'deferred'
    if (state.start && changeStart) changeStart(next)
    else change(next)
  }
  function endDrag(event: PointerEvent<SVGSVGElement>) {
    if (spin.current && spin.current.pointer !== event.pointerId) return
    if (spin.current?.pendingTick && event.type === 'pointerup') haptic('tick', event.nativeEvent)
    spin.current = null
    setDragging(false)
    setHover(null)
  }
  const knobHover = (inside: boolean, name: MarkerName) => {
    if (spin.current) return
    if (inside) setHover(name)
    else setHover(previous => previous === name ? null : previous)
  }
  return <div className={`wheel rings-${count}`}>
    <svg viewBox="-280 -280 560 560" className="dial" role="slider" tabIndex={0}
      aria-label={hint} aria-valuetext={iso(value)} aria-valuemin={firstDay} aria-valuemax={lastDay} aria-valuenow={value}
      onPointerDown={event => { event.currentTarget.dataset.pointerFocus = 'true'; begin(event) }} onPointerMove={drag} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={endDrag}
      onPointerLeave={() => { if (!spin.current) setHover(null) }} data-dragging={dragging || undefined}
      onDoubleClick={() => setRotation(0)}
      onKeyDown={event => {
        delete event.currentTarget.dataset.pointerFocus
        const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 1, ArrowDown: -1 }
        if (event.key in steps) set(value + steps[event.key] * (event.shiftKey ? 7 : 1))
        else if (event.key === 'PageUp' || event.key === 'PageDown') set(move(value, event.key === 'PageUp' ? 1 : -1, 'month'))
        else if (event.key === 'Home') setRotation(0)
        else return
        event.preventDefault()
        event.stopPropagation()
      }}>
      <defs>
        <linearGradient id="sunlight" x1="0" x2="1" y1="0" y2="1">
          <stop stopColor="var(--arc-start)" /><stop offset=".52" stopColor="var(--arc-mid)" /><stop offset="1" stopColor="var(--arc-end)" />
        </linearGradient>
      </defs>
      <g fill="none" transform={`rotate(${rotation})`}>
        <circle className="dial-touch-area" r="280" fill="transparent" />
        <circle className="dial-orbit" r="270" stroke="var(--orbit-soft)" strokeWidth="2.2" strokeDasharray=".5 10" strokeLinecap="round" />
        <circle className="dial-inner" r="164" stroke="var(--line-soft)" strokeWidth="1.2" />
        {selected.months.map((date, index) => {
          const angle = selected.angle(date)
          return <g key={index} transform={`rotate(${angle}) translate(0 -247) rotate(${-angle - rotation})`}>
            <text textAnchor="middle" dy=".35em" className={`month-name ${activeMonth === index + 1 ? 'is-active' : ''}`}>{months[index]}</text>
          </g>
        })}
        <Scale report={report} ring={selected} />
        {scales.map((ring, index) => <Orbit key={ring.year} ring={ring} report={report} radius={radius(index)}
          width={width} active={selected === ring} />)}
        {count > 1 && scales.map((ring, index) =>
          <g key={ring.year} transform={`rotate(${labelAngle - rotation}) translate(0 ${-radius(index)}) rotate(${-labelAngle})`}>
            <rect x="-21" y="-9" width="42" height="18" rx="8" fill="var(--canvas)" />
            <text textAnchor="middle" dy=".35em" fontWeight="800" fontSize="13"
              fill={ring === selected ? 'var(--amber)' : 'var(--sub)'}>{ring.year}</text>
          </g>)}
        {scales.map(ring => <g key={ring.year} data-ring={ring.year}>
          {markers.filter(item => item.year === ring.year).map(item =>
            <Knob key={item.name} marker={item} rotation={rotation} snap={dragging}
              active={dragging && hover === item.name} onHover={knobHover} />)}
        </g>)}
      </g>
    </svg>
    {(marker || dragging) && <div className="wheel-tip" aria-hidden="true"
      style={{ '--tip-x': `${tipX}cqw`, '--tip-y': `${tipY}cqw` } as CSSProperties}>
      <i className={marker?.name ?? 'input'} /><span>{tipLabel()}</span><bdi>{fullDate(tipDate)}</bdi>
    </div>}
    <div className="readout">
      <motion.span className="kicker" key={`${language}-${report.headline}`} initial={{ opacity: 0.35, y: 3 }}
        animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>{translate(report.headline)}</motion.span>
      <ReadoutValue result={report.result} />
      {boundary && <span className="boundary">{boundary}</span>}
    </div>
  </div>
})
