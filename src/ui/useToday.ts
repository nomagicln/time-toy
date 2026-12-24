import { createContext, useContext, useEffect, useState } from 'react'
import { localDay, millisecondsUntilNextDay } from '../time/calendar'
import { resolveTimeZone } from '../time/timezone'

function detectTimeZone() {
  try {
    return resolveTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone)
  } catch {
    return 'UTC'
  }
}

export const TodayContext = createContext<number | null>(null)

export function useToday() {
  const today = useContext(TodayContext)
  if (today === null) throw new Error('Missing TodayContext')
  return today
}

export function useBrowserDay() {
  const [today, setToday] = useState(() => localDay(new Date(), detectTimeZone()))
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const refresh = () => {
      clearTimeout(timer)
      const now = new Date()
      const timeZone = detectTimeZone()
      document.documentElement.dataset.timezone = timeZone
      setToday(localDay(now, timeZone))
      timer = setTimeout(refresh, millisecondsUntilNextDay(now, timeZone) + 50)
    }
    refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener('pageshow', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('pageshow', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return today
}
