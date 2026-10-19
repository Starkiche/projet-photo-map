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

export interface R2Usage {
  objectCount: number | null
  payloadSizeBytes: number | null
  classARequests: number
  classBRequests: number
}

// Stockage et opérations R2 du mois (API GraphQL Cloudflare, CF_API_TOKEN) — aussi utilisé par la
// page admin « Ressources & limites » (routes/adminResources.ts).
export async function fetchR2Usage(accountId: string, bucketName: string, start = firstOfMonth(), end = today()): Promise<R2Usage> {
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

  // Les suppressions (DeleteObject…) sont gratuites sur R2 : ni Class A ni Class B.
  const classAKeywords = ['Put', 'Copy', 'Create', 'Complete', 'Abort', 'List', 'Upload']
  const classBKeywords = ['Get', 'Head']

  let classARequests = 0
  let classBRequests = 0
  for (const g of opsGroups) {
    const action = g.dimensions?.actionType ?? ''
    const reqs = g.sum?.requests ?? 0
    if (classAKeywords.some(k => action.startsWith(k))) classARequests += reqs
    else if (classBKeywords.some(k => action.startsWith(k))) classBRequests += reqs
  }

  return {
    objectCount: storageMax?.objectCount ?? null,
    payloadSizeBytes: storageMax?.payloadSize ?? null,
    classARequests,
    classBRequests
  }
}

