import { memo, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useLocale } from '../i18n/context'
import type { Message } from '../i18n/messages'
import type { DateKey, Inputs, Mode } from '../time/model'
import { Button, Field, Icon, IconButton, NumberField, Panel, Picker, Popup, Segments, usePopup } from '../ui/controls'
import { DateField } from '../ui/DateField'
import { useMediaQuery } from '../ui/useMediaQuery'

type Boundary = 'none' | 'start' | 'end' | 'both'

interface Props {
  mode: Mode
  inputs: Inputs
  update: (patch: Partial<Inputs>) => void
  reset: () => void
}

export function dateLabel(mode: Mode, key: DateKey, inputs: Inputs): Message {
  if (key === 'birthday') return 'birthday'
  if (key === 'otherEnd') return 'endDate'
  if (key === 'otherStart') return 'startDate'
  if (mode === 'properties' || mode === 'repeat' || (mode === 'interval' && inputs.intervalMode === 'bounds')) return 'date'
  if (mode === 'interval') return key === 'start' ? 'startDate' : 'endDate'
  if (mode === 'countdown') return 'targetDate'
  if (mode === 'deadline') return 'due'
  if (mode === 'anniversary') return 'reference'
  if (mode === 'arithmetic' || (mode === 'business' && inputs.businessMode === 'shift')) return 'startDate'
  return key === 'start' ? 'dateA' : 'dateB'
}

