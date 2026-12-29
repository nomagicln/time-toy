import { useEffect, useId, useRef, useState, type ComponentPropsWithRef, type ReactNode } from 'react'
import { LayoutGroup, motion, useReducedMotion, type HTMLMotionProps } from 'motion/react'
import { ArrowLeftRight, Bell, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp,
  CircleDotDashed, Copy, Globe2, Grip, Hand, Menu, Minus, Moon, Plus, RotateCcw, Sun,
  X, ChevronsLeft, ChevronsRight, type LucideProps } from 'lucide-react'
import { clamp } from '../time/calendar'
import { useLocale } from '../i18n/context'
import { haptic, type HapticFeedback } from './haptics'
import { springs, useInteraction } from './motion'

const icons = {
  swap: ArrowLeftRight, date: CalendarDays, check: Check, down: ChevronDown, left: ChevronLeft,
  right: ChevronRight, up: ChevronUp, wheel: CircleDotDashed, copy: Copy, language: Globe2, tape: Grip,
  hand: Hand, menu: Menu, minus: Minus, dark: Moon, plus: Plus, reset: RotateCcw, light: Sun,
  close: X, first: ChevronsLeft, last: ChevronsRight, bell: Bell,
}
type IconName = keyof typeof icons

export function Icon({ name, size = 18, ...props }: LucideProps & { name: IconName }) {
  const Shape = icons[name]
  return <Shape size={size} strokeWidth={2.1} aria-hidden="true" {...props} />
}

type ButtonProps = Omit<ComponentPropsWithRef<typeof motion.button>, 'ref' | 'onPointerMove' | 'onPointerDown' | 'onPointerLeave'>
  & Pick<HTMLMotionProps<'button'>, 'onPointerMove' | 'onPointerDown' | 'onPointerLeave'>
  & { ref?: ComponentPropsWithRef<'button'>['ref'], feedback?: 'lift' | 'press' | 'none', haptic?: HapticFeedback }

export function Button({ className = '', feedback = 'lift', haptic: hapticFeedback = 'tap', disabled, onPointerDown, onPointerMove, onPointerLeave, ...props }: ButtonProps) {
  const { burst } = useInteraction()
  const reduced = useReducedMotion()
  const pendingTouch = useRef<number | null>(null)
  const hover = feedback === 'lift' && !disabled && !reduced ? { y: -1, scale: 1.015 } : undefined
  const tap = reduced || feedback === 'none' ? undefined : feedback === 'lift' ? { y: 0.3, scale: 0.97 } : { scale: 0.975 }
  return <motion.button type="button" className={`button ${className}`} disabled={disabled} {...props}
    data-feedback={feedback} whileHover={hover} whileTap={tap} transition={springs.tactile}
    onPointerDown={event => {
      onPointerDown?.(event)
      if (event.defaultPrevented || disabled || event.button !== 0) return
      if (event.pointerType === 'touch' && event.isPrimary) {
        pendingTouch.current = haptic(hapticFeedback, event.nativeEvent) === 'deferred' ? event.pointerId : null
      }
      if (feedback !== 'none') burst(event.clientX, event.clientY)
    }}
    onPointerUp={event => {
      props.onPointerUp?.(event)
      if (pendingTouch.current !== event.pointerId) return
      pendingTouch.current = null
      if (!disabled && !event.defaultPrevented) haptic(hapticFeedback, event.nativeEvent)
    }}
    onPointerCancel={event => {
      if (pendingTouch.current === event.pointerId) pendingTouch.current = null
      props.onPointerCancel?.(event)
    }}
    onLostPointerCapture={event => {
      if (pendingTouch.current === event.pointerId) pendingTouch.current = null
      props.onLostPointerCapture?.(event)
    }}
    onPointerMove={event => {
      onPointerMove?.(event)
      if (event.pointerType !== 'mouse') return
      const bounds = event.currentTarget.getBoundingClientRect()
      event.currentTarget.style.setProperty('--glint-x', `${(event.clientX - bounds.left) / bounds.width * 100}%`)
      event.currentTarget.style.setProperty('--glint-y', `${(event.clientY - bounds.top) / bounds.height * 100}%`)
    }}
    onPointerLeave={event => {
      onPointerLeave?.(event)
      if (event.pointerType === 'mouse') {
        event.currentTarget.style.setProperty('--glint-x', '50%')
        event.currentTarget.style.setProperty('--glint-y', '50%')
      }
    }} />
}

export function IconButton({ icon, label, size, className = '', onPointerEnter, children, ...props }: ButtonProps & {
  icon?: IconName, label: string, size?: number
}) {
  return <Button className={`icon-button ${className}`} aria-label={label} data-tip={label} {...props}
    onPointerEnter={event => {
      onPointerEnter?.(event)
      if (event.pointerType !== 'mouse') return
      const button = event.currentTarget
      const rect = button.getBoundingClientRect()
      const center = rect.left + rect.width / 2
      button.dataset.tipAlign = center < 86 ? 'left' : center > document.documentElement.clientWidth - 86 ? 'right' : 'center'
    }}>
    {children ?? (icon && <Icon name={icon} size={size} />)}
  </Button>
}

