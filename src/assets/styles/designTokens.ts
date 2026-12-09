// Charte graphique : correspondance entre une valeur écrite à la main (arrondi, ombre) et la
// variable de l'échelle unique (tokens.scss). Utilisé au build pour le CSS de Vuetify (étape
// PostCSS de vite.config.ts) et pour convertir le code de l'appli : une seule règle partout.
// Pur (aucune dépendance) : importable par vite.config.ts comme par l'appli.

// ─── Arrondis ───
export const RADIUS_STEPS: [number, string][] = [
  [4, 'xs'],
  [8, 'sm'],
  [12, 'md'],
  [16, 'lg'],
  [24, 'xl']
]
// En dessous : détails minuscules (traits, drapeaux), laissés tels quels.
const MIN_RADIUS_PX = 3
// À partir de là : forme « pilule ».
const PILL_FROM_PX = 99

const lengthPx = (raw: string): number | undefined => {
  const match = raw.match(/^(-?\d*\.?\d+)(px|rem)$/)
  if (!match) return undefined
  return Number(match[1]) * (match[2] === 'rem' ? 16 : 1)
}

// Une longueur d'arrondi → variable (ou elle-même si elle reste telle quelle). À égalité entre deux
// pas, le plus grand (formes plus douces).
export const radiusToken = (raw: string): string => {
  const px = lengthPx(raw)
  if (px === undefined || px < MIN_RADIUS_PX) return raw
  if (px >= PILL_FROM_PX) return 'var(--pm-radius-pill)'
  const [, name] = RADIUS_STEPS.reduce((best, step) => (Math.abs(step[0] - px) <= Math.abs(best[0] - px) ? step : best), RADIUS_STEPS[0]!)
  return `var(--pm-radius-${name})`
}

