import type { Mode } from '../time/model'

type Design = Mode | 'rest' | 'weeks' | 'star'

function CalendarArt({ kind }: { kind: 'weeks' | 'distance' | 'calendar' }) {
  const color = kind === 'distance' ? '#77c9ff' : kind === 'weeks' ? '#ac97ff' : '#ff899b'
  return <>
    <rect x="3.5" y="6.5" width="25" height="22" rx="5" fill="#fff3d8" />
    <path d="M3.5 14v-3q0-4.5 5-4.5h15q5 0 5 4.5v3Z" fill={color} />
    <path d="M10 4v5m12-5v5" strokeWidth="3.3" />
    {kind === 'distance' ? <path d="m11 18-3 3.5 3 3.5m10-7 3 3.5-3 3.5M9 21.5h14" strokeWidth="2.3" />
      : kind === 'weeks' ? <path d="M12 18h8l-5 7" strokeWidth="2.8" />
      : <path d="M10 19h.3m5.7 0h.3m5.7 0h.3M10 24h.3m5.7 0h.3" strokeWidth="3" />}
  </>
}

function illustration(kind: Design) {
  switch (kind) {
    case 'weeks':
    case 'distance':
    case 'calendar': return <CalendarArt kind={kind} />
    case 'properties': return <>
      <path d="m20 20 8 8" strokeWidth="7" /><path d="m20 20 8 8" stroke="#ad90ff" strokeWidth="3.5" />
      <circle cx="13.5" cy="13.5" r="10.8" fill="#72beff" /><circle cx="13.5" cy="13.5" r="7.5" fill="#d1efff" stroke="none" />
      <path d="M8.5 13q.8-4 5-5" stroke="white" strokeWidth="2.8" /><path d="M13.5 10v4l3 2" />
    </>
    case 'interval': return <>
      <rect x="2" y="7" width="18" height="18" rx="7" fill="#b09bff" transform="rotate(-10 11 16)" />
      <rect x="12" y="7" width="18" height="18" rx="7" fill="#83dbfa" transform="rotate(10 21 16)" />
      <path d="M14 9q7 6 3 15-8-5-3-15Z" fill="#ebdeff" /><path d="M7 14q0-2 2-3m13 0 2 1" stroke="white" />
    </>
    case 'arithmetic': return <>
      <rect x="4" y="2.5" width="24" height="27" rx="5.5" fill="#85dabc" />
      <rect x="7.6" y="6.5" width="16.8" height="6.5" rx="2.2" fill="#e9fff2" />
      <path d="M8 19h6m-3-3v6m7-3h5M9 25h4m5 0h5" strokeWidth="2.4" />
    </>
    case 'business': return <>
      <path d="M11 9V6q0-2 2-2h6q2 0 2 2v3" strokeWidth="3" />
      <rect x="2.5" y="8.5" width="27" height="20" rx="4.5" fill="#f58a53" />
      <path d="M2.5 16v-3q0-4.5 4.5-4.5h18q4.5 0 4.5 4.5v3q-12 6-27 0" fill="#ffbf69" />
      <path d="M7 13h5" stroke="#fff1bd" /><rect x="13" y="16" width="6" height="6" rx="1.5" fill="#ffed9a" />
    </>
    case 'deadline': return <>
      <path d="M7 28V4" strokeWidth="3.5" /><path d="M7 7Q12 1 19 5t10 0l-2 14q-4 3-9 0t-11 2Z" fill="#ff7c89" />
      <path d="M11 9q3-2 6-1" stroke="#ffd4bc" /><path d="M4 29h8" />
    </>
    case 'repeat': return <>
      <path d="M3 16a13 13 0 0 1 21.5-9.4l2.2-2.2 2 10.1-10.5-1.8 2.5-2.4A8.1 8.1 0 0 0 8 17Z" fill="#65dbe5" />
      <path d="M29 16A13 13 0 0 1 7.5 25l-2.2 2.5-2-10 10.4 1.9-2.4 2.4A8 8 0 0 0 24 15Z" fill="#a5a2ff" />
    </>
    case 'countdown': return <>
      <path d="M7 6q0 6 7 10-7 4-7 10h18q0-6-7-10 7-4 7-10Z" fill="#cdefff" />
      <path d="m11 11 5 5 5-5Zm-2 15 7-6 7 6Z" stroke="none" fill="#ffaf52" />
      <path d="M6 3h20q3 2 0 4H6Q3 5 6 3Zm0 22h20q3 2 0 4H6q-3-2 0-4Z" fill="#ffbe62" />
    </>
    case 'anniversary': return <>
      <path d="M5 15h22v13H5Z" fill="#ffd597" />
      <path d="M4 19v-4q0-3 4-3h16q4 0 4 3v4q-3 5-6 0-3 5-6 0-3 5-6 0-3 5-6 0Z" fill="#ff99b0" />
      <path d="M16 12V8" strokeWidth="3" /><path d="M16 2q-6 6 0 6 6 0 0-6Z" fill="#ffb347" /><path d="M3 28h26" />
    </>
    case 'rest': return <>
      <path d="M19 3A13 13 0 1 0 29 21Q11 23 19 3Z" fill="#a69afa" />
      <path d="M7 18q-1-4 2-7" stroke="#dedaff" /><path d="M25 6q0 5 5 5-5 0-5 5 0-5-5-5 5 0 5-5Z" fill="#ffd66a" stroke="#ffd66a" />
    </>
    case 'star': return <path d="M14 4q2-4 4 0l3 6 7 1q4 1 1 4l-5 5 1 7q0 4-4 2l-5-3-6 3q-4 2-3-3l1-6-5-5q-3-3 1-4l7-1Z" fill="#ffcc5d" />
  }
}

export function Sticker({ kind, size = 26 }: { kind: Design, size?: number }) {
  return <svg className="sticker" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true"
    fill="none" stroke="#19192e" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    {illustration(kind)}
  </svg>
}
