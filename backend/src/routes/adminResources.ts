// Page admin « Ressources & limites » : où en est Photo Map par rapport aux plans gratuits de ses
// fournisseurs (stockage R2, base Neon, mémoire Render, emails Resend) et stockage par utilisateur.
import type { Request, Response } from 'express'
import pool from '../db.js'
import { FREE_TIER, FREE_TIER_CHECKED_AT } from '../lib/freeTierLimits.js'
import { PLAN_LIMITS } from '../lib/plans.js'
import { PHOTO_STORED_MB_SQL } from '../lib/storage.js'
import { getStorageBreakdown } from '../lib/storageUsage.js'
import { fetchR2Usage } from './stats.js'

const firstOfMonthUtc = () => {
  const d = new Date()
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-01`
}

export interface PagesBuilds {
  configured: boolean
  project: string | null
  // Déploiements du mois envoyés directement (sans build : ne consomment pas le quota).
  directUploadsThisMonth: number | null
  // null : API inaccessible (permission « Cloudflare Pages : Read » manquante, nom de projet faux…).
  buildsThisMonth: number | null
  lastDeploymentAt: string | null
  error?: string
}

// Builds Cloudflare Pages du mois en cours (UTC) : déploiements déclenchés par un push GitHub (les
// envois directs, "ad_hoc", ne consomment pas de build). API REST Pages, jeton CF_API_TOKEN avec la
// permission « Account › Cloudflare Pages › Read », projet CF_PAGES_PROJECT.
export async function fetchPagesBuilds(): Promise<PagesBuilds> {
  const token = process.env.CF_API_TOKEN
  const accountId = process.env.R2_ACCOUNT_ID
  const project = process.env.CF_PAGES_PROJECT
  if (!token || !accountId || !project) {
    return { configured: false, project: project ?? null, buildsThisMonth: null, directUploadsThisMonth: null, lastDeploymentAt: null }
  }

  const monthStart = new Date(`${firstOfMonthUtc()}T00:00:00Z`).getTime()
  let builds = 0
  let directUploads = 0
  let lastDeploymentAt: string | null = null
  try {
    for (let page = 1; page <= 25; page++) {
      const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/pages/projects/${encodeURIComponent(project)}/deployments?page=${page}&per_page=25`
      const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
      const json = (await response.json()) as {
        success?: boolean
        errors?: { message?: string }[]
        result?: { created_on: string; deployment_trigger?: { type?: string } }[]
      }
      if (!response.ok || !json.success) {
        return {
          configured: true,
          project,
          buildsThisMonth: null,
          directUploadsThisMonth: null,
          lastDeploymentAt: null,
          error: json.errors?.[0]?.message ?? `HTTP ${response.status}`
        }
      }
      const deployments = json.result ?? []
      if (page === 1) lastDeploymentAt = deployments[0]?.created_on ?? null
      let reachedPreviousMonth = false
      for (const d of deployments) {
        if (new Date(d.created_on).getTime() < monthStart) {
          reachedPreviousMonth = true
          break
        }
        if (d.deployment_trigger?.type === 'ad_hoc') directUploads++
        else builds++
      }
      if (reachedPreviousMonth || deployments.length < 25) break
    }
    return { configured: true, project, buildsThisMonth: builds, directUploadsThisMonth: directUploads, lastDeploymentAt }
  } catch (error) {
    return {
      configured: true,
      project,
      buildsThisMonth: null,
      directUploadsThisMonth: null,
      lastDeploymentAt: null,
      error: error instanceof Error ? error.message : 'Erreur réseau'
    }
  }
}