export const Parameters = memo(function Parameters({ mode, inputs, update, reset }: Props) {
  const { translate, weekdays, format, number, language } = useLocale()
  const compact = useMediaQuery('(max-width: 959px)')
  const roomy = useMediaQuery('(min-width: 1366px)')
  const exceptions = usePopup()
  const showExceptions = mode === 'business' || (mode === 'deadline' && inputs.lead === 'workday')
  const exceptionCount = inputs.holidays.length + inputs.makeup.length
  const { close } = exceptions
  const previousMode = useRef(mode)
  useLayoutEffect(() => {
    if (exceptions.open && (!showExceptions || previousMode.current !== mode)) close()
    previousMode.current = mode
  }, [mode, showExceptions, exceptions.open, close])
  const dateField = (key: DateKey, prefix = '') => {
    const label = prefix + translate(dateLabel(mode, key, inputs))
    const tone = ['start', 'birthday', 'otherStart'].includes(key) ? 'blue' : 'gold'
    return <Field key={key} label={label} tone={tone} className={`date-field date-${key}`}>
      <DateField label={label} value={inputs[key]} onChange={value => update({ [key]: value })} />
    </Field>
  }
  const calendarFields = (['holidays', 'makeup'] as const).map(key =>
    <Field key={key} label={translate(key)} className="multi-field">
      <DateField multiple label={translate(key)} value={inputs[key]} onChange={value => update({ [key]: value })} />
    </Field>)
  const amount = (key: 'quantity' | 'reminder' | 'nth' | 'frequency' | 'occurrence', label: Message, min?: number, max?: number) =>
    <Field label={translate(label)} key={key} className={`number-field number-${key}`}>
      <NumberField label={translate(label)} min={min} max={max} value={inputs[key]} onChange={value => update({ [key]: value })} />
    </Field>
  type OptionKey = Exclude<keyof Inputs, 'holidays' | 'makeup'>
  function options<Key extends OptionKey>(key: Key, title: Message, items: [Inputs[Key], ReactNode][], menu = false) {
    const label = translate(title)
    return <Field key={key} label={label} className={`option-field option-${key}`}>
      {compact || menu || language === 'ar'
        ? <Picker label={label} items={items} value={inputs[key]} onChange={value => update({ [key]: value })} />
        : <Segments label={label} items={items} value={inputs[key]} onChange={value => update({ [key]: value })} />}
    </Field>
  }
  const pair = <div className="date-pair">
    {dateField('start')}
    <IconButton className="swap" icon="swap" label={translate('swap')} onClick={() => update({ start: inputs.end, end: inputs.start })} />
    {dateField('end')}
  </div>
  const boundary: Boundary = inputs.includeStart
    ? inputs.includeEnd ? 'both' : 'start'
    : inputs.includeEnd ? 'end' : 'none'
  const boundaryLabel = translate('inclusion')
  const boundaryItems: [Boundary, string][] = [
    ['none', translate('includeNone')],
    ['start', translate('includeStartOnly')],
    ['end', translate('includeEndOnly')],
    ['both', translate('includeBoth')],
  ]
  const include = <Field label={boundaryLabel} className="option-field option-inclusion">
    <Picker label={boundaryLabel} items={boundaryItems} value={boundary}
      onChange={value => update({ includeStart: value === 'start' || value === 'both', includeEnd: value === 'end' || value === 'both' })} />
  </Field>
  const direction = options('direction', 'direction', [[1, `+ ${translate('forward')}`], [-1, `− ${translate('backward')}`]])
  const periods = ['week', 'month', 'quarter', 'year'] as const
  function content() {
    switch (mode) {
      case 'distance': return <>{pair}{include}</>
      case 'calendar': return pair
      case 'properties': return dateField('start')
      case 'countdown': return dateField('end')
      case 'anniversary': return <>{dateField('birthday')}{dateField('end')}</>
      case 'arithmetic': return <>
        {dateField('start')}{direction}{amount('quantity', 'quantity')}
        {options('unit', 'unit', (['day', ...periods] as const).map(unit => [unit, translate(unit)]), !roomy)}
        {!['day', 'week'].includes(inputs.unit) && options('roll', 'endRule', [[false, translate('clip')], [true, translate('roll')]], true)}
        {inputs.unit === 'day' && <div className="shortcuts">
          {[7, 30, 100, 0].map(delta => <Button key={delta} onClick={() =>
            update({ quantity: delta ? Math.min(inputs.quantity + delta, 5000) : 0 })}>
            {delta ? `+${format({ kind: 'days', amount: delta })}` : '0'}
          </Button>)}
        </div>}
      </>
      case 'business': return <>
        {options('businessMode', 'operation', [['shift', translate('change')], ['count', translate('count')]])}
        {inputs.businessMode === 'shift' ? <>{dateField('start')}{direction}{amount('quantity', 'workdays')}</> : <>{pair}{include}</>}
      </>
      case 'deadline': return <>
        {dateField('end')}{amount('quantity', 'lead')}
        {options('lead', 'unit', [['day', translate('total')], ['workday', translate('workdays')], ['week', translate('week')]], !roomy)}
        {amount('reminder', 'reminder', 0, 3650)}
      </>
      case 'repeat': return <>
        {options('recurrence', 'rule', [['next', translate('nextDay')], ['nth', translate('nthDay')], ['cycle', translate('cycle')]], true)}
        {dateField('start')}
        {inputs.recurrence === 'cycle'
          ? amount('frequency', 'frequency', 1, 52)
          : options('weekday', 'weekday', [1, 2, 3, 4, 5, 6, 0].map(index => [index, weekdays[index]]), true)}
        {inputs.recurrence === 'nth' && amount('nth', 'nth', 1, 5)}
        {inputs.recurrence === 'cycle' && amount('occurrence', 'occurrence', 1, 520)}
      </>
      case 'interval': return <>
        {options('intervalMode', 'operation', [['bounds', translate('boundsChoice')], ['compare', translate('compareChoice')]])}
        {inputs.intervalMode === 'bounds' ? <>
          {dateField('start')}{options('period', 'period', periods.map(unit => [unit, translate(unit)]))}
          {inputs.period === 'week' && options('weekStart', 'weekStart', [[1, weekdays[1]], [0, weekdays[0]]])}
        </> : <>
          <div className="date-pair pair-first">{dateField('start', '1 · ')}{dateField('end', '1 · ')}</div>
          <div className="date-pair pair-second">{dateField('otherStart', '2 · ')}{dateField('otherEnd', '2 · ')}</div>
        </>}
      </>
    }
  }
  return <Panel as="section" className={`parameters mode-${mode}`} aria-label={translate('options')}>
    <div className="fields">
      {content()}
      {showExceptions && <div className="exceptions" ref={exceptions.anchor}>
        <Button className="exceptions-toggle" aria-haspopup="dialog"
          aria-label={exceptionCount ? `${translate('holidaySettings')} · ${number(exceptionCount)}` : translate('holidaySettings')}
          feedback="press" {...exceptions.triggerProps} onClick={exceptions.toggle}>
          <Icon name="date" size={17} />
          <span className="exceptions-label">{translate('holidaySettings')}</span>
          <span className="exceptions-short">{translate('exceptions')}</span>
          {exceptionCount > 0 && <span className="exceptions-count">{number(exceptionCount)}</span>}
        </Button>
        {exceptions.open && <Popup className="exceptions-options" id={exceptions.id} role="dialog" aria-label={translate('holidaySettings')}>
          <div className="exceptions-title"><span>{translate('holidaySettings')}</span>
            <IconButton icon="close" label={translate('close')} size={16} feedback="press" onClick={close} /></div>
          <div className="exceptions-fields">{calendarFields}</div>
        </Popup>}
      </div>}
    </div>
    <IconButton className="reset" label={translate('reset')} icon="reset" size={19}
      onClick={() => { if (exceptions.open) exceptions.close(); reset() }} />
  </Panel>
})
