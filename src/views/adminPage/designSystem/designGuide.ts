import type { IDesignInventory, IDesignUsage } from './designInventory.types'
import { BREAKPOINTS } from '@/assets/styles/designTokens'

// Charte graphique : échelles cibles proposées pour uniformiser l'app, rôle de chaque police, et
// outils de comparaison (pas le plus proche, couleur du thème la plus proche, filtre par fichier).

// ─── Échelles cibles ───
// Tailles de texte (px) : mini, légende, petit, texte, texte large, sous-titre, titre de section,
// titre de page, grand titre.
export const TEXT_SCALE = [11, 12, 13, 14, 16, 18, 22, 28, 36]
// Variable CSS de chaque taille (assets/styles/scss/tokens.scss).
export const TEXT_SCALE_TOKENS: Record<number, string> = {
  11: '--pm-text-2xs',
  12: '--pm-text-xs',
  13: '--pm-text-sm',
  14: '--pm-text-md',
  16: '--pm-text-lg',
  18: '--pm-text-xl',
  22: '--pm-text-2xl',
  28: '--pm-text-3xl',
  36: '--pm-text-4xl'
}
export const TEXT_SCALE_ROLES: Record<number, string> = {
  11: 'Mini (pastilles, badges)',
  12: 'Légende (dates, métadonnées)',
  13: 'Petit (boutons, puces, aides)',
  14: 'Texte courant',
  16: 'Texte large (lecture)',
  18: 'Sous-titre, titre de carte',
  22: 'Titre de section',
  28: 'Titre de page',
  36: 'Grand titre (bandeaux)'
}
export const WEIGHT_SCALE = ['400', '600', '700', '800']
export const RADIUS_SCALE = [4, 8, 12, 16, 24]
export const ICON_SCALE = [12, 14, 16, 18, 20, 24, 32, 48]
// Points de rupture : mobile (= useDisplay().mobile, Vuetify « sm »), tablette, grand écran.
// Seuils de la charte (BREAKPOINTS, assets/styles/designTokens.ts) : mobile, PC, grand écran.
export const BREAKPOINT_SCALE: number[] = [BREAKPOINTS.mobile, BREAKPOINTS.desktop, BREAKPOINTS.wide]

// Les 10 ombres de l'échelle (tokens.scss) ; correspondance des valeurs : assets/styles/designTokens.ts.
export const SHADOW_SCALE = [
  { name: 'Légère', token: '--pm-shadow-sm', use: 'Pastilles, vignettes, boutons' },
  { name: 'Carte', token: '--pm-shadow-md', use: 'Cartes posées sur la page' },
  { name: 'Flottante', token: '--pm-shadow-lg', use: 'Menus, fenêtres, éléments flottants' },
  { name: 'Marquée', token: '--pm-shadow-strong', use: 'Sur une photo ou un fond sombre' },
  { name: 'Vers le haut', token: '--pm-shadow-up', use: 'Barres fixées en bas de l’écran' },
  { name: 'Halo vert', token: '--pm-shadow-primary', use: 'Élément mis en avant' },
  { name: 'Contour fin', token: '--pm-ring', use: 'Cartes, champs (se combine avec une ombre)' },
  { name: 'Contour de sélection', token: '--pm-ring-focus', use: 'Élément sélectionné ou actif' },
  { name: 'Proportionnelle', token: '--pm-shadow-cqw', use: 'Couvertures, livre photo' },
  { name: 'Proportionnelle flottante', token: '--pm-shadow-cqw-float', use: 'Éléments flottants des animations' }
]
// Arrondis de l'échelle (tokens.scss), en plus de la pilule (--pm-radius-pill) et du cercle (50 %).
export const RADIUS_TOKENS: Record<number, string> = {
  4: '--pm-radius-xs',
  8: '--pm-radius-sm',
  12: '--pm-radius-md',
  16: '--pm-radius-lg',
  24: '--pm-radius-xl'
}

