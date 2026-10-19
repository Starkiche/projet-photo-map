// Limites des plans gratuits des services utilisés par Photo Map (page admin « Ressources &
// limites »). Valeurs publiques des fournisseurs, relevées le CHECKED_AT : à revérifier sur leurs
// pages de tarifs si un fournisseur change ses conditions (il suffit de modifier ce fichier).
export const FREE_TIER_CHECKED_AT = '2026-10-19'

export const FREE_TIER = {
  r2: {
    storageBytes: 10 * 1024 ** 3, // 10 Go stockés
    classAPerMonth: 1_000_000, // écritures (Put, Copy, List, Delete…)
    classBPerMonth: 10_000_000, // lectures (Get, Head)
    pricingUrl: 'https://developers.cloudflare.com/r2/pricing/',
    dashboardUrl: 'https://dash.cloudflare.com/?to=/:account/r2/overview'
  },
  neon: {
    storageBytes: 512 * 1024 ** 2, // 0,5 Go par projet
    pricingUrl: 'https://neon.com/pricing',
    dashboardUrl: 'https://console.neon.tech'
  },
  render: {
    ramBytes: 512 * 1024 ** 2, // instance gratuite : 512 Mo de RAM
    instanceHoursPerMonth: 750,
    sleepAfterMinutes: 15,
    pricingUrl: 'https://render.com/pricing',
    dashboardUrl: 'https://dashboard.render.com'
  },
  resend: {
    emailsPerMonth: 3000,
    emailsPerDay: 100,
    pricingUrl: 'https://resend.com/pricing',
    dashboardUrl: 'https://resend.com/emails'
  },
  pages: {
    buildsPerMonth: 500,
    pricingUrl: 'https://pages.cloudflare.com/',
    dashboardUrl: 'https://dash.cloudflare.com/?to=/:account/workers-and-pages'
  }
} as const
