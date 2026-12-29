import { useLocale } from '../i18n/context'
import type { Report } from '../time/calculate'
import { SpringNumber } from '../ui/SpringNumber'

const wideGlyph = /[\u2E80-\u30FF\u3400-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF]/u

export function ReadoutValue({ result }: { result: Report['result'] }) {
  const { language, number, display, durationParts, periodParts } = useLocale()
  if (result.kind === 'duration' || result.kind === 'period') {
    const period = result.kind === 'period'
    const parts = period ? periodParts(result.amount) : durationParts(result.amount)
    const digits = parts.reduce((total, part) => total + part.quantity.length, 0)
    return <strong className={`main-value compound ${result.kind}`} data-columns={parts.length} data-long={digits > 5 || undefined}>
      <span className="sr-only">{parts.map(part => part.text).join(period ? ' – ' : ' ')}</span>
      {parts.map(({ quantity, unit }, index) => <span key={index} aria-hidden="true">
        <b>{quantity}</b><small>{unit}</small>
      </span>)}
    </strong>
  }

  const { main, sub } = display(result)
  const visualWidth = Array.from(main).reduce((width, character) => width + (wideGlyph.test(character) ? 1.6 : 1), 0)
  const size = visualWidth <= 3 ? 'huge' : visualWidth <= 5 ? 'large' : visualWidth <= 9 ? 'medium' : 'small'
  return <>
    <strong className={`main-value ${size}${wideGlyph.test(main) ? ' cjk' : ''}`}>
      {result.kind === 'days' ? <SpringNumber value={result.amount} format={number} language={language} /> : main}
    </strong>
    {sub && <span className={`value-unit ${sub.length > 6 ? 'long' : ''}`}>{sub}</span>}
  </>
}