// Valeur complète de border-radius (1 à 4 longueurs, éventuellement « / ») : chaque longueur
// convertie. null si rien ne change (0, 50 %, inherit, cqw, var…).
export const mapRadiusValue = (value: string): string | null => {
  const trimmed = value.trim()
  const important = trimmed.endsWith('!important') ? ' !important' : ''
  const body = trimmed.replace(/\s*!important$/, '')
  if (!body || /[(]/.test(body)) return null
  const mapped = body
    .split(/(\s+|\/)/)
    .map((part) => (/^\s+$|^\/$/.test(part) ? part : radiusToken(part)))
    .join('')
  return mapped === body ? null : mapped + important
}

// ─── Ombres ───
// 10 ombres en tout (tokens.scss) :
//  - portées : légère (sm), carte (md), flottante (lg), marquée sur photo / fond sombre (strong),
//    vers le haut pour les barres fixées en bas (up), halo vert d'un élément mis en avant (primary) ;
//  - contours : fin (ring), de sélection / focus (ring-focus) ;
//  - proportionnelles (cqw : couvertures, livre photo, animations) : posée (cqw), flottante (cqw-float).
// Ne restent écrits à la main que des effets qui ne sont pas des ombres : spot qui assombrit tout
// l'écran (contour géant), ombres pleines sans flou (tranches de pages, prolongements).
export const SHADOW_TOKENS = ['sm', 'md', 'lg', 'strong', 'up', 'primary', 'ring', 'ring-focus', 'cqw', 'cqw-float'] as const
export type IShadowToken = (typeof SHADOW_TOKENS)[number]

// Découpe aux virgules de premier niveau (pas celles à l'intérieur de rgba(…)).
const splitTopLevel = (value: string): string[] => {
  const parts: string[] = []
  let depth = 0
  let current = ''
  for (const char of value) {
    if (char === '(') depth++
    if (char === ')') depth--
    if (char === ',' && depth === 0) {
      parts.push(current.trim())
      current = ''
    } else current += char
  }
  if (current.trim()) parts.push(current.trim())
  return parts
}

// Couleur d'une couche : rgb(…)/rgba(…)/color-mix(…) avec ses parenthèses imbriquées, ou #hex.
const colorOf = (layer: string): string | undefined => {
  const start = layer.search(/(rgba?|color-mix)\(/)
  if (start === -1) return layer.match(/#[0-9a-fA-F]{3,8}\b/)?.[0]
  let depth = 0
  for (let i = start; i < layer.length; i++) {
    if (layer[i] === '(') depth++
    if (layer[i] === ')' && --depth === 0) return layer.slice(start, i + 1)
  }
  return undefined
}

// Opacité d'une couleur (pour distinguer une ombre marquée) ; 1 si inconnue.
const alphaOf = (color: string): number => {
  const vuetify = color.match(/var\(--v-shadow-[\w-]+-opacity,\s*([\d.]+)\)/)
  if (vuetify) return Number(vuetify[1])
  const rgba = color.match(/^rgba?\((?:[^,]+,){3}\s*([\d.]+)\s*\)$/) ?? color.match(/^rgba\(var\([^)]*\),\s*([\d.]+)\)$/)
  if (rgba) return Number(rgba[1])
  const mix = color.match(/(\d+)%/)
  return mix ? Number(mix[1]) / 100 : 1
}

const isPrimaryColor = (color: string) => /--v-theme-primary|color-mix/.test(color)

// Longueur en px, cqw à part ; undefined pour une autre unité (em, %, vw…).
const lengthOf = (raw: string): { value: number; cqw: boolean } | undefined => {
  if (raw === '0') return { value: 0, cqw: false }
  const match = raw.match(/^(-?\d*\.?\d+)(px|rem|cqw)$/)
  if (!match) return undefined
  const value = Number(match[1])
  return { value: match[2] === 'rem' ? value * 16 : value, cqw: match[2] === 'cqw' }
}

interface IShadowParts {
  // Contour (anneau 0 0 0 Npx, extérieur ou intérieur) : aucun, fin ou de sélection.
  ring: 'ring' | 'ring-focus' | null
  // Ombre portée : aucune ou son niveau.
  drop: IShadowToken | null
  // Variables de l'échelle déjà présentes (valeur déjà convertie en partie).
  tokens: string[]
}

// Analyse d'une ombre ; null = effet à laisser tel quel (spot, ombre pleine sans flou, unité
// inconnue). Option rings à false (CSS de Vuetify) : une ombre avec contour reste telle quelle.
const analyse = (value: string, options: { rings: boolean }): IShadowParts | null => {
  const body = value.trim().replace(/\s*!important$/, '')
  if (!body || body === 'none') return null
  const parts: IShadowParts = { ring: null, drop: null, tokens: [] }
  let maxBlur = 0
  let maxAlpha = 0
  let hasDrop = false
  let up = false
  let cqw = false
  let primary = false
  let vuetify = false
  for (const layer of splitTopLevel(body)) {
    if (/^var\(--pm-[\w-]+\)$/.test(layer)) {
      parts.tokens.push(layer)
      continue
    }
    // Couche transparente (espace réservé) : sans effet visible.
    if (/\btransparent\b/.test(layer) && !/color-mix/.test(layer)) continue
    const color = colorOf(layer)
    if (!color) return null
    const inset = /\binset\b/.test(layer)
    const lengths = layer.replace(color, '').replace(/\binset\b/, '').trim().split(/\s+/).filter(Boolean).map(lengthOf)
    if (lengths.length < 2 || lengths.some((length) => !length)) return null
    const [x = 0, y = 0, blur = 0, spread = 0] = lengths.map((length) => length!.value)
    const layerCqw = lengths.some((length) => length!.cqw)
    const alpha = alphaOf(color)
    if (alpha === 0 || (x === 0 && y === 0 && blur === 0 && spread === 0)) continue
    // Contour (anneau)
    if (x === 0 && y === 0 && blur === 0) {
      if (spread >= 99 || !options.rings) return null
      const focus = spread >= 2 || (isPrimaryColor(color) && alpha >= 0.3)
      parts.ring = focus || parts.ring === 'ring-focus' ? 'ring-focus' : 'ring'
      continue
    }
    // Ombre pleine sans flou (tranche, prolongement) ou ombre intérieure décalée : effet.
    if (blur === 0 || inset) {
      // Trait d'1 px au-dessus d'une barre fixée en bas : fait partie de l'ombre vers le haut.
      if (y < 0 && Math.abs(y) <= 1 && !inset) {
        up = true
        continue
      }
      return null
    }
    hasDrop = true
    if (y < 0) up = true
    if (layerCqw) cqw = true
    if (isPrimaryColor(color)) primary = true
    if (/--v-shadow-color/.test(color)) vuetify = true
    maxBlur = Math.max(maxBlur, blur)
    maxAlpha = Math.max(maxAlpha, alpha)
  }
  if (hasDrop || up) {
    if (up) parts.drop = 'up'
    else if (cqw) parts.drop = maxBlur >= 4 ? 'cqw-float' : 'cqw'
    else if (primary) parts.drop = 'primary'
    else if (maxBlur > 24) parts.drop = 'lg'
    // Les élévations de Vuetify ont une fine couche à 0,3 d'opacité : classées au flou seulement.
    else if (maxAlpha >= 0.25 && !vuetify) parts.drop = 'strong'
    else parts.drop = maxBlur <= 6 ? 'sm' : 'md'
  }
  return parts
}

// Niveau de l'ombre portée (null s'il n'y en a pas, ou si c'est un effet).
export const classifyShadow = (value: string): IShadowToken | null => analyse(value, { rings: true })?.drop ?? null

// Valeur de box-shadow → variables (contour puis ombre portée), ou null si elle reste telle quelle.
export const mapShadowValue = (value: string, options: { rings: boolean } = { rings: true }): string | null => {
  const parts = analyse(value, options)
  if (!parts) return null
  const layers = [
    ...(parts.ring ? [`var(--pm-${parts.ring})`] : []),
    ...parts.tokens.filter((token) => !(parts.ring && token.startsWith('var(--pm-ring'))),
    ...(parts.drop ? [`var(--pm-shadow-${parts.drop})`] : [])
  ]
  const unique = [...new Set(layers)]
  if (!unique.length) return null
  const important = /!important\s*$/.test(value) ? ' !important' : ''
  const mapped = unique.join(', ') + important
  return mapped === value.trim() ? null : mapped
}

// ─── Tailles de texte ───
// Échelle (tokens.scss) ; entre 10,5 et 40 px, la taille de l'échelle la plus proche (à égalité, la
// plus petite) ; en dehors, laissée telle quelle (très petites, très grands titres).
export const TEXT_STEPS: [number, string][] = [
  [11, '2xs'],
  [12, 'xs'],
  [13, 'sm'],
  [14, 'md'],
  [16, 'lg'],
  [18, 'xl'],
  [22, '2xl'],
  [28, '3xl'],
  [36, '4xl']
]

export const mapTextSizeValue = (value: string): string | null => {
  const trimmed = value.trim()
  const important = trimmed.endsWith('!important') ? ' !important' : ''
  const px = lengthPx(trimmed.replace(/\s*!important$/, ''))
  if (px === undefined || px < 10.5 || px > 40) return null
  const [, name] = TEXT_STEPS.reduce((best, step) => (Math.abs(step[0] - px) < Math.abs(best[0] - px) ? step : best), TEXT_STEPS[0]!)
  return `var(--pm-text-${name})${important}`
}

// Sélecteurs de Vuetify où font-size dimensionne un élément (icône, avatar, jauge, horloge…) et
// non du texte : laissés tels quels.
export const isVuetifySizingSelector = (selector: string) =>
  /v-icon|__icon|v-avatar|v-progress|v-rating|v-switch__(track|thumb)|v-time-picker|v-date-picker-header|v-empty-state__headline|v-otp-input|^html$|:root/.test(selector)

// ─── Opacités ───
// Échelle (tokens.scss : --pm-alpha-4 … --pm-alpha-90, en %) ; 0 et 1 (états invisible / plein des
// animations) restent tels quels. À égalité entre deux pas, le plus grand.
export const OPACITY_STEPS = [4, 8, 12, 18, 25, 35, 50, 60, 75, 90]

// Pas de l'échelle le plus proche (en %), ou null pour 0, 1 et les valeurs hors de ]0 ; 1[.
export const opacityStep = (alpha: number): number | null => {
  if (!(alpha > 0 && alpha < 1)) return null
  const percent = alpha * 100
  return OPACITY_STEPS.reduce((best, step) => (Math.abs(step - percent) <= Math.abs(best - percent) ? step : best), OPACITY_STEPS[0]!)
}

// Valeur d'opacité (CSS) → variable, ou null si elle reste telle quelle.
export const mapOpacityValue = (value: string): string | null => {
  const trimmed = value.trim()
  const important = trimmed.endsWith('!important') ? ' !important' : ''
  const body = trimmed.replace(/\s*!important$/, '')
  if (!/^(\d*\.?\d+)$/.test(body)) return null
  const step = opacityStep(Number(body))
  return step === null ? null : `var(--pm-alpha-${step})${important}`
}

// ─── Points de rupture ───
// Seule source des largeurs d'écran, pour le JS (seuils de Vuetify, plugins/vuetify.ts : useDisplay())
// et le CSS (@media). mobile : en dessous de 560 px ; desktop : à partir de 1024 px ; wide : à
// partir de 1280 px. En CSS : @media (max-width: 559px) / (min-width: 560px), 1023 / 1024, 1279 / 1280.
export const BREAKPOINTS = { mobile: 560, desktop: 1024, wide: 1280 } as const
// Petits téléphones (en dessous de 560 px) : ajustements fins laissés tels quels.
export const SMALL_PHONE_MAX = 520

// Largeur d'un @media (max-width / min-width) → seuil de l'échelle, ou null si elle reste.
export const mapBreakpoint = (kind: 'max' | 'min', px: number): number | null => {
  if (px <= SMALL_PHONE_MAX) return null
  const step = px < 800 ? BREAKPOINTS.mobile : px <= 1150 ? BREAKPOINTS.desktop : BREAKPOINTS.wide
  const value = kind === 'max' ? step - 1 : step
  return value === px ? null : value
}
