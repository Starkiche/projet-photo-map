import type { Request, Response } from 'express'
import pool from '../db.js'
import geoip from 'geoip-lite'

function getIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for']
  if (typeof forwarded === 'string') return forwarded.split(',')[0]!.trim()
  return req.ip ?? ''
}

export const analyticsRoutes = {
  trackVisit: async (req: Request, res: Response) => {
    try {
      const path = typeof req.body?.path === 'string' ? req.body.path.slice(0, 255) : '/'

      // Cloudflare injecte CF-IPCountry sur tous les plans (code ISO), CF-IPCity sur Business+
      let country = (req.headers['cf-ipcountry'] as string | undefined) ?? null
      let city = (req.headers['cf-ipcity'] as string | undefined) ?? null

      // Fallback geoip-lite si pas de headers CF
      if (!country) {
        const ip = getIp(req)
        const geo = geoip.lookup(ip)
        country = geo?.country ?? null
        city = geo?.city ?? null
      }

      await pool.query(
        'INSERT INTO page_views (path, country, city) VALUES ($1, $2, $3)',
        [path, country, city]
      )
      res.json({ ok: true })
    } catch {
      res.status(500).json({ error: 'Failed to track visit' })
    }
  }
}
