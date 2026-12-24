import { memo, useState } from 'react'
import { motion, useReducedMotion, type TargetAndTransition } from 'motion/react'
import { useLocale } from '../i18n/context'
import { Button } from './controls'

export type CatMood = 'idle' | 'cheer' | 'sleep' | 'play'

const catPoses: Record<CatMood, TargetAndTransition> = {
  idle: { y: [0, -1.2, 0], scale: [1, 1.012, 1], rotate: 0, transition: { duration: 6.4, repeat: Infinity, ease: 'easeInOut' } },
  sleep: { y: [0, -0.8, 0], scale: [1, 1.006, 1], rotate: 1, transition: { duration: 8.5, repeat: Infinity, ease: 'easeInOut' } },
  cheer: { y: [0, -7, 1, 0], scale: [1, 1.045, 0.992, 1], rotate: [0, -3, 1.5, 0], transition: { duration: 0.68, ease: [0.2, 0.8, 0.25, 1], times: [0, 0.32, 0.64, 1] } },
  play: {
    y: [0, -6, -2, 0, -3, 0], scale: [1, 1.055, 0.985, 1.03, 0.995, 1], rotate: [0, -4.5, 3, -2, 1.5, 0],
    transition: { duration: 0.88, ease: [0.2, 0.75, 0.25, 1], times: [0, 0.2, 0.42, 0.62, 0.81, 1] },
  },
}

export function SpaceCat({ mood = 'idle' }: { mood?: CatMood }) {
  return <motion.svg className={`space-cat is-${mood}`} viewBox="0 0 192 119" aria-hidden="true" fill="none"
    initial={false} animate={catPoses[mood]}
    stroke="#202039" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
    <path className="cat-tail" d="M62 98Q37 92 45 73C48 63 36 58 31 67Q16 99 53 105" fill="#ffa853" />
    <path d="m33 76 9 3m-7 7 6 1" stroke="#ef7844" />
    <g transform="rotate(9 110 65)">
      <path d="M135 23 147 7" /><circle className="cat-antenna-light" cx="148" cy="7" r="5" fill="#ffb84c" />
      <path d="M60 103q-5-20 18-30h52q19 6 18 30" fill="#c2cbff" />
      <ellipse cx="106" cy="60" rx="51" ry="46" fill="#c0caff" />
      <ellipse cx="104" cy="56" rx="48" ry="43" fill="#fbfbff" stroke="none" />
      <ellipse cx="105" cy="62" rx="43" ry="36" fill="#343455" />
      <ellipse cx="105" cy="57" rx="37" ry="29" fill="#494c79" stroke="none" />
      <rect x="48" y="49" width="13" height="25" rx="6.5" fill="#ffad4c" />
      <rect x="150" y="48" width="13" height="25" rx="6.5" fill="#ffad4c" />
      <path d="M71 62Q69 32 77 33q4-1 17 11 9-3 20 0 12-16 18-12 5 3 6 27 10 21-11 30-21 10-42 1-22-8-14-28Z" fill="#fff3de" />
      <path d="M73 59q-1-25 5-24 4 0 15 11Q91 58 73 59Zm43-13q11-14 15-12 4 3 5 23-12 1-20-11Z" fill="#ffb458" stroke="none" />
      <path d="m77 49 1-9 7 7m40-1 5-7 2 11" fill="#ff977d" stroke="none" />
      <path d="M99 45v6m8-6v6" stroke="#ffa34e" strokeWidth="4" />
      <path d="M87 65v4m34-4v4" strokeWidth="5.4" className="eyes" />
      <path d="M96 73q4 6 8-1 4 7 8 1m-10-4h4l-2 2Z" strokeWidth="2.8" />
      <path d="M79 74h6m38 0h6" stroke="#ff9f8a" strokeWidth="4" />
      <path d="M72 28q12-11 29-10" stroke="#fff" strokeWidth="4" />
    </g>
    <path d="M73 95q0-15 13-14 11 1 10 15t-12 14q-12 0-11-15Zm45 0q1-13 13-12 12 1 10 15t-14 13q-11-1-9-16Z" fill="#fff1d9" />
    <path d="M81 104v4m7-4v4m38-3v4m7-5v4" strokeWidth="2.5" />
    <path d="M15 39q10-2 11-13 3 11 12 12-9 2-11 12-2-9-12-11Zm150-11q8 0 9-10 1 10 9 10-8 1-9 10-1-9-9-10Z"
      fill="#ffcd69" stroke="#ffcd69" strokeWidth="2" />
    <path d="m169 67 8-3m-6 14 9 1M48 33l-5-8" stroke="var(--blue)" />
    <g className="cat-joy" strokeWidth="1.6" strokeLinejoin="round">
      <path className="cat-heart" d="M43 34c-7-5-10 1-5 6l5 5 5-5c5-5 2-11-5-6Z" fill="#ff8e9d" />
      <path className="cat-heart" d="M64 16c-4-3-6 .5-3 3.5l3 3 3-3c3-3 1-6.5-3-3.5Z" fill="#ffc15a" />
      <path className="cat-joy-spark" d="M25 64q1 5 6 6-5 1-6 6-1-5-6-6 5-1 6-6Z" fill="#ffd66b" stroke="#ffd66b" />
    </g>
    <g className="cat-zzz" stroke="none" fill="var(--blue)" fontFamily="var(--round)" fontWeight="800">
      <text x="155" y="43" fontSize="11">z</text><text x="167" y="30" fontSize="14">z</text><text x="179" y="17" fontSize="17">Z</text>
    </g>
  </motion.svg>
}