export const adminResourcesRoutes = {
  get: async (_req: Request, res: Response): Promise<void> => {
    try {
      const accountId = process.env.R2_ACCOUNT_ID
      const bucketName = process.env.R2_BUCKET_NAME
      const cfConfigured = !!process.env.CF_API_TOKEN && !!accountId && !!bucketName

      const [r2, dbSize, tables, users, emailsMonth, emailsDay, accounts, photoTotals, pages, storage] = await Promise.all([
        cfConfigured ? fetchR2Usage(accountId!, bucketName!).catch(() => null) : Promise.resolve(null),
        pool.query<{ size: string }>('SELECT pg_database_size(current_database()) AS size'),
        pool.query<{ name: string; size: string }>(
          `SELECT relname AS name, pg_total_relation_size(relid) AS size
             FROM pg_catalog.pg_statio_user_tables ORDER BY pg_total_relation_size(relid) DESC LIMIT 6`
        ),
        pool.query<{ c: string }>('SELECT COUNT(*) AS c FROM users'),
        pool.query<{ c: string }>('SELECT COUNT(*) AS c FROM email_log WHERE sent_at >= $1::date', [firstOfMonthUtc()]),
        pool.query<{ c: string }>("SELECT COUNT(*) AS c FROM email_log WHERE sent_at >= NOW() - INTERVAL '24 hours'"),
        // Stockage compté dans le quota de chaque utilisateur (comme getUserPhotosUsageMb) : utilisé
        // seulement si la répartition du bucket n'a pas pu être mesurée.
        pool.query<{ id: number; username: string; display_name: string | null; avatar_url: string | null; premium: boolean; mb: string; photos: string }>(
          `SELECT u.id, u.username, u.display_name, u.avatar_url,
                  (u.plan = 'premium' AND (u.premium_until IS NULL OR u.premium_until > NOW())) AS premium,
                  COALESCE(ph.mb, 0) + COALESCE(ad.mb, 0) AS mb, COALESCE(ph.photos, 0) AS photos
             FROM users u
             LEFT JOIN (SELECT p.user_id, SUM(${PHOTO_STORED_MB_SQL}) AS mb, COUNT(*) AS photos FROM photos p GROUP BY p.user_id) ph ON ph.user_id = u.id
             LEFT JOIN (SELECT a.user_id, SUM(a.r2_bytes) / 1048576.0 AS mb FROM addresses a GROUP BY a.user_id) ad ON ad.user_id = u.id`
        ),
        pool.query<{ mb: string; c: string }>('SELECT COALESCE(SUM(size), 0) AS mb, COUNT(*) AS c FROM photos'),
        fetchPagesBuilds(),
        getStorageBreakdown()
      ])

      const memory = process.memoryUsage()
      res.json({
        checkedAt: FREE_TIER_CHECKED_AT,
        limits: FREE_TIER,
        r2: r2 ? { ...r2 } : null,
        cfConfigured,
        pages,
        neon: {
          dbSizeBytes: Number(dbSize.rows[0]?.size ?? 0),
          tables: tables.rows.map((t) => ({ name: t.name, sizeBytes: Number(t.size) }))
        },
        render: {
          rssBytes: memory.rss,
          heapUsedBytes: memory.heapUsed,
          uptimeSeconds: Math.round(process.uptime()),
          nodeVersion: process.version
        },
        resend: {
          configured: !!process.env.RESEND_API_KEY,
          sentThisMonth: Number(emailsMonth.rows[0]?.c ?? 0),
          sentLast24h: Number(emailsDay.rows[0]?.c ?? 0)
        },
        app: {
          userCount: Number(users.rows[0]?.c ?? 0),
          photoCount: Number(photoTotals.rows[0]?.c ?? 0),
          photosMb: Number(photoTotals.rows[0]?.mb ?? 0),
          freeQuotaMb: PLAN_LIMITS.free.storageMb,
          premiumQuotaMb: PLAN_LIMITS.premium.storageMb,
          // Tout le bucket : total = somme des utilisateurs + ce qui n'est chez aucun utilisateur.
          storage: storage && {
            measuredAt: storage.measuredAt,
            totalBytes: storage.totalBytes,
            fileCount: storage.fileCount,
            usersBytes: [...storage.userBytes.values()].reduce((sum, bytes) => sum + bytes, 0),
            unassigned: storage.unassigned
          },
          users: accounts.rows.map((u) => ({
            username: u.username,
            displayName: u.display_name ?? undefined,
            avatarUrl: u.avatar_url ?? undefined,
            usedMb: storage ? (storage.userBytes.get(u.id) ?? 0) / 1024 ** 2 : Number(u.mb),
            quotaMb: PLAN_LIMITS[u.premium ? 'premium' : 'free'].storageMb,
            photoCount: Number(u.photos)
          })).sort((a, b) => b.usedMb - a.usedMb)
        }
      })
    } catch (error) {
      res.status(500).json({ error: 'Failed to load resources', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
