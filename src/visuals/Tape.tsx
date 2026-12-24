import { memo, useRef, useState } from 'react'
import { useLocale } from '../i18n/context'
import type { Report } from '../time/calculate'
import { clamp, iso, monthLength, monthOf, move, yearOf } from '../time/calendar'
import { dayMarks, tapeMonths } from '../time/scale'
import { Button, Dot, Panel } from '../ui/controls'

interface Props {
  report: Report
  year: number
  today: number
  change: (value: number) => void
}

const Cells = memo(function Cells({ report, year, today, change }: Props) {
  const { months, fullDate, translate, direction } = useLocale()
  const marks = dayMarks(report)
  const rows = tapeMonths(report, year)
  const first = rows[0]
  const grid = useRef<HTMLDivElement>(null)
  const [cursor, setCursor] = useState<number | null>(null)
  const last = rows[11] + monthLength(yearOf(rows[11]), monthOf(rows[11])) - 1
  const stop = clamp(cursor ?? report.end, first, last)
  return <div className="tape-grid" ref={grid} onKeyDown={event => {
    const horizontal = direction === 'rtl' ? { ArrowLeft: 1, ArrowRight: -1 } : { ArrowLeft: -1, ArrowRight: 1 }
    const steps: Record<string, number> = { ...horizontal, ArrowUp: -1, ArrowDown: 1 }
    if (!(event.key in steps)) return
    event.preventDefault()
    const vertical = event.key === 'ArrowUp' || event.key === 'ArrowDown'
    const next = clamp(move(stop, steps[event.key], vertical ? 'month' : 'day'), first, last)
    setCursor(next)
    grid.current?.querySelector<HTMLButtonElement>(`[data-day="${next}"]`)?.focus()
  }}>
    <div className="tape-row dates"><span />
      {Array.from({ length: 31 }, (_, index) => <span key={index}>{index === 0 || (index + 1) % 5 === 0 ? index + 1 : '·'}</span>)}
    </div>
    {rows.map(origin => <div className="tape-row" key={origin}>
      <span>{months[monthOf(origin) - 1]}</span>
      {Array.from({ length: monthLength(yearOf(origin), monthOf(origin)) }, (_, offset) => {
        const date = origin + offset
        const count = marks(date)
        const state = date === report.end ? 'gold' : date === report.start ? 'blue' : count > 1 ? 'overlap' : count ? 'between' : ''
        const rest = !report.isWork(date)
        return <Button feedback="press" className={`day-cell ${state} ${rest ? 'rest' : ''}`} key={date} data-day={date} tabIndex={stop === date ? 0 : -1}
          aria-label={`${fullDate(date)} · ${translate(rest ? 'rest' : 'workdays')}`}
          aria-current={date === today ? 'date' : undefined} onFocus={() => setCursor(date)}
          onClick={() => change(date)} />
      })}
    </div>)}
  </div>
})

export function Tape(props: Props) {
  const { translate, format, weekDay } = useLocale()
  const { report, year } = props
  const [hover, setHover] = useState<number | null>(null)
  const rows = tapeMonths(report, year)
  const first = yearOf(rows[0])
  const last = yearOf(rows[11])
  const preview = (target: EventTarget) => {
    if (target instanceof HTMLElement && target.dataset.day) setHover(Number(target.dataset.day))
  }
  return <div className="tape" onPointerOver={event => preview(event.target)} onPointerLeave={() => setHover(null)}
    onFocus={event => preview(event.target)} onBlur={() => setHover(null)}>
    <div className="tape-result"><span>{translate(report.headline)}</span><strong>{format(report.result)}</strong></div>
    <Panel className="tape-board">
      <div className="tape-detail">
        <b>{first}{first !== last && ` – ${last}`}</b>
        {hover !== null && <span>{iso(hover)} · {weekDay(hover)}</span>}
      </div>
      <Cells {...props} />
      <div className="tape-key">
        <span><Dot tone="blue" />{translate('start')}</span>
        <span><Dot tone="gold" />{translate('end')}</span>
        <span><Dot tone="between" />{translate('range')}</span>
        <span><Dot tone="rest" />{translate('rest')}</span>
      </div>
    </Panel>
  </div>
}