export const statsRoutes = {
  getStats: async (_req: Request, res: Response) => {
    try {
      const [voyageRes, photoRes, addressRes, lieuxRes, dbSizeRes, userRes] = await Promise.all([
        pool.query<{ c: string }>('SELECT COUNT(*) as c FROM voyages'),
        pool.query<{ c: string }>('SELECT COUNT(*) as c FROM photos'),
        pool.query<{ c: string }>('SELECT COUNT(*) as c FROM addresses'),
        pool.query<{ c: string }>('SELECT COUNT(*) as c FROM lieux'),
        pool.query<{ size: string }>('SELECT pg_database_size(current_database()) as size'),
        pool.query<{ c: string }>('SELECT COUNT(*) as c FROM users'),
      ])

      const voyageCount = parseInt(voyageRes.rows[0].c)
      const photoCount = parseInt(photoRes.rows[0].c)
      const addressCount = parseInt(addressRes.rows[0].c)
      const lieuCount = parseInt(lieuxRes.rows[0].c)
      const dbSizeBytes = parseInt(dbSizeRes.rows[0].size)
      const userCount = parseInt(userRes.rows[0].c)

      const accountId = process.env.R2_ACCOUNT_ID
      const bucketName = process.env.R2_BUCKET_NAME
      const cfConfigured = !!process.env.CF_API_TOKEN
      const start = firstOfMonth()
      const end = today()
      const monthStart = firstOfMonth()

      const [viewsMonthRes, viewsTotalRes, topPagesRes, topCountriesRes, topCitiesRes] = await Promise.all([
        pool.query<{ c: string }>('SELECT COUNT(*) as c FROM page_views WHERE created_at >= $1', [monthStart]),
        pool.query<{ c: string }>('SELECT COUNT(*) as c FROM page_views'),
        pool.query<{ path: string; views: string }>(
          `SELECT path, COUNT(*) as views FROM page_views
           WHERE created_at >= $1 GROUP BY path ORDER BY views DESC LIMIT 8`,
          [monthStart]
        ),
        pool.query<{ country: string; visits: string }>(
          `SELECT country, COUNT(*) as visits FROM page_views
           WHERE created_at >= $1 AND country IS NOT NULL
           GROUP BY country ORDER BY visits DESC LIMIT 10`,
          [monthStart]
        ),
        pool.query<{ city: string; country: string; visits: string }>(
          `SELECT city, country, COUNT(*) as visits FROM page_views
           WHERE created_at >= $1 AND city IS NOT NULL
           GROUP BY city, country ORDER BY visits DESC LIMIT 10`,
          [monthStart]
        ),
      ])

      const viewsThisMonth = parseInt(viewsMonthRes.rows[0].c)
      const viewsTotal = parseInt(viewsTotalRes.rows[0].c)
      const topPages = topPagesRes.rows.map(r => ({ path: r.path, views: parseInt(r.views) }))
      const topCountries = topCountriesRes.rows.map(r => ({ country: r.country, visits: parseInt(r.visits) }))
      const topCities = topCitiesRes.rows.map(r => ({ city: r.city, country: r.country, visits: parseInt(r.visits) }))

      // Cloudflare Web Analytics
      const cfSiteTag = process.env.CF_WEB_ANALYTICS_TAG
      let cfAnalytics: {
        totalVisits: number
        topCountries: { name: string; visits: number }[]
        topCities: { city: string; country: string; visits: number }[]
        topPages: { path: string; visits: number }[]
        devices: { type: string; visits: number }[]
        period: string
      } | null = null

      if (cfSiteTag && process.env.CF_API_TOKEN) {
        const rumFilter = `{ siteTag: "${cfSiteTag}", date_geq: "${start}", date_leq: "${end}" }`

        const cfAnalyticsQuery = `{
          viewer {
            accounts(filter: { accountTag: "${accountId}" }) {
              byCountry: rumPageloadEventsAdaptiveGroups(
                limit: 10 filter: ${rumFilter} orderBy: [count_DESC]
              ) { count dimensions { countryName } }
              byCity: rumPageloadEventsAdaptiveGroups(
                limit: 10 filter: ${rumFilter} orderBy: [count_DESC]
              ) { count dimensions { city countryName } }
              byPage: rumPageloadEventsAdaptiveGroups(
                limit: 8 filter: ${rumFilter} orderBy: [count_DESC]
              ) { count dimensions { requestPath } }
              byDevice: rumPageloadEventsAdaptiveGroups(
                limit: 5 filter: ${rumFilter} orderBy: [count_DESC]
              ) { count dimensions { deviceType } }
            }
          }
        }`

        const cfResp = await cfQuery(cfAnalyticsQuery)

        type CfAnalyticsResp = {
          data?: {
            viewer?: {
              accounts?: {
                byCountry?: { count: number; dimensions: { countryName: string } }[]
                byCity?: { count: number; dimensions: { city: string; countryName: string } }[]
                byPage?: { count: number; dimensions: { requestPath: string } }[]
                byDevice?: { count: number; dimensions: { deviceType: string } }[]
              }[]
            }
          }
        }

        const d = (cfResp as CfAnalyticsResp)?.data?.viewer?.accounts?.[0]
        if (d) {
          const countries = d.byCountry ?? []
          cfAnalytics = {
            totalVisits: countries.reduce((sum, r) => sum + r.count, 0),
            topCountries: countries.map(r => ({ name: r.dimensions.countryName ?? '—', visits: r.count })),
            topCities: (d.byCity ?? []).map(r => ({ city: r.dimensions.city ?? '—', country: r.dimensions.countryName ?? '—', visits: r.count })),
            topPages: (d.byPage ?? []).map(r => ({ path: r.dimensions.requestPath ?? '/', visits: r.count })),
            devices: (d.byDevice ?? []).map(r => ({ type: r.dimensions.deviceType ?? '?', visits: r.count })),
            period: `${start} → ${end}`,
          }
        }
      }

      let r2: { objectCount: number | null; payloadSizeBytes: number | null; classARequests: number; classBRequests: number } | null = null
      let analytics: {
        totalVisits: number
        totalPageViews: number
        topPages: { path: string; views: number }[]
        topCountries: { country: string; visits: number }[]
        topCities: { city: string; country: string; visits: number }[]
        period: string
      } | null = null


      if (cfConfigured && accountId && bucketName) {
        r2 = await fetchR2Usage(accountId, bucketName, start, end)
      }

      analytics = {
        totalVisits: viewsThisMonth,
        totalPageViews: viewsTotal,
        topPages,
        topCountries,
        topCities,
        period: `${monthStart} → ${end}`
      }

      res.json({
        content: { voyageCount, photoCount, addressCount, lieuCount, userCount },
        r2,
        analytics,
        cfAnalytics,
        cfConfigured,
        postgres: { dbSizeBytes }
      })
    } catch (error) {
      res.status(500).json({ error: 'Failed to fetch stats', details: error instanceof Error ? error.message : 'Unknown error' })
    }
  }
}
