import { flushSync } from 'react-dom'

export type PageTransition = 'theme' | 'language'
interface DocumentTransition {
  finished: Promise<void>
  ready: Promise<void>
}
let running: Promise<void> | null = null

export function canAnimatePage() {
  const start = (document as unknown as { startViewTransition?: unknown }).startViewTransition
  return typeof start === 'function'
    && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function transitionPage(kind: PageTransition, update: () => void, origin?: { x: number, y: number }) {
  const root = document.documentElement
  const start = (document as unknown as { startViewTransition?: (update: () => void | Promise<void>) => DocumentTransition }).startViewTransition
  if (!start || !canAnimatePage() || running) {
    update()
    return
  }
  if (origin) {
    root.style.setProperty('--vt-x', `${origin.x}px`)
    root.style.setProperty('--vt-y', `${origin.y}px`)
    root.style.setProperty('--vt-radius', `${Math.ceil(Math.hypot(Math.max(origin.x, innerWidth - origin.x), Math.max(origin.y, innerHeight - origin.y)))}px`)
  }
  root.dataset.transition = kind
  try {
    const transition = start.call(document, () => {
      flushSync(update)
    })
    transition.ready.catch(() => undefined)
    running = transition.finished.then(() => undefined, () => undefined).finally(() => {
      if (root.dataset.transition === kind) delete root.dataset.transition
      root.style.removeProperty('--vt-x')
      root.style.removeProperty('--vt-y')
      root.style.removeProperty('--vt-radius')
      running = null
    })
  } catch {
    delete root.dataset.transition
    running = null
    update()
  }
}
