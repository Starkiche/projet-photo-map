// Mise en forme des chiffres des pages admin.
export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined) return '—'
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2).replace('.', ',')} Go`
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1).replace('.', ',')} Mo`
  return `${Math.round(bytes / 1024)} Ko`
}

export function formatNumber(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—'
  return n.toLocaleString('fr-FR')
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (h >= 24) return `${Math.floor(h / 24)} j ${h % 24} h`
  if (h > 0) return `${h} h ${m} min`
  return `${m} min`
}

// Niveau d'usage d'une ressource : sous 60 % tout va bien, 60–85 % à surveiller, au-delà critique.
export type UsageLevel = 'ok' | 'watch' | 'critical'
export const usageLevel = (percent: number): UsageLevel => (percent >= 85 ? 'critical' : percent >= 60 ? 'watch' : 'ok')
export const USAGE_COLORS: Record<UsageLevel, string> = { ok: 'success', watch: 'warning', critical: 'error' }
export const USAGE_LABELS: Record<UsageLevel, string> = { ok: 'OK', watch: 'À surveiller', critical: 'Critique' }
