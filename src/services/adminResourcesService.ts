// Page admin « Ressources & limites » (backend/src/routes/adminResources.ts).
const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

// Fichiers comptés chez aucun utilisateur (backend/src/lib/storageUsage.ts).
export type UnassignedStorageCategory = 'thumbs' | 'challenges' | 'places' | 'orphans' | 'profiles' | 'trips' | 'site' | 'other'

export interface AdminResources {
  checkedAt: string
  limits: {
    r2: { storageBytes: number; classAPerMonth: number; classBPerMonth: number; pricingUrl: string; dashboardUrl: string }
    neon: { storageBytes: number; pricingUrl: string; dashboardUrl: string }
    render: { ramBytes: number; instanceHoursPerMonth: number; sleepAfterMinutes: number; pricingUrl: string; dashboardUrl: string }
    resend: { emailsPerMonth: number; emailsPerDay: number; pricingUrl: string; dashboardUrl: string }
    pages: { buildsPerMonth: number; pricingUrl: string; dashboardUrl: string }
  }
  r2: { objectCount: number | null; payloadSizeBytes: number | null; classARequests: number; classBRequests: number } | null
  cfConfigured: boolean
  // Builds Cloudflare Pages du mois (null : API non configurée ou inaccessible).
  pages: {
    configured: boolean
    project: string | null
    buildsThisMonth: number | null
    directUploadsThisMonth: number | null
    lastDeploymentAt: string | null
    error?: string
  }
  neon: { dbSizeBytes: number; tables: { name: string; sizeBytes: number }[] }
  render: { rssBytes: number; heapUsedBytes: number; uptimeSeconds: number; nodeVersion: string }
  resend: { configured: boolean; sentThisMonth: number; sentLast24h: number }
  app: {
    userCount: number
    photoCount: number
    photosMb: number
    freeQuotaMb: number
    premiumQuotaMb: number
    // Répartition de tout le bucket R2 (null : mesure impossible) : totalBytes = usersBytes + unassigned.
    storage: {
      measuredAt: string
      totalBytes: number
      fileCount: number
      usersBytes: number
      unassigned: { category: UnassignedStorageCategory; bytes: number; files: number }[]
    } | null
    users: { username: string; displayName?: string; avatarUrl?: string; usedMb: number; quotaMb: number; photoCount: number }[]
  }
}

export const getAdminResources = async (): Promise<AdminResources> => {
  const token = localStorage.getItem('authToken')
  const res = await fetch(`${API_BASE_URL}/admin/resources`, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) throw new Error('Failed to load resources')
  return res.json()
}

// Ressource la plus utilisée (en %) parmi les limites mesurées : pour l'alerte de la vue d'ensemble.
export const worstUsagePercent = (r: AdminResources): number => {
  const values = [
    r.r2?.payloadSizeBytes != null ? r.r2.payloadSizeBytes / r.limits.r2.storageBytes : 0,
    r.r2 ? r.r2.classARequests / r.limits.r2.classAPerMonth : 0,
    r.r2 ? r.r2.classBRequests / r.limits.r2.classBPerMonth : 0,
    r.neon.dbSizeBytes / r.limits.neon.storageBytes,
    r.render.rssBytes / r.limits.render.ramBytes,
    r.resend.sentThisMonth / r.limits.resend.emailsPerMonth,
    r.resend.sentLast24h / r.limits.resend.emailsPerDay,
    (r.pages.buildsThisMonth ?? 0) / r.limits.pages.buildsPerMonth
  ]
  return Math.min(100, Math.max(...values) * 100)
}
