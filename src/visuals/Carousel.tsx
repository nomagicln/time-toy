import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useLocale } from '../i18n/context'
import type { Report } from '../time/calculate'
import { clamp, monthOf, yearOf } from '../time/calendar'
import { limits } from '../time/scale'
import { Button, Icon, IconButton, NumberField } from '../ui/controls'
import { haptic } from '../ui/haptics'
import { springs } from '../ui/motion'
import { useMediaQuery } from '../ui/useMediaQuery'
import { Wheel } from './Wheel'
import { Tape } from './Tape'

export type View = 'wheel' | 'tape'

interface Props {
  view: View
  select: (view: View) => void
  today: number
  report: Report
  value: number
  label: string
  change: (value: number) => void
  changeStart?: (value: number) => void
  contextKey: string
  resetCount: number
  boundary?: string
}

export function Carousel({ view, select, report, today, value, label, change, changeStart, contextKey, resetCount, boundary }: Props) {
  const { translate, direction } = useLocale()
  const horizontal = useMediaQuery('(max-width: 540px)')
  const mobile = useMediaQuery('(max-width: 640px)')
  const previousIcon = horizontal ? direction === 'rtl' ? 'right' : 'left' : 'up'
  const nextIcon = horizontal ? direction === 'rtl' ? 'left' : 'right' : 'down'
  const { first, last, wrap, low, high } = limits(report)
  const [focus, setFocus] = useState<{ context: string, year: number, reset: number } | null>(null)
  const year = clamp(focus?.context === contextKey && focus.reset === resetCount ? focus.year : yearOf(value), first, last)
  const selectYear = (next: number) => setFocus({ context: contextKey, year: next, reset: resetCount })
  const more = view === 'wheel' ? first !== last && !wrap : (last - first) * 12 + monthOf(high) - monthOf(low) >= 12
  const [month, setMonth] = useState<number | null>(null)
  useEffect(() => setMonth(null), [mobile, view, report, year, resetCount])
  const overview = view === 'tape' && mobile && month === null
  const action = translate(view === 'wheel' ? 'rotate' : overview ? 'zoomMonth' : 'pickDay')
  const hint = `${action} · ${label}`
  const stage = useRef<HTMLDivElement>(null)
  const touch = useRef<{ id: number, x: number, y: number } | null>(null)
  const [showTape, setShowTape] = useState(view === 'tape')
  const flip = () => select(view === 'wheel' ? 'tape' : 'wheel')
  useEffect(() => {
    if (view === 'tape') setShowTape(true)
    else {
      const timer = setTimeout(() => setShowTape(false), 480)
      return () => clearTimeout(timer)
    }
  }, [view])
  useEffect(() => {
    const container = stage.current!
    let total = 0
    let lastMove = 0
    const scroll = (event: WheelEvent) => {
      if (event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return
      const next = event.deltaY > 0 ? 'tape' : 'wheel'
      if (view === next) return
      event.preventDefault()
      if (event.timeStamp - lastMove > 200) total = 0
      lastMove = event.timeStamp
      total += Math.abs(event.deltaY) * (event.deltaMode ? 24 : 1)
      if (total > 35) select(next)
    }
    container.addEventListener('wheel', scroll, { passive: false })
    return () => container.removeEventListener('wheel', scroll)
  }, [select, view])
  return <div className="carousel" data-view={view}>
    <div className="view-switch" role="group" aria-label={translate('view')}
      onKeyDown={event => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown' || (horizontal && (event.key === 'ArrowLeft' || event.key === 'ArrowRight'))) {
          event.preventDefault()
          flip()
        }
      }}>
      <IconButton icon={previousIcon} size={15} label={translate('previous')} haptic="select" onClick={flip} />
      {(['wheel', 'tape'] as const).map(item => <Button key={item} className="view-option" feedback="press" aria-pressed={view === item}
        haptic="select" onClick={() => select(item)}>
        <AnimatePresence initial={false}>
          {view === item && <motion.span className="motion-pill view-pill" initial={{ scale: 0.84 }}
            animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.12 } }}
            transition={springs.indicator} />}
        </AnimatePresence>
        <Icon name={item} size={22} /><span>{translate(item)}</span>
      </Button>)}
      <IconButton icon={nextIcon} size={15} label={translate('next')} haptic="select" onClick={flip} />
    </div>
    <div className="stage" ref={stage}
      onPointerDown={event => {
        // Wheel drags stop propagation. Keep the calendar and the margins available for page scrolling.
        const swipe = event.pointerType === 'touch' && event.isPrimary && (event.target as Element).closest('.dial, .tape-result')
        touch.current = swipe ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null
      }}
      onPointerCancel={() => { touch.current = null }}
      onPointerUp={event => {
        const start = touch.current
        touch.current = null
        if (!start || start.id !== event.pointerId) return
        const dy = start.y - event.clientY
        if (Math.abs(dy) > Math.max(42, Math.abs(start.x - event.clientX))) {
          const next = dy > 0 ? 'tape' : 'wheel'
          if (next !== view) {
            select(next)
            haptic('select', event.nativeEvent)
          }
        }
      }}>
      <motion.div className="slides" data-view={view} initial={false}
        animate={{ y: view === 'wheel' ? '0%' : '-100%' }} transition={{ type: 'tween', duration: 0.42, ease: [0.22, 0.8, 0.25, 1] }}>
        <div className="slide" inert={view !== 'wheel'}>
          <Wheel report={report} year={year} value={value} label={label} hint={hint} boundary={boundary} change={change} changeStart={changeStart} resetCount={resetCount} />
        </div>
        <div className="slide" inert={view !== 'tape'}>
          {(showTape || view === 'tape') && <Tape report={report} today={today} year={year} value={value} change={change}
            boundary={boundary} month={mobile ? month : null} zoomMonth={mobile ? setMonth : undefined} />}
        </div>
      </motion.div>
    </div>
    <div className="visual-controls">
      {more && <div className="year-controls">
        <IconButton icon="first" label={`${translate('year')} ${first}`} disabled={year === first} onClick={() => selectYear(first)} />
        <NumberField min={first} max={last} value={year} label={translate('year')} onChange={selectYear} />
        <IconButton icon="last" label={`${translate('year')} ${last}`} disabled={year === last} onClick={() => selectYear(last)} />
      </div>}
      <span className="hint"><Icon name="hand" size={16} /><span>{action}{!overview && <span className="hint-target"> · {label}</span>}</span></span>
    </div>
  </div>
}
