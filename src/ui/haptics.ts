export type HapticFeedback = 'tap' | 'select' | 'tick' | 'success'

const patterns: Record<HapticFeedback, number | number[]> = {
  tap: 8,
  select: 14,
  tick: 4,
  success: [12, 26, 16],
}

const spacing: Record<HapticFeedback, number> = {
  tap: 24,
  select: 35,
  tick: 70,
  success: 0,
}

const lastPulse = new Map<HapticFeedback, number>()

export function haptic(kind: HapticFeedback, event: PointerEvent | MouseEvent): 'sent' | 'deferred' | 'skipped' {
  // A touch-generated click can be a PointerEvent with isPrimary=false.
  if (!event.isTrusted || !('pointerType' in event) || event.pointerType !== 'touch') return 'skipped'
  if (event.type !== 'click' && !event.isPrimary) return 'skipped'
  if (typeof window === 'undefined' || typeof navigator.vibrate !== 'function') return 'skipped'
  try {
    if (!window.matchMedia('(pointer: coarse)').matches ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 'skipped'
    // On a fresh page the first touch only activates vibration on pointerup.
    if (navigator.userActivation?.hasBeenActive === false) {
      return event.type === 'pointerdown' || event.type === 'pointermove' ? 'deferred' : 'skipped'
    }
    const now = performance.now()
    if (now - (lastPulse.get(kind) ?? -Infinity) < spacing[kind]) return 'skipped'
    if (!navigator.vibrate(patterns[kind])) return 'skipped'
    lastPulse.set(kind, now)
    return 'sent'
  } catch {
    return 'skipped'
  }
}