export function Panel({ as: Surface = 'div', className, children, interactive = false, ...props }: {
  as?: 'div' | 'section', className: string, children: ReactNode, 'aria-label'?: string, interactive?: boolean
}) {
  if (interactive) return <motion.div className={`${className} panel`} whileHover={{ y: -2.5 }} transition={springs.panel} {...props}>{children}</motion.div>
  return <Surface className={`${className} panel`} {...props}>{children}</Surface>
}

export function Popup({ className, ...props }: ComponentPropsWithRef<typeof motion.div>) {
  return <motion.div className={`popup ${className}`} initial={{ opacity: 0, y: -6, scale: 0.975 }}
    animate={{ opacity: 1, y: 0, scale: 1 }} transition={springs.panel} {...props} />
}

export function Dot({ tone }: { tone: 'blue' | 'gold' | 'between' | 'rest' }) {
  return <span aria-hidden="true" className={`dot ${tone}`} />
}

export function Field({ label, children, tone, className = '' }: {
  label: string, children: ReactNode, tone?: 'blue' | 'gold', className?: string
}) {
  return <div className={`field ${className}`}>
    <span className="field-label">{tone && <Dot tone={tone} />}{label}</span>
    {children}
  </div>
}

export function Segments<Option extends string | number | boolean>({ label, items, value, onChange, className = '' }: {
  label: string, items: readonly (readonly [Option, ReactNode])[], value: Option, onChange: (value: Option) => void, className?: string
}) {
  const id = useId()
  return <LayoutGroup id={`segments-${id}`}>
    <div role="group" aria-label={label} className={`segments ${className}`}>
      {items.map(([option, content]) => {
        const active = option === value
        return <Button key={String(option)} feedback="press" aria-pressed={active}
          onClick={() => onChange(option)}>
          {active && <motion.span layoutId="active" className="motion-pill segment-pill" transition={springs.indicator} />}
          <span>{content}</span>
        </Button>
      })}
    </div>
  </LayoutGroup>
}

export function NumberField({ label, value, min = 0, max = 5000, onChange }: {
  label: string, value: number, min?: number, max?: number, onChange: (value: number) => void
}) {
  const { translate } = useLocale()
  const [draft, setDraft] = useState<string | null>(null)
  const change = (next: number) => {
    setDraft(null)
    onChange(clamp(next, min, max))
  }
  return <div className="number-control control">
    <IconButton icon="minus" size={16} feedback="press" label={`${translate('decrease')} · ${label}`} disabled={value <= min} onClick={() => change(value - 1)} />
    <input type="text" inputMode="numeric" role="spinbutton" aria-label={label} value={draft ?? String(value)}
      aria-valuenow={value} aria-valuemin={min} aria-valuemax={max}
      onFocus={event => event.currentTarget.select()}
      onChange={event => {
        const raw = event.target.value
        if (!/^\d*$/.test(raw)) return
        if (!raw || Number(raw) < min) setDraft(raw)
        else change(Number(raw))
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={event => {
        if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
          event.preventDefault()
          change(value + (event.key === 'ArrowUp' ? 1 : -1))
        }
        if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur()
      }} />
    <IconButton icon="plus" size={16} feedback="press" label={`${translate('increase')} · ${label}`} disabled={value >= max} onClick={() => change(value + 1)} />
  </div>
}

export function Picker<Option extends string | number | boolean>({ label, items, value, onChange }: {
  label: string, items: readonly (readonly [Option, ReactNode])[], value: Option, onChange: (value: Option) => void
}) {
  const { anchor, open, toggle, close, id, triggerProps } = usePopup()
  const current = items.find(([option]) => Object.is(option, value))?.[1]
  return <div className="picker" ref={anchor}>
    <Button className="control picker-toggle" feedback="press" aria-label={label} onClick={toggle} {...triggerProps}>
      <span className="picker-value">{current}</span><Icon name="down" size={15} />
    </Button>
    {open && <Popup className="picker-options" id={id} role="listbox" aria-label={label}>
      {items.map(([option, content]) => <Button key={String(option)} role="option" feedback="press" aria-selected={Object.is(option, value)}
        onClick={() => { onChange(option); close() }}>
        <span>{content}</span>{Object.is(option, value) && <Icon name="check" size={16} />}
      </Button>)}
    </Popup>}
  </div>
}

export function usePopup() {
  const [open, setOpen] = useState(false)
  const anchor = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()
  function close() {
    setOpen(false)
    trigger.current?.focus({ preventScroll: true })
  }
  useEffect(() => {
    if (!open) return
    const dismiss = (event: Event) => {
      if (!anchor.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('focusin', dismiss)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('focusin', dismiss)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  return { anchor, open, close, id, toggle: () => setOpen(value => !value), triggerProps: {
    ref: trigger, 'aria-expanded': open, 'aria-controls': open ? id : undefined,
  } }
}
