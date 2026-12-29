import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useLocale } from '../i18n/context'
import type { Report } from '../time/calculate'
import { clamp, iso, monthLength, monthOf, move, weekday, yearOf } from '../time/calendar'
import { dayMarks, tapeMonths } from '../time/scale'
import { Button, Dot, Icon, IconButton, Panel } from '../ui/controls'

interface Props {
  report: Report
  year: number
  today: number
  value: number
  change: (value: number) => void
  boundary?: string
  month: number | null
  zoomMonth?: (index: number | null) => void
}

const Cells = memo(function Cells({ report, rows, today, value, change, month, zoomMonth }: Props & { rows: number[] }) {
  const { months, fullDate, translate, direction, weekdaysNarrow, number } = useLocale()
  const marks = dayMarks(report)
  const expanded = month !== null
  const visible = expanded ? [rows[month]] : rows
  const first = visible[0]
  const finalMonth = visible[visible.length - 1]
  const last = finalMonth + monthLength(yearOf(finalMonth), monthOf(finalMonth)) - 1
  const grid = useRef<HTMLDivElement>(null)
  const [cursor, setCursor] = useState<number | null>(null)
  const stop = clamp(cursor ?? value, first, last)
  return <div className="tape-grid" ref={grid} onKeyDown={event => {
    const horizontal = direction === 'rtl' ? { ArrowLeft: 1, ArrowRight: -1 } : { ArrowLeft: -1, ArrowRight: 1 }
    const step = expanded ? 7 : 1
    const steps: Record<string, number> = { ...horizontal, ArrowUp: -step, ArrowDown: step }
    if (!(event.key in steps)) return
    event.preventDefault()
    const vertical = event.key === 'ArrowUp' || event.key === 'ArrowDown'
    const next = clamp(move(stop, steps[event.key], vertical && !expanded ? 'month' : 'day'), first, last)
    setCursor(next)
    grid.current?.querySelector<HTMLButtonElement>(`[data-day="${next}"]`)?.focus({ preventScroll: true })
  }}>
    <div className="tape-row dates" aria-hidden="true">
      {expanded ? [1, 2, 3, 4, 5, 6, 0].map(index => <span key={index}>{weekdaysNarrow[index]}</span>)
        : <><span />{Array.from({ length: 31 }, (_, index) =>
          <span key={index}>{index === 0 || (index + 1) % 5 === 0 ? number(index + 1) : '·'}</span>)}</>}
    </div>
    {visible.map((origin, index) => <div className="tape-row" key={origin}>
      {!expanded && (zoomMonth
        ? <Button className="tape-month" feedback="press" onClick={() => zoomMonth(index)}
            aria-label={`${translate('zoomMonth')} · ${months[monthOf(origin) - 1]} ${yearOf(origin)}`}>
            {months[monthOf(origin) - 1]}
          </Button>
        : <span>{months[monthOf(origin) - 1]}</span>)}
      {Array.from({ length: monthLength(yearOf(origin), monthOf(origin)) }, (_, offset) => {
        const date = origin + offset
        const count = marks(date)
        const state = date === report.end ? 'gold' : date === report.start ? 'blue' : count > 1 ? 'overlap' : count ? 'between' : ''
        const rest = !report.isWork(date)
        const reminder = date === report.reminder
        const description = `${fullDate(date)} · ${translate(rest ? 'rest' : 'workdays')}`
        return <Button feedback="press" key={date} data-day={date} tabIndex={stop === date ? 0 : -1}
          className={`day-cell ${state} ${rest ? 'rest' : ''}${reminder ? ' has-reminder' : ''}`}
          style={expanded && offset === 0 ? { gridColumnStart: (weekday(origin) + 6) % 7 + 1 } : undefined}
          aria-label={reminder ? `${description} · ${translate('remindOn')}` : description}
          aria-current={date === today ? 'date' : undefined} onFocus={() => setCursor(date)}
          onClick={event => {
            if (zoomMonth && !expanded && event.detail > 0) {
              setCursor(date)
              zoomMonth(index)
              return
            }
            change(date)
            zoomMonth?.(null)
          }}>
          {expanded && number(offset + 1)}
          {reminder && <Icon name="bell" size={12} />}
        </Button>
      })}
    </div>)}
  </div>
})

export function Tape(props: Props) {
  const { translate, format, weekDay, months, direction } = useLocale()
  const { report, year, month, zoomMonth, boundary } = props
  const [hover, setHover] = useState<number | null>(null)
  const rows = useMemo(() => tapeMonths(report, year), [report, year])
  const first = yearOf(rows[0])
  const last = yearOf(rows[11])
  const deadline = report.reminder !== undefined
  const tape = useRef<HTMLDivElement>(null)
  const focusGrid = useRef(false)
  useLayoutEffect(() => {
    if (!focusGrid.current) return
    focusGrid.current = false
    tape.current?.querySelector<HTMLButtonElement>('.day-cell[tabindex="0"]')?.focus({ preventScroll: true })
  }, [month])
  const preview = (target: EventTarget) => {
    if (target instanceof HTMLElement && target.dataset.day) setHover(Number(target.dataset.day))
  }
  return <div className={`tape${month !== null ? ' is-zoomed' : ''}`} ref={tape}
    onPointerOver={event => { if (event.pointerType === 'mouse') preview(event.target) }} onPointerLeave={() => setHover(null)}
    onFocus={event => preview(event.target)} onBlur={() => setHover(null)}
    onKeyDown={event => {
      if (month !== null && event.key === 'Escape') {
        event.preventDefault()
        focusGrid.current = true
        zoomMonth?.(null)
      }
    }}
    onClickCapture={event => {
      focusGrid.current = event.detail === 0 && !!(event.target as Element).closest('.tape-month, .tape-back, .is-zoomed .day-cell')
    }}>
    <div className="tape-result">
      <span>{translate(report.headline)}</span><strong>{format(report.result)}</strong>
      {boundary && <span className="tape-boundary">{boundary}</span>}
    </div>
    <Panel className="tape-board">
      {month !== null && zoomMonth
        ? <div className="tape-navigation">
            <Button className="tape-back" feedback="press" onClick={() => zoomMonth(null)}>
              <Icon name={direction === 'rtl' ? 'right' : 'left'} size={15} />{translate('tape')}
            </Button>
            <IconButton icon={direction === 'rtl' ? 'right' : 'left'} label={translate('previous')} feedback="press"
              disabled={month === 0} onClick={() => zoomMonth(month - 1)} />
            <b aria-live="polite">{months[monthOf(rows[month]) - 1]} {yearOf(rows[month])}</b>
            <IconButton icon={direction === 'rtl' ? 'left' : 'right'} label={translate('next')} feedback="press"
              disabled={month === rows.length - 1} onClick={() => zoomMonth(month + 1)} />
          </div>
        : <div className="tape-detail">
            <b>{first}{first !== last && ` – ${last}`}</b>
            {hover !== null && <span>{iso(hover)} · {weekDay(hover)}</span>}
          </div>}
      <Cells {...props} rows={rows} />
      <div className="tape-key">
        {deadline && <span><Icon name="bell" size={12} />{translate('remindOn')}</span>}
        <span><Dot tone="blue" />{translate(deadline ? 'latest' : 'start')}</span>
        <span><Dot tone="gold" />{translate(deadline ? 'due' : 'end')}</span>
        <span><Dot tone="between" />{translate('range')}</span>
        <span><Dot tone="rest" />{translate('rest')}</span>
      </div>
    </Panel>
  </div>
}
