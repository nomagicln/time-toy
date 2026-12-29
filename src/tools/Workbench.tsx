import { useCallback, useMemo, useState } from 'react'
import { useLocale } from '../i18n/context'
import { calculate } from '../time/calculate'
import { editableDate, initialInputs, type Inputs, type Mode } from '../time/model'
import { Stars } from '../ui/Space'
import { useToday } from '../ui/useToday'
import { Carousel, type View } from '../visuals/Carousel'
import { dateLabel, Parameters } from './Parameters'
import { Results } from './Results'

export function Workbench({ mode }: { mode: Mode }) {
  const { translate, number } = useLocale()
  const today = useToday()
  const [saved, setSaved] = useState<Partial<Record<Mode, Inputs>>>({})
  const [calendar, setCalendar] = useState<Pick<Inputs, 'holidays' | 'makeup'>>({ holidays: [], makeup: [] })
  const [resetCount, setResetCount] = useState(0)
  const [view, setView] = useState<View>('wheel')
  const defaults = useMemo(() => initialInputs(today), [today])
  const inputs = useMemo(() => ({ ...(saved[mode] ?? defaults), ...calendar }), [saved, mode, defaults, calendar])
  const update = useCallback((patch: Partial<Inputs>) => {
    if (patch.holidays || patch.makeup) {
      setCalendar(previous => ({ holidays: patch.holidays ?? previous.holidays, makeup: patch.makeup ?? previous.makeup }))
      return
    }
    setSaved(previous => ({ ...previous, [mode]: { ...defaults, ...previous[mode], ...patch } }))
  }, [mode, defaults])
  const controlsCalendar = mode === 'business' || (mode === 'deadline' && inputs.lead === 'workday')
  const reset = useCallback(() => {
    setSaved(previous => ({ ...previous, [mode]: undefined }))
    setResetCount(previous => previous + 1)
    if (controlsCalendar) setCalendar({ holidays: [], makeup: [] })
  }, [mode, controlsCalendar])
  const report = useMemo(() => calculate(mode, inputs, today), [mode, inputs, today])
  const field = editableDate(mode, inputs)
  const change = useCallback((value: number) => update({ [field]: value }), [update, field])
  const changeStart = useCallback((value: number) => update(mode === 'anniversary' ? { birthday: value } : { start: value }), [mode, update])
  const pair = ['distance', 'calendar', 'anniversary'].includes(mode) || (mode === 'business' && inputs.businessMode === 'count')
  const customCalendar = inputs.holidays.length || inputs.makeup.length
  const calendarNote = customCalendar && (controlsCalendar || mode === 'distance' || mode === 'countdown')
    ? `${translate('holidays')} ${number(inputs.holidays.length)} · ${translate('makeup')} ${number(inputs.makeup.length)}`
    : controlsCalendar ? translate('weekend') : undefined
  const boundary = pair && (mode === 'distance' || mode === 'business')
    ? translate(inputs.includeStart ? inputs.includeEnd ? 'boundaryBoth' : 'boundaryStart' : inputs.includeEnd ? 'boundaryEnd' : 'boundaryNone')
    : undefined
  return <main aria-label={translate(mode)}>
    <Stars />
    <Parameters inputs={inputs} mode={mode} update={update} reset={reset} />
    <div className="workspace">
      <Carousel resetCount={resetCount} contextKey={mode} report={report} view={view} select={setView} today={today} boundary={boundary} changeStart={pair ? changeStart : undefined}
        change={change} value={inputs[field]} label={translate(dateLabel(mode, field, inputs))} />
      <Results report={report} calendarNote={calendarNote} boundary={boundary} />
    </div>
  </main>
}
