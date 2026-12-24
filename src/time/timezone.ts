const formatters = new Map<string, Intl.DateTimeFormat>()

function formatterFor(timeZone: string) {
  let formatter = formatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone, calendar: 'gregory', numberingSystem: 'latn',
      year: 'numeric', month: 'numeric', day: 'numeric',
    })
    formatters.set(timeZone, formatter)
  }
  return formatter
}

export function resolveTimeZone(zone: string | undefined) {
  try {
    if (zone) {
      formatterFor(zone)
      return zone
    }
  } catch {}
  return 'UTC'
}

export function datePartsInZone(instant: Date, timeZone: string) {
  const parts = formatterFor(timeZone).formatToParts(instant)
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find(part => part.type === type)?.value)
  return { year: value('year'), month: value('month'), day: value('day') }
}
