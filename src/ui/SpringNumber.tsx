import { useLayoutEffect, useRef } from 'react'
import { useMotionValueEvent, useReducedMotion, useSpring } from 'motion/react'

export function SpringNumber({ value, format, language }: {
  value: number
  format: (value: number) => string
  language: string
}) {
  const reduced = useReducedMotion()
  const spring = useSpring(value, { stiffness: 330, damping: 34, mass: 0.65 })
  const output = useRef<HTMLSpanElement>(null)
  const formatter = useRef(format)
  formatter.current = format
  useLayoutEffect(() => {
    if (output.current) output.current.textContent = formatter.current(Math.round(spring.get()))
  }, [language, spring])
  useLayoutEffect(() => {
    if (reduced) spring.jump(value)
    else spring.set(value)
  }, [reduced, spring, value])
  useMotionValueEvent(spring, 'change', latest => {
    if (output.current) output.current.textContent = formatter.current(Math.round(latest))
  })
  return <span ref={output} />
}
