import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { motion } from 'motion/react'
import { useLocale } from '../i18n/context'
import type { Report } from '../time/calculate'
import { iso } from '../time/calendar'
import { Button, Dot, IconButton, Panel } from '../ui/controls'
import { haptic } from '../ui/haptics'
import { springs } from '../ui/motion'
import { SpaceCat } from '../ui/Space'
import { Sticker } from '../ui/Sticker'

const pictures: Partial<Record<Report['stats'][number][0], ComponentProps<typeof Sticker>['kind']>> = {
  weeks: 'weeks', workdays: 'business', rest: 'rest', total: 'calendar', wholeMonths: 'repeat',
  weekNumber: 'weeks', skipped: 'rest', remindOn: 'deadline', untilStart: 'countdown',
  ageDays: 'calendar', nextAnniversary: 'anniversary', untilNext: 'countdown', dayIndex: 'calendar',
  progress: 'star', quarter: 'interval', remaining: 'countdown', passed: 'properties',
  secondLength: 'interval', occurrences: 'repeat',
}

export function Results({ report, showWeekend }: { report: Report, showWeekend: boolean }) {
  const { fullDate, weekDay, translate, format } = useLocale()
  const [feedback, setFeedback] = useState<'copied' | 'copyFailed' | null>(null)
  const [idle, setIdle] = useState(false)
  const [pets, setPets] = useState(0)
  const [playing, setPlaying] = useState(false)
  const petTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const { start, end, headline, result, stats, note } = report
  const primary = `${translate(headline)} ${format(result)}`
  const workdays = stats.find(([key]) => key === 'workdays')?.[1]
  const rest = stats.find(([key]) => key === 'rest')?.[1]
  const workRatio = workdays?.kind === 'days' && rest?.kind === 'days' && workdays.amount + rest.amount > 0
    ? workdays.amount / (workdays.amount + rest.amount)
    : null
  const mood = playing ? 'play' : feedback === 'copied' ? 'cheer' : idle ? 'sleep' : 'idle'
  useEffect(() => () => clearTimeout(petTimer.current), [])
  useEffect(() => {
    if (!feedback) return
    const timer = setTimeout(() => setFeedback(null), 1750)
    return () => clearTimeout(timer)
  }, [feedback])
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const wake = () => {
      setIdle(false)
      clearTimeout(timer)
      timer = setTimeout(() => setIdle(true), 48000)
    }
    const events: (keyof WindowEventMap)[] = ['pointerdown', 'keydown', 'wheel', 'touchstart']
    events.forEach(name => window.addEventListener(name, wake, { passive: true }))
    wake()
    return () => {
      clearTimeout(timer)
      events.forEach(name => window.removeEventListener(name, wake))
    }
  }, [])
  async function copy() {
    const lines = [
      primary, `${fullDate(start)} ${weekDay(start)} → ${fullDate(end)} ${weekDay(end)}`,
      ...stats.map(([key, value]) => `${translate(key)} ${format(value)}`),
    ]
    if (note) lines.push(translate(note))
    try {
      await navigator.clipboard.writeText(lines.join('\n'))
      haptic('success')
      setFeedback('copied')
    } catch {
      setFeedback('copyFailed')
    }
  }
  function pet() {
    clearTimeout(petTimer.current)
    setPets(count => count + 1)
    setPlaying(true)
    petTimer.current = setTimeout(() => setPlaying(false), 920)
  }
  return <section className="results" aria-label={primary}>
    <span className="sr-only" aria-live="polite" aria-atomic="true">{primary}</span>
    <Panel className="route">
      <Button className="cat-pet" feedback="press" aria-label={translate('petCat')} onClick={pet}>
        <SpaceCat key={pets} mood={mood} />
      </Button>
      <div className="route-dates">
        {[start, end].map((value, index) => <div key={index} className={`waypoint ${index ? 'arrival' : 'departure'}`}>
          <Dot tone={index ? 'gold' : 'blue'} />
          <time dateTime={iso(value)}>{fullDate(value)}</time>
          <span className="weekday">{weekDay(value)}</span>
        </div>)}
      </div>
      <IconButton className="copy" icon={feedback === 'copied' ? 'check' : 'copy'} label={translate(feedback ?? 'copy')}
        onClick={copy} size={17} />
      {feedback && <span role="status" className="feedback">{translate(feedback)}</span>}
    </Panel>
    {note && <p className="note">{translate(note)}</p>}
    <Panel className={`statistics ${stats.length > 3 ? 'compact' : ''}`}>
      {workRatio !== null && <div className="ratio-bar" aria-hidden="true">
        <motion.i initial={false} animate={{ scaleX: workRatio }} transition={{ type: 'tween', duration: .42, ease: [0.22, 0.8, 0.25, 1] }} />
      </div>}
      <div className="metric-list">
        {stats.map(([metric, value]) => <div className={`metric metric-${metric}`} key={metric}>
          <motion.div className="metric-icon" initial={{ scale: 0.84, rotate: -10 }} animate={{ scale: 1, rotate: 0 }} transition={springs.icon}>
            <Sticker kind={pictures[metric] ?? 'star'} size={32} />
          </motion.div>
          <span>{translate(metric)}</span>
          <strong>{format(value).split(/([-+\d.,]+)/).map((part, index) =>
            index % 2 ? <b key={index}>{part}</b> : part)}</strong>
        </div>)}
      </div>
    </Panel>
    {showWeekend && <p className="note">{translate('weekend')}</p>}
  </section>
}
