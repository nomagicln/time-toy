import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { useLocale } from '../i18n/context'
import { asDate, clamp, day, firstDay, iso, lastDay, monthOf, move, parseDate, weekday, yearOf } from '../time/calendar'
import { Button, Icon, IconButton, NumberField, Popup, usePopup } from './controls'
import { useToday } from './useToday'

type DateProps = { label: string } & (
  { multiple?: false, value: number, onChange: (next: number) => void } |
  { multiple: true, value: number[], onChange: (next: number[]) => void }
)

interface DragSelection {
  pointerId: number
  anchor: number
  current: number
  moved: boolean
  base: number[]
}

function selectedThrough(base: number[], anchor: number, target: number) {
  const start = Math.min(anchor, target)
  const end = Math.max(anchor, target)
  const range = Array.from({ length: end - start + 1 }, (_, offset) => start + offset)
  return [...new Set([...base, ...range])].sort((left, right) => left - right)
}

function Calendar({ id, label, selected, multiple, pick, select, clear, close }: {
  id: string, label: string, selected: number[], multiple: boolean,
  pick: (date: number) => void, select: (dates: number[]) => void,
  clear: () => void, close: () => void
}) {
  const { translate, direction, weekdaysNarrow: weekdays, months, fullDate } = useLocale()
  const today = useToday()
  const [cursor, setCursor] = useState(selected[0] ?? today)
  const [chooseMonth, setChooseMonth] = useState(false)
  const year = yearOf(cursor)
  const month = monthOf(cursor)
  const origin = day(year, month)
  const first = origin - (weekday(origin) + 6) % 7
  const panel = useRef<HTMLDivElement>(null)
  const days = useRef<HTMLDivElement>(null)
  const drag = useRef<DragSelection | null>(null)
  const skipClick = useRef(false)
  const skipTimer = useRef<number | undefined>(undefined)
  useLayoutEffect(() => {
    const place = () => {
      const node = panel.current!
      node.style.removeProperty('translate')
      const bounds = node.getBoundingClientRect()
      const left = clamp(bounds.left, 8, window.innerWidth - bounds.width - 8)
      const top = clamp(bounds.top, 8, window.innerHeight - bounds.height - 8)
      node.style.translate = `${left - bounds.left}px ${top - bounds.top}px`
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [chooseMonth])
  useLayoutEffect(() => {
    if (panel.current?.querySelector('input:focus')) return
    const target = chooseMonth
      ? panel.current?.querySelector<HTMLButtonElement>('.calendar-months [aria-pressed="true"]')
      : panel.current?.querySelector<HTMLButtonElement>(`[data-date="${cursor}"]`)
    target?.focus({ preventScroll: true })
  }, [cursor, chooseMonth])

  const step = (count: number) => setCursor(clamp(move(cursor, count, 'month'), firstDay, lastDay))
  const dateAt = (x: number, y: number) => {
    const cell = document.elementFromPoint(x, y)?.closest<HTMLButtonElement>('[data-date]')
    return cell && days.current?.contains(cell) ? Number(cell.dataset.date) : null
  }
  const extend = (session: DragSelection, target: number) => {
    if (target === session.current) return
    session.current = target
    session.moved = true
    select(selectedThrough(session.base, session.anchor, target))
  }
  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (!multiple || event.pointerType !== 'mouse' || event.button !== 0) return
    const cell = (event.target as Element).closest<HTMLButtonElement>('[data-date]')
    if (!cell) return
    window.clearTimeout(skipTimer.current)
    skipClick.current = false
    drag.current = { pointerId: event.pointerId, anchor: Number(cell.dataset.date), current: Number(cell.dataset.date), moved: false, base: selected }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    const session = drag.current
    if (!session || session.pointerId !== event.pointerId) return
    const target = dateAt(event.clientX, event.clientY)
    if (target !== null) extend(session, target)
  }
  function finishDrag(event: PointerEvent<HTMLDivElement>) {
    const session = drag.current
    if (!session || session.pointerId !== event.pointerId) return
    drag.current = null
    const target = dateAt(event.clientX, event.clientY)
    if (target !== null) extend(session, target)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    skipClick.current = true
    skipTimer.current = window.setTimeout(() => { skipClick.current = false }, 0)
    if (session.moved) setCursor(session.current)
    else if (target === session.anchor) {
      setCursor(session.anchor)
      pick(session.anchor)
    }
  }
  function cancelDrag(event: PointerEvent<HTMLDivElement>) {
    const session = drag.current
    if (!session || session.pointerId !== event.pointerId) return
    drag.current = null
    if (session.moved) select(session.base)
  }
  return <Popup className="calendar" role="dialog" aria-label={label} id={id} ref={panel}>
    <div className="calendar-header">
      <NumberField label={translate('year')} min={1} max={9999} value={year}
        onChange={next => setCursor(move(cursor, next - year, 'year'))} />
      <IconButton icon={direction === 'rtl' ? 'right' : 'left'} size={16} feedback="press" disabled={origin === firstDay} label={translate('previous')} onClick={() => step(-1)} />
      <Button className="month-toggle" feedback="press" onClick={() => setChooseMonth(!chooseMonth)} aria-expanded={chooseMonth}>
        {months[month - 1]} <Icon name="down" size={13} />
      </Button>
      <IconButton icon={direction === 'rtl' ? 'left' : 'right'} size={16} feedback="press" disabled={day(year, month + 1) > lastDay} label={translate('next')} onClick={() => step(1)} />
    </div>
    {chooseMonth ? <div className="calendar-months">
      {months.map((name, index) => <Button key={name} feedback="press" aria-pressed={index === month - 1}
        onClick={() => { step(index + 1 - month); setChooseMonth(false) }}>{name}</Button>)}
    </div> : <div className="calendar-days" ref={days} onPointerDown={startDrag} onPointerMove={moveDrag}
      onPointerUp={finishDrag} onPointerCancel={cancelDrag} onLostPointerCapture={cancelDrag} onKeyDown={event => {
      const moves: Record<string, number> = { ArrowDown: 7, ArrowUp: -7, ArrowLeft: direction === 'rtl' ? 1 : -1, ArrowRight: direction === 'rtl' ? -1 : 1 }
      if (event.key in moves) setCursor(clamp(cursor + moves[event.key], firstDay, lastDay))
      else if (event.key === 'PageUp' || event.key === 'PageDown') step(event.key === 'PageUp' ? -1 : 1)
      else return
      event.preventDefault()
    }}>
      {[1, 2, 3, 4, 5, 6, 0].map(index => <span key={index}>{weekdays[index]}</span>)}
      {Array.from({ length: 42 }, (_, index) => {
        const value = first + index
        if (value < firstDay || value > lastDay) return <span key={value} />
        return <Button key={value} feedback="press" data-date={value} aria-label={fullDate(value)}
          tabIndex={value === cursor ? 0 : -1} aria-pressed={selected.includes(value)}
          aria-current={value === today ? 'date' : undefined} className={monthOf(value) === month ? '' : 'off-month'}
          onClick={() => {
            if (skipClick.current) {
              skipClick.current = false
              return
            }
            setCursor(value)
            pick(value)
          }}>{asDate(value).getUTCDate()}</Button>
      })}
    </div>}
    <div className="calendar-footer">
      {multiple && <Button feedback="press" onClick={clear}>{translate('clear')}</Button>}
      <Button feedback="press" onClick={() => { setCursor(today); setChooseMonth(false); if (!multiple) pick(today) }}>{translate('today')}</Button>
      <Button feedback="press" onClick={close}>{translate('close')}</Button>
    </div>
  </Popup>
}

export function DateField(props: DateProps) {
  const { translate } = useLocale()
  const { label, multiple } = props
  const { anchor, open, toggle, triggerProps, id, close } = usePopup()
  const selected = props.multiple ? props.value : [props.value]
  const [draft, setDraft] = useState<string | null>(null)
  const [invalid, setInvalid] = useState(false)
  const text = selected.map(iso).join(', ')
  function commit() {
    if (draft === null) return
    const values = draft.trim().split(/[,，\s]+/).filter(Boolean).map(parseDate)
    if (values.includes(null) || (!multiple && values.length !== 1)) {
      setInvalid(true)
    } else if (props.multiple) props.onChange([...new Set(values as number[])].sort((left, right) => left - right))
    else props.onChange(values[0]!)
    setDraft(null)
  }
  return <div className="control date-control" ref={anchor}>
    <input type="text" aria-label={label} value={draft ?? text} placeholder={multiple ? translate('choose') : 'YYYY-MM-DD'}
      onChange={event => { setDraft(event.target.value); setInvalid(false) }}
      onFocus={event => { setInvalid(false); event.currentTarget.select() }} onBlur={commit}
      onKeyDown={event => {
        if (event.key === 'Enter') event.currentTarget.blur()
        if (event.key === 'Escape') { setDraft(null); setInvalid(false) }
        if (event.key === 'ArrowDown') { event.preventDefault(); toggle() }
      }} />
    <IconButton icon="date" feedback="press" label={`${translate('choose')} · ${label}`} aria-haspopup="dialog"
      {...triggerProps} onClick={() => { setInvalid(false); toggle() }} />
    {invalid && <span className="field-error" role="alert">{translate('invalid')}</span>}
    {open && <Calendar id={id} label={label} multiple={!!multiple} selected={selected} select={dates => props.multiple && props.onChange(dates)}
      clear={() => props.multiple && props.onChange([])}
      close={close} pick={value => {
        if (props.multiple) {
          props.onChange(selected.includes(value) ? selected.filter(date => date !== value) : [...selected, value].sort((left, right) => left - right))
        } else {
          props.onChange(value)
          close()
        }
      }} />}
  </div>
}
