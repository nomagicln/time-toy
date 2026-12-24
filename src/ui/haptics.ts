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

export function haptic(kind: HapticFeedback = 'tap') {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return false
  if (!window.matchMedia('(pointer: coarse)').matches) return false
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  const now = performance.now()
  if (now - (lastPulse.get(kind) ?? -Infinity) < spacing[kind]) return false
  try {
    if (!navigator.vibrate(patterns[kind])) return false
    lastPulse.set(kind, now)
    return true
  } catch {
    return false
  }
}
