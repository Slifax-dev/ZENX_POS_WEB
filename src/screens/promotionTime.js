export function inputTime(value) {
  const match = String(value || '')
    .trim()
    .match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i)
  if (!match) return ''
  const [, hours, minutes, period] = match
  const hour = period
    ? (Number(hours) % 12) + (period.toUpperCase() === 'PM' ? 12 : 0)
    : Number(hours)
  return String(hour).padStart(2, '0') + ':' + minutes
}

export function apiTime(value) {
  const [hours, minutes] = value.split(':')
  return (
    String(Number(hours) % 12 || 12).padStart(2, '0') +
    ':' +
    minutes +
    (Number(hours) >= 12 ? ' PM' : ' AM')
  )
}
