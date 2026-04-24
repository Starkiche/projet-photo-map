import type { Request, Response } from 'express'
import pool from '../db.js'

const CF_GRAPHQL = 'https://api.cloudflare.com/client/v4/graphql'

async function cfQuery(query: string): Promise<unknown> {
  const token = process.env.CF_API_TOKEN
  if (!token) return null
  try {
    const res = await fetch(CF_GRAPHQL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ query })
    })
    const json = await res.json() as Record<string, unknown>
    if (json?.['errors']) console.error('[CF GraphQL errors]', JSON.stringify(json['errors'], null, 2))
    else console.log('[CF GraphQL ok]', JSON.stringify((json?.['data'] as Record<string, unknown> | undefined)?.['viewer'], null, 2))
    return json
  } catch (e) {
    console.error('[CF GraphQL fetch error]', e)
    return null
  }
}

function today(): string {
  return new Date().toISOString().split('T')[0] as string
}

function firstOfMonth(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

export const statsRoutes = {
  getStats: async (_req: Request, res: Response) => {
    try {
      const [voyageRes, photoRes, addressRes, paysRes, dbSizeRes] = await Promise.all([
        pool.query<{ c: string }>('SELECT COUNT(*) as c FROM voyages'),
        pool.query<{ c: string }>('SELECT COUNT(*) as c FROM photos'),
        pool.query<{ c: string }>('SELECT COUNT(*) as c FROM addresses'),
        pool.query<{ nom: string }>('SELECT nom FROM pays ORDER BY nom'),
        pool.query<{ size: string }>('SELECT pg_database_size(current_database()) as size'),
      ])

      const voyageCount = parseInt(voyageRes.rows[0].c)
      const photoCount = parseInt(photoRes.rows[0].c)
      const addressCount = parseInt(addressRes.rows[0].c)
      const paysRows = paysRes.rows
      const dbSizeBytes = parseInt(dbSizeRes.rows[0].size)

      const accountId = process.env.R2_ACCOUNT_ID
      const bucketName = process.env.R2_BUCKET_NAME
      const cfConfigured = !!process.env.CF_API_TOKEN
      const start = firstOfMonth()
      const end = today()
      const monthStart = firstOfMonth()

      const [viewsMonthRes, viewsTotalRes, topPagesRes] = await Promise.all([
        pool.query<{ c: string }>('SELECT COUNT(*) as c FROM page_views WHERE created_at >= $1', [monthStart]),
        pool.query<{ c: string }>('SELECT COUNT(*) as c FROM page_views'),
        pool.query<{ path: string; views: string }>(
          `SELECT path, COUNT(*) as views FROM page_views
           WHERE created_at >= $1 GROUP BY path ORDER BY views DESC LIMIT 8`,
          [monthStart]
        ),
      ])

      const viewsThisMonth = parseInt(viewsMonthRes.rows[0].c)
      const viewsTotal = parseInt(viewsTotalRes.rows[0].c)
      const topPages = topPagesRes.rows.map(r => ({ path: r.path, views: parseInt(r.views) }))

      let r2: { objectCount: number | null; payloadSizeBytes: number | null; classARequests: number; classBRequests: number } | null = null
      let analytics: { totalVisits: number; totalPageViews: number; topPages: { path: string; views: number }[]; period: string } | null = null

      if (cfConfigured && accountId && bucketName) {
        const storageQuery = `{
          viewer {
            accounts(filter: { accountTag: "${accountId}" }) {
              r2StorageAdaptiveGroups(
                limit: 1
                filter: { date_geq: "${start}", date_leq: "${end}", bucketName: "${bucketName}" }
              ) { max { objectCount payloadSize } }
            }
          }
        }`

        const opsQuery = `{
          viewer {
            accounts(filter: { accountTag: "${accountId}" }) {
              r2OperationsAdaptiveGroups(
                limit: 100
                filter: { date_geq: "${start}", date_leq: "${end}", bucketName: "${bucketName}" }
              ) { sum { requests } dimensions { actionType } }
            }
          }
        }`

        const [storageData, opsData] = await Promise.all([cfQuery(storageQuery), cfQuery(opsQuery)])

        type CfResp = { data?: { viewer?: { accounts?: { r2StorageAdaptiveGroups?: { max: { objectCount: number; payloadSize: number } }[]; r2OperationsAdaptiveGroups?: { sum: { requests: number }; dimensions: { actionType: string } }[] }[] } } }
        const sd = storageData as CfResp
        const od = opsData as CfResp

        const storageMax = sd?.data?.viewer?.accounts?.[0]?.r2StorageAdaptiveGroups?.[0]?.max
        const opsGroups = od?.data?.viewer?.accounts?.[0]?.r2OperationsAdaptiveGroups ?? []

        const classAKeywords = ['Put', 'Copy', 'Create', 'Complete', 'Abort', 'List', 'Delete']
        const classBKeywords = ['Get', 'Head']

        let classARequests = 0
        let classBRequests = 0
        for (const g of opsGroups) {
          const action = g.dimensions?.actionType ?? ''
          const reqs = g.sum?.requests ?? 0
          if (classAKeywords.some(k => action.startsWith(k))) classARequests += reqs
          else if (classBKeywords.some(k => action.startsWith(k))) classBRequests += reqs
        }

        r2 = {
          objectCount: storageMax?.objectCount ?? null,
          payloadSizeBytes: storageMax?.payloadSize ?? null,
          classARequests,
          classBRequests
        }
      }

      analytics = {
        totalVisits: viewsThisMonth,
        totalPageViews: viewsTotal,
        topPages,
        period: `${monthStart} → ${end}`
      }

      res.json({
        content: { voyageCount, photoCount, addressCount, paysCount: paysRows.length, pays: paysRows.map(p => p.nom) },
        r2,
        analytics,
        cfConfigured,
        postgres: { dbSizeBytes }
      })
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch stats', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
