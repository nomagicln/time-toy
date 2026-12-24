import { memo, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { motion } from 'motion/react'
import { useLocale } from '../i18n/context'
import type { Report } from '../time/calculate'
import { asDate, clamp, firstDay, iso, lastDay, monthOf, move } from '../time/calendar'
import { arcRanges, dayMarks, rings, type Ring } from '../time/scale'
import { SpringNumber } from '../ui/SpringNumber'
import { haptic } from '../ui/haptics'
import { springs } from '../ui/motion'

interface Props {
  report: Report
  year: number
  value: number
  hint: string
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

function Knob({ angle, radius, end, handle, snap, active, onHover }: {
  angle: number, radius: number, end: boolean, handle: boolean, snap: boolean, active: boolean,
  onHover?: (inside: boolean, end: boolean) => void
}) {
  const color = end ? 'var(--gold)' : 'var(--blue)'
  return <motion.g className={`knob ${active ? 'is-active' : ''}`} data-handle={handle ? (end ? 'end' : 'start') : undefined}
    onPointerEnter={event => { if (handle && event.pointerType === 'mouse') onHover?.(true, end) }}
    onPointerLeave={event => { if (handle && event.pointerType === 'mouse') onHover?.(false, end) }}
    initial={false} animate={{ rotate: angle }} transition={snap ? { duration: 0 } : springs.rotary}
    style={{ originX: '21px', originY: `${radius + 21}px` }}>
    <g transform={`translate(0 ${-radius})`}>
      <circle r="21" fill="transparent" />
      <circle className="knob-halo" r="17" fill={color} opacity=".15" />
      <g className="knob-core">
        <circle r="11.5" stroke="var(--knob-edge)" strokeWidth="3.5" fill={color} />
        <circle r="3.8" fill="#fff" />
      </g>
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
}

function pointerAngle(event: PointerEvent<SVGSVGElement>) {
  const box = event.currentTarget.getBoundingClientRect()
  return Math.atan2(event.clientY - box.top - box.height / 2, event.clientX - box.left - box.width / 2) * 180 / Math.PI
}

export const Wheel = memo(function Wheel({ report, year, value, hint, boundary, change, changeStart, resetCount }: Props) {
  const { translate, months, display, fullDate, language, number: formatNumber } = useLocale()
  const [rotation, setRotation] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [hover, setHover] = useState<{ end: boolean } | null>(null)
  const spin = useRef<Spin | null>(null)
  useLayoutEffect(() => {
    spin.current = null
    setDragging(false)
    setHover(null)
    setRotation(0)
  }, [resetCount])
  const scales = useMemo(() => rings(report, year), [report, year])
  const selected = scales.find(ring => ring.year === year) ?? scales[0]
  const count = scales.length
  const width = count === 1 ? 17 : count === 2 ? 13 : 10
  const radius = (index: number) => 186 - index * (width + 11)
  const blocked = scales.flatMap(ring => [report.start, report.end].filter(ring.contains).map(ring.angle))
  const labelAngle = [180, 0, 90, 270].find(angle =>
    blocked.every(marker => Math.cos((angle - rotation - marker) * Math.PI / 180) < .95)) ?? 180
  const { main, sub } = display(report.result)
  const numeric = report.result.kind === 'days' ? report.result.amount : null
  const wideGlyph = /[\u2E80-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]/u
  const cjk = wideGlyph.test(main)
  const visualWidth = Array.from(main).reduce((width, character) => width + (wideGlyph.test(character) ? 1.6 : 1), 0)
  const size = visualWidth <= 3 ? 'huge' : visualWidth <= 5 ? 'large' : visualWidth <= 9 ? 'medium' : 'small'
  const hoverRing = hover ? scales.find(ring => ring.contains(hover.end ? report.end : changeStart ? report.start : value)) : undefined
  const hoverIndex = hoverRing ? scales.indexOf(hoverRing) : -1
  const tipDate = hoverRing ? (hover?.end ? value : changeStart ? report.start : value) : value
  const activeMonth = monthOf(hoverRing ? tipDate : value)
  const tipAngle = (hoverRing ? (hover?.end ? report.end : report.start) : value)
  const tipRadians = ((hoverRing ? hoverRing.angle(tipAngle) : 0) + rotation - 90) * Math.PI / 180
  const tipRadius = hoverIndex >= 0 ? radius(hoverIndex) : 0
  const tipX = 50 + tipRadius * Math.cos(tipRadians) / 560 * 100
  const tipY = 50 + tipRadius * Math.sin(tipRadians) / 560 * 100
  const set = (date: number) => change(clamp(date, firstDay, lastDay))
  function begin(event: PointerEvent<SVGSVGElement>) {
    if (!event.isPrimary || event.button !== 0) return
    const box = event.currentTarget.getBoundingClientRect()
    if (Math.hypot(event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2) < box.width * .22) return
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    const knob = (event.target as Element).closest('[data-handle]')
    const start = !!changeStart && knob?.getAttribute('data-handle') === 'start'
    spin.current = {
      previous: pointerAngle(event), rotation, sum: 0, initial: start ? report.start : value,
      handle: !!knob, start, pointer: event.pointerId,
    }
    setHover(knob ? { end: knob.getAttribute('data-handle') === 'end' } : null)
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
    const next = base + Math.round((turns % 1) * Math.abs(adjacent - base))
    if (event.pointerType === 'touch' && next !== (state.start ? report.start : value)) haptic('tick')
    if (state.start && changeStart) changeStart(clamp(next, firstDay, lastDay))
    else if (next !== value) set(next)
  }
  function endDrag() {
    spin.current = null
    setDragging(false)
    setHover(null)
  }
  const knobHover = (inside: boolean, end: boolean) => {
    if (inside) setHover({ end })
    else if (!spin.current) setHover(previous => previous?.end === end ? null : previous)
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
        {scales.map((ring, index) => <g key={ring.year} data-ring={ring.year}>
          {ring.contains(report.start) && <Knob angle={ring.angle(report.start)} radius={radius(index)}
            end={false} handle={!!changeStart || value === report.start} snap={dragging}
            active={dragging && hover?.end === false}
            onHover={knobHover} />}
          {ring.contains(report.end) && <Knob angle={ring.angle(report.end)} radius={radius(index)}
            end handle={value === report.end} snap={dragging}
            active={dragging && hover?.end === true}
            onHover={knobHover} />}
        </g>)}
      </g>
    </svg>
    {hoverRing && <div className="wheel-tip" aria-hidden="true" style={{ left: `${tipX}%`, top: `${tipY}%` }}>
      <i className={hover?.end ? 'end' : 'start'} />{fullDate(tipDate)}
    </div>}
    <div className="readout">
      <motion.span className="kicker" key={`${language}-${report.headline}`} initial={{ opacity: 0.35, y: 3 }}
        animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>{translate(report.headline)}</motion.span>
      <strong className={`main-value ${size} ${cjk ? 'cjk' : ''}`}>
        {numeric !== null ? <SpringNumber value={numeric} format={formatNumber} language={language} /> : main}
      </strong>
      {sub && <span className={`value-unit ${sub.length > 6 ? 'long' : ''}`}>{sub}</span>}
      {boundary && <span className="boundary">{boundary}</span>}
    </div>
  </div>
})
