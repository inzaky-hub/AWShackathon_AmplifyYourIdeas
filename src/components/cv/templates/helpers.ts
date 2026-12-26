export function escapeText(text?: string): string {
  if (!text) return ''
  return text.replace(/[*_[\]#`]/g, c => `\\${c}`)
}

export function formatDateRange(start?: string, end?: string): string {
  if (!start) return ''
  const months = ['Jan', 'Fev', 'Mar', 'Avr', 'Mai', 'Jun', 'Jul', 'Aou', 'Sep', 'Oct', 'Nov', 'Dec']
  const fmt = (d: string) => {
    const parts = d.split('-')
    if (parts.length >= 2) return `${months[parseInt(parts[1], 10) - 1]} ${parts[0]}`
    return d
  }
  if (!end || end === 'Present') return `${fmt(start)} - Present`
  return `${fmt(start)} - ${fmt(end)}`
}