export function Planet() {
  const { translate } = useLocale()
  const reduced = useReducedMotion()
  const [boops, setBoops] = useState(0)
  const pose: TargetAndTransition = boops > 0 && !reduced
    ? {
        rotate: [0, -9, 8, -4, 1.5, 0], scale: [1, 1.065, 0.98, 1.035, 0.995, 1], y: [0, -4, 1, -1.5, 0, 0],
        transition: { duration: 0.78, ease: [0.2, 0.75, 0.25, 1], times: [0, 0.2, 0.4, 0.6, 0.8, 1] },
      }
    : { rotate: 0, scale: 1, y: 0 }
  return <Button className="planet-button" feedback="press" aria-label={translate('boopPlanet')} onClick={() => setBoops(count => count + 1)}>
    <motion.span className="planet-stage" key={boops} initial={false} animate={pose}>
      <svg className="planet" viewBox="0 0 230 150" fill="none" aria-hidden="true">
        <path d="M-9 104Q12 59 89 72t98-24Q193 16 226 10" stroke="var(--orbit)" opacity=".42" strokeWidth="1.6" strokeDasharray="3 7" />
        <g transform="rotate(-24 106 83)" strokeLinejoin="round" strokeLinecap="round">
          <ellipse cx="106" cy="83" rx="68" ry="16" stroke="#272643" strokeWidth="11.5" />
          <ellipse cx="106" cy="83" rx="68" ry="16" stroke="#7a6dd4" strokeWidth="6.5" />
          <circle cx="106" cy="83" r="42" fill="#7168cb" stroke="#272643" strokeWidth="3" />
          <circle cx="103" cy="78" r="37" fill="#9385e5" />
          <path d="M76 54q25 9 59-1m-66 14q33 10 77-1m-71 42q29 7 60-1" stroke="#c3b6ff" strokeWidth="5.5" opacity=".58" />
          <path d="M38 83c0 21 136 21 136 0" stroke="#272643" strokeWidth="11" />
          <path d="M38 83c0 21 136 21 136 0" stroke="#b9a8ff" strokeWidth="6.5" />
          <path d="M39 80c3 20 132 20 134 0" stroke="#e7dcff" strokeWidth="2.4" />
        </g>
        <path d="M44 27q2 10 11 11-9 1-11 11-2-10-10-11 8-1 10-11Zm126 71q2 8 9 9-7 1-9 9-1-8-9-9 8-1 9-9Z" fill="#ffcb68" stroke="#272643" strokeWidth="1.8" strokeLinejoin="round" />
        <circle cx="68" cy="26" r="3" fill="#9caeff" /><circle cx="193" cy="89" r="3.2" fill="#f39b87" />
      </svg>
    </motion.span>
  </Button>
}

export const Stars = memo(function Stars() {
  return <div className="stars" aria-hidden="true">
    {Array.from({ length: 54 }, (_, index) =>
      <i key={index} style={{
        left: `${(index * 37.2 + 1) % 99}%`, top: `${(index * index * 7.3 + 3) % 99}%`,
        animationDelay: `${-((index * 1.37) % 9).toFixed(2)}s`, animationDuration: `${7.4 + (index % 5) * 0.85}s`,
      }} />)}
  </div>
})