// Polices : rôle et recommandation.
export const FONT_ROLES: Record<string, { role: string; keep: boolean; css: string }> = {
  'Montserrat Variable': { role: "Police de l'app : textes, boutons, formulaires.", keep: true, css: "'Montserrat Variable', sans-serif" },
  'Fraunces Variable': { role: 'Titres éditoriaux : bandeaux, titres de cartes et de pages vitrines.', keep: true, css: "'Fraunces Variable', Georgia, serif" },
  Caveat: { role: 'Manuscrit : notes, légendes façon carnet, accroches.', keep: true, css: "'Caveat', cursive" },
  'Bebas Neue': { role: 'Affiche : quelques styles de couverture d’album.', keep: true, css: "'Bebas Neue', Impact, sans-serif" },
  Georgia: { role: 'Serif système utilisé directement : à remplacer par Fraunces.', keep: false, css: "Georgia, 'Times New Roman', serif" },
  'ui-monospace': { role: 'Chiffres et code (admin) : acceptable.', keep: true, css: 'ui-monospace, SFMono-Regular, Menlo, monospace' },
  '-apple-system': { role: 'Police système (globe 3D) : à remplacer par Montserrat.', keep: false, css: '-apple-system, BlinkMacSystemFont, sans-serif' },
  'Material Icons': { role: 'Ancienne police d’icônes (les icônes passent par @mdi/js) : à supprimer.', keep: false, css: 'sans-serif' }
}

// Classes de texte de l'échelle (assets/styles/scss/typography.scss) : taille en px.
export const TEXT_CLASS_PX: Record<string, number> = {
  'pm-text-2xs': 11,
  'pm-text-xs': 12,
  'pm-text-sm': 13,
  'pm-text-md': 14,
  'pm-text-lg': 16,
  'pm-text-xl': 18,
  'pm-text-2xl': 22,
  'pm-text-3xl': 28,
  'pm-text-4xl': 36
}

// Pas de l'échelle le plus proche (à égalité : le plus petit).
export const nearestStep = (px: number, scale: number[]): number =>
  scale.reduce((best, step) => (Math.abs(step - px) < Math.abs(best - px) ? step : best), scale[0]!)

// ─── Couleurs ───
const rgbOf = (hex: string): [number, number, number] => {
  const clean = hex.replace('#', '').toLowerCase()
  const full = clean.length === 3 ? [...clean].map((char) => char + char).join('') : clean.slice(0, 6)
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)]
}

export const colorDistance = (a: string, b: string): number => {
  const [r1, g1, b1] = rgbOf(a)
  const [r2, g2, b2] = rgbOf(b)
  return Math.round(Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2))
}

// Seuil sous lequel une couleur en dur est jugée « proche » d'une couleur du thème.
export const NEAR_COLOR_DISTANCE = 28

// Couleur du thème la plus proche d'une couleur en dur (ex. « #2f3f28 » ≈ green900).
export const nearestThemeColor = (hex: string, palette: Record<string, string>): { name: string; hex: string; distance: number } | null => {
  let best: { name: string; hex: string; distance: number } | null = null
  for (const [name, value] of Object.entries(palette)) {
    if (!/^#[0-9a-fA-F]{3,8}$/.test(value)) continue
    const distance = colorDistance(hex, value)
    if (!best || distance < best.distance) best = { name, hex: value.toLowerCase(), distance }
  }
  return best
}

// Texte lisible (noir ou blanc) sur un fond de cette couleur.
export const readableOn = (hex: string): string => {
  const [r, g, b] = rgbOf(hex)
  return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? '#1e1e1e' : '#ffffff'
}

// ─── Filtre par fichier ───
// Garde les valeurs utilisées dans les fichiers dont le chemin contient `query`, et ne compte plus
// que ces fichiers-là.
export const filterUsages = (usages: IDesignUsage[], query: string): IDesignUsage[] => {
  const needle = query.trim().toLowerCase()
  if (!needle) return usages
  return usages
    .map((usage) => {
      const files = usage.files.filter((file) => file.file.toLowerCase().includes(needle))
      return { ...usage, files, count: files.reduce((sum, file) => sum + file.count, 0) }
    })
    .filter((usage) => usage.count > 0)
    .sort((a, b) => b.count - a.count)
}

export const filterInventory = (inventory: IDesignInventory, query: string): IDesignInventory => {
  if (!query.trim()) return inventory
  const result = { ...inventory }
  for (const key of Object.keys(inventory) as (keyof IDesignInventory)[]) {
    const value = inventory[key]
    if (Array.isArray(value)) (result[key] as IDesignUsage[]) = filterUsages(value, query)
  }
  return result
}

export const totalCount = (usages: IDesignUsage[]) => usages.reduce((sum, usage) => sum + usage.count, 0)
