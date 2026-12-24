import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { motion, useReducedMotion, type Transition } from 'motion/react'

export const springs = {
  tactile: { type: 'spring', stiffness: 460, damping: 36, mass: 0.6 },
  indicator: { type: 'spring', stiffness: 460, damping: 40, mass: 0.7 },
  panel: { type: 'spring', stiffness: 360, damping: 34, mass: 0.65 },
  rotary: { type: 'spring', stiffness: 340, damping: 32, mass: 0.72 },
  icon: { type: 'spring', stiffness: 420, damping: 26, mass: 0.52 },
} satisfies Record<string, Transition>

const sparkColors = ['var(--gold)', 'var(--blue)', 'var(--purple)', '#ff8c7d']
const sparkDirections = [
  [-26, -29], [3, -37], [30, -23], [36, 6], [16, 31], [-18, 27], [-36, 5],
]

interface Burst {
  id: number
  x: number
  y: number
}

const InteractionContext = createContext({ burst: (_x: number, _y: number) => {} })
export const useInteraction = () => useContext(InteractionContext)

function ClickBurst({ burst, remove }: { burst: Burst, remove: (id: number) => void }) {
  return <motion.div className="click-burst" style={{ x: burst.x, y: burst.y }}
    initial="rest" animate="pop" variants={{
      rest: { opacity: 1 },
      pop: { opacity: 1, transition: { staggerChildren: 0.012 } },
    }} onAnimationComplete={definition => { if (definition === 'pop') remove(burst.id) }}>
    {sparkDirections.map(([x, y], index) => <motion.i key={index} className={`click-spark ${index % 3 === 0 ? 'star' : ''}`}
      style={{ backgroundColor: sparkColors[(index + burst.id) % sparkColors.length] }}
      variants={{
        rest: { x: 0, y: 0, scale: 0.2, opacity: 0.9, rotate: 0 },
        pop: { x: [0, x, x * 1.08], y: [0, y, y + 4], scale: [0.35, 1, 0.45], opacity: [1, 1, 0], rotate: x > 0 ? 60 : -55,
          transition: { duration: 0.44 + (index % 3) * 0.045, ease: [0.18, 0.7, 0.3, 1] } },
      }} />)}
  </motion.div>
}

export function InteractionProvider({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion()
  const sequence = useRef(0)
  const [bursts, setBursts] = useState<Burst[]>([])
  const remove = useCallback((id: number) => setBursts(previous => previous.filter(burst => burst.id !== id)), [])
  const burst = useCallback((x: number, y: number) => {
    if (reduced || !Number.isFinite(x) || !Number.isFinite(y)) return
    const id = sequence.current++
    setBursts(previous => [...previous.slice(-5), { id, x, y }])
  }, [reduced])
  const interaction = useMemo(() => ({ burst }), [burst])
  return <InteractionContext.Provider value={interaction}>
    {children}
    <div className="click-sparks" aria-hidden="true">
      {bursts.map(item => <ClickBurst key={item.id} burst={item} remove={remove} />)}
    </div>
  </InteractionContext.Provider>
}
