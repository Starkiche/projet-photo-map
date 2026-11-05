import type { IDesignInventory, IDesignUsage } from './designInventory.types'

// Inventaire des styles (Admin › Charte graphique) : lit le code des fichiers de src/ (.vue, .scss,
// .css, .ts) et compte, pour chaque valeur, ses occurrences et les fichiers où elle apparaît.
// Pur (sans accès disque) : le plugin Vite « design-inventory » lui passe les fichiers.

export interface ISourceFile {
  // Chemin depuis src/, avec des « / ».
  path: string
  content: string
}

interface IEntry {
  count: number
  files: Map<string, number>
  details: Map<string, number>
  px?: number
}

class Tally {
  private readonly entries = new Map<string, IEntry>()

  add(value: string, file: string, options: { detail?: string; px?: number } = {}) {
    let entry = this.entries.get(value)
    if (!entry) {
      entry = { count: 0, files: new Map(), details: new Map(), px: options.px }
      this.entries.set(value, entry)
    }
    entry.count++
    entry.files.set(file, (entry.files.get(file) ?? 0) + 1)
    if (options.detail) entry.details.set(options.detail, (entry.details.get(options.detail) ?? 0) + 1)
  }

  list(): IDesignUsage[] {
    return [...this.entries.entries()]
      .map(([value, entry]) => ({
        value,
        count: entry.count,
        files: [...entry.files.entries()].map(([file, count]) => ({ file, count })).sort((a, b) => b.count - a.count || a.file.localeCompare(b.file)),
        ...(entry.details.size ? { details: Object.fromEntries([...entry.details.entries()].sort((a, b) => b[1] - a[1])) } : {}),
        ...(entry.px !== undefined ? { px: entry.px } : {})
      }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
  }
}

// Couleurs du thème Vuetify toujours présentes, en plus de celles de plugins/vuetify.ts.
const VUETIFY_COLORS = ['primary', 'secondary', 'surface', 'on-surface', 'background', 'on-background', 'error', 'success', 'warning', 'info', 'on-primary']

// Noms des couleurs du thème clair, lus dans plugins/vuetify.ts (« red500: '#CA0631' »).
export const themeColorNames = (vuetifySource: string): string[] => {
  const light = vuetifySource.split('const darkTheme')[0] ?? vuetifySource
  return [...new Set([...VUETIFY_COLORS, ...[...light.matchAll(/^\s+(\w+): '#[0-9a-fA-F]+'/gm)].map((match) => match[1]!)])]
}

// Attributs d'une balise, guillemets compris (un « > » dans un attribut ne ferme pas la balise).
const ATTRS = `((?:[^>"']|"[^"]*"|'[^']*')*)`
const BUTTON_TAGS = ['PmBtn', 'PmChip', 'PmIconBtn', 'BaseBtnPrimary', 'BaseBtnSecondary', 'BaseBtnTertiary', 'BaseBtnLink', 'BaseBtnIcon', 'v-btn', 'VBtn']
const BUTTON_RE = new RegExp(`<(${BUTTON_TAGS.join('|')})\\b${ATTRS}>`, 'g')
const NATIVE_BUTTON_RE = new RegExp(`<button\\b${ATTRS}>`, 'g')
const ICON_RE = new RegExp(`<v-icon\\b${ATTRS}>`, 'g')

const HEX_RE = /(?<![\w&])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g
const RGB_RE = /rgba?\(\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*[, ]\s*(\d{1,3})\s*(?:[,/]\s*([\d.]+%?))?\s*\)/g

const FONT_WEIGHT_CLASSES: Record<string, string> = {
  thin: '100',
  light: '300',
  regular: '400',
  medium: '500',
  semiBold: '600',
  bold: '700',
  black: '900'
}

// Classe de l'échelle produite par chaque variante de BaseTypography (cf. BaseTypography.vue).
const TYPOGRAPHY_ENUM: Record<string, string> = {
  h1: 'pm-text-3xl',
  h2: 'pm-text-2xl',
  h3: 'pm-text-xl',
  h4: 'pm-text-lg',
  h5: 'pm-text-2xl',
  h6: 'pm-text-xl',
  body1: 'pm-text-lg',
  body2: 'pm-text-xs',
  body3: 'pm-text-2xs',
  subtitle1: 'pm-text-lg',
  subtitle2: 'pm-text-md',
  button: 'pm-text-md',
  caption: 'pm-text-xs',
  overline: 'pm-text-xs'
}

const round = (value: number) => Math.round(value * 100) / 100

// « 0.875rem » → 14, « 14px » → 14 ; autre (em, %, clamp…) → undefined.
export const toPx = (raw: string): number | undefined => {
  const match = raw.trim().match(/^(-?\d*\.?\d+)(px|rem)$/)
  if (!match) return undefined
  const value = Number(match[1])
  return round(match[2] === 'rem' ? value * 16 : value)
}

const hex2 = (value: number) => Math.max(0, Math.min(255, value)).toString(16).padStart(2, '0')

// « #ABC » → « #aabbcc » ; « #aabbcc80 » → couleur « #aabbcc » et opacité « 0.5 ».
export const normalizeHex = (raw: string): { color: string; alpha?: string } => {
  let hex = raw.replace('#', '').toLowerCase()
  if (hex.length <= 4) hex = [...hex].map((char) => char + char).join('')
  const color = `#${hex.slice(0, 6)}`
  return hex.length === 8 ? { color, alpha: String(round(parseInt(hex.slice(6), 16) / 255)) } : { color }
}

// Valeur CSS sans « !important » ni espaces superflus.
const clean = (raw: string) => raw.replace(/!important/g, '').replace(/\s+/g, ' ').trim()

// Commentaires retirés (pour ne pas compter les valeurs citées en exemple).
const stripComments = (content: string) =>
  content
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/^\s*\/\/.*$/gm, '')

const firstFamily = (raw: string, variables: Map<string, string>): string | undefined => {
  let family = clean(raw).split(',')[0]!.trim()
  const variable = family.match(/^var\(--([\w-]+)\)/)
  if (variable) {
    const resolved = variables.get(variable[1]!)
    if (!resolved) return family
    family = clean(resolved).split(',')[0]!.trim()
  }
  family = family.replace(/["'`]/g, '').trim()
  if (!family || family === 'inherit' || family.includes('${')) return undefined
  return family
}

const attribute = (attrs: string, name: string): string | undefined => attrs.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1]
const isBound = (attrs: string, name: string) => new RegExp(`(?:^|\\s)(?::|v-bind:)${name}=`).test(attrs)

export const scanDesignInventory = (files: ISourceFile[], themeNames: string[], generatedAt = new Date().toISOString()): IDesignInventory => {
  const theme = new Set(themeNames)
  const fonts = new Tally()
  const fontSizes = new Tally()
  const fontWeights = new Tally()
  const typographyClasses = new Tally()
  const colors = new Tally()
  const themeColors = new Tally()
  const buttons = new Tally()
  const customButtons = new Tally()
  const radii = new Tally()
  const shadows = new Tally()
  const iconSizes = new Tally()
  const breakpoints = new Tally()
  const opacities = new Tally()

  const sources = files.map((file) => ({ path: file.path, content: stripComments(file.content) }))

  // Variables CSS (« --hand: 'Caveat', cursive »), pour savoir quelle police se cache derrière var(--hand).
  const variables = new Map<string, string>()
  for (const { content } of sources) {
    for (const match of content.matchAll(/--([\w-]+):\s*([^;}\n]+)/g)) variables.set(match[1]!, match[2]!)
  }

  for (const { path, content } of sources) {
    const isPalette = path === 'plugins/vuetify.ts' || path === 'assets/styles/palette.ts'
    const isTypographySheet = path.endsWith('typography.scss')

    // ─── Polices ───
    for (const match of content.matchAll(/font-family:\s*([^;}\n]+)/g)) {
      const family = firstFamily(match[1]!, variables)
      if (family) fonts.add(family, path)
    }
    for (const match of content.matchAll(/fontFamily:\s*['"`]([^'"`]+)['"`]/g)) {
      const family = firstFamily(match[1]!, variables)
      if (family) fonts.add(family, path)
    }

    // ─── Tailles de texte ───
    const addSize = (raw: string) => {
      const value = clean(raw)
      if (!value || value.includes('${')) return
      // Variable de l'échelle (var(--pm-text-md)) : comptée à sa taille réelle.
      const variable = value.match(/^var\(--([\w-]+)\)$/)
      const resolved = variable ? variables.get(variable[1]!) : undefined
      const px = toPx(resolved ? clean(resolved.split('//')[0]!) : value)
      fontSizes.add(px !== undefined ? `${px}px` : value, path, { detail: value, px })
    }
    for (const match of content.matchAll(/font-size:\s*([^;}\n]+)/g)) addSize(match[1]!)
    for (const match of content.matchAll(/fontSize:\s*['"`]([^'"`]+)['"`]/g)) addSize(match[1]!)

    // ─── Graisses ───
    for (const match of content.matchAll(/font-weight:\s*([^;}\n]+)/g)) {
      const raw = clean(match[1]!)
      const value = raw === 'bold' ? '700' : raw === 'normal' ? '400' : raw
      if (/^\d{3}$|^(bolder|lighter|inherit)$/.test(value)) fontWeights.add(value, path, { detail: 'CSS' })
    }
    for (const match of content.matchAll(/\bfont-weight-(thin|light|regular|medium|semiBold|bold|black)\b/g)) {
      if (!isTypographySheet) fontWeights.add(FONT_WEIGHT_CLASSES[match[1]!]!, path, { detail: `classe font-weight-${match[1]}` })
    }

    // ─── Classes de texte : pm-text-* (échelle), et anciennes classes Vuetify (text-h1, text-body-2…) ───
    if (!isTypographySheet) {
      for (const match of content.matchAll(/(?<![\w-])pm-text-(2xs|xs|sm|md|lg|xl|2xl|3xl|4xl)(?![\w-])/g)) {
        typographyClasses.add(`pm-text-${match[1]}`, path, { detail: 'classe' })
      }
      for (const match of content.matchAll(/(?<![\w-])text-(h[1-6]|body-[1-3]|subtitle-[12]|caption|overline|button|tiny)(?![\w-])/g)) {
        typographyClasses.add(`text-${match[1]}`, path, { detail: 'ancienne classe Vuetify' })
      }
      for (const match of content.matchAll(/ITypographyVariant\.(\w+)/g)) {
        const pmClass = TYPOGRAPHY_ENUM[match[1]!]
        if (pmClass) typographyClasses.add(pmClass, path, { detail: `BaseTypography ${match[1]}` })
      }
    }

    // ─── Couleurs écrites en dur ───
    if (!isPalette) {
      for (const match of content.matchAll(HEX_RE)) {
        const { color, alpha } = normalizeHex(match[1]!)
        colors.add(color, path, { detail: alpha ? `opacité ${alpha}` : 'opaque' })
      }
      for (const match of content.matchAll(RGB_RE)) {
        const color = `#${hex2(Number(match[1]))}${hex2(Number(match[2]))}${hex2(Number(match[3]))}`
        const alpha = match[4]
        colors.add(color, path, { detail: alpha && alpha !== '1' ? `opacité ${alpha}` : 'opaque' })
      }
    }

    // ─── Couleurs du thème ───
    for (const match of content.matchAll(/--v-theme-([a-zA-Z0-9-]+)/g)) {
      if (!isPalette && (theme.has(match[1]!) || match[1]!.startsWith('on-'))) themeColors.add(match[1]!, path, { detail: 'CSS var(--v-theme-…)' })
    }
    for (const match of content.matchAll(/\b(?:color|bg-color|base-color|text-color|textColor|slider-color)="([\w-]+)"/g)) {
      if (theme.has(match[1]!)) themeColors.add(match[1]!, path, { detail: 'prop color' })
    }
    for (const match of content.matchAll(/(?<![\w-])(?:bg|text)-([a-zA-Z]\w*)\b(?!-)/g)) {
      if (theme.has(match[1]!)) themeColors.add(match[1]!, path, { detail: 'classe bg-/text-' })
    }
    // Palette fixe utilisée dans le code (PALETTE.pmInk, paletteRgba('pmBlack', 0.5)).
    for (const match of content.matchAll(/PALETTE\.(pm\w+)|paletteRgba\('(pm\w+)'/g)) {
      if (!isPalette) themeColors.add((match[1] ?? match[2])!, path, { detail: 'code PALETTE' })
    }

    // ─── Boutons ───
    for (const match of content.matchAll(BUTTON_RE)) {
      const tag = match[1] === 'VBtn' ? 'v-btn' : match[1]!
      const attrs = match[2] ?? ''
      const variant =
        attribute(attrs, 'variant') ??
        (isBound(attrs, 'variant')
          ? 'variante dynamique'
          : tag === 'PmIconBtn'
            ? 'plain'
            : tag === 'PmBtn'
              ? 'fill'
              : tag === 'PmChip'
                ? 'pastille'
                : 'variante par défaut')
      // Bouton danger (rouge) : un style à part.
      const danger = tag === 'PmBtn' && attribute(attrs, 'tone') === 'danger' ? ' · danger' : ''
      const shape = tag === 'v-btn' && /(?:^|\s):?icon(?=[\s=]|$)/.test(attrs) ? ' · rond (icon)' : ''
      buttons.add(tag, path, { detail: `${variant}${shape}${typeof danger === 'string' ? danger : ''}` })
    }
    for (const match of content.matchAll(NATIVE_BUTTON_RE)) {
      const attrs = match[1] ?? ''
      const staticClass = attribute(attrs, 'class')?.trim().split(/\s+/)[0]
      customButtons.add(staticClass ? `.${staticClass}` : isBound(attrs, 'class') ? '(classe dynamique)' : '(sans classe)', path)
    }

    // ─── Arrondis ───
    const addRadius = (raw: string) => {
      const value = clean(raw)
      if (!value || value.includes('${') || value === 'inherit') return
      // Variable de l'échelle (var(--pm-radius-md)) : comptée à sa valeur réelle.
      const variable = value.match(/^var\(--([\w-]+)\)$/)
      const resolved = variable ? variables.get(variable[1]!) : undefined
      const px = toPx(resolved ? clean(resolved) : value)
      if (px !== undefined && px >= 99) return radii.add('pilule (≥ 99px)', path, { detail: value, px: 999 })
      radii.add(px !== undefined ? `${px}px` : value, path, { detail: value, px })
    }
    for (const match of content.matchAll(/border-radius:\s*([^;}\n]+)/g)) addRadius(match[1]!)
    for (const match of content.matchAll(/borderRadius:\s*['"`]([^'"`]+)['"`]/g)) addRadius(match[1]!)
    for (const match of content.matchAll(/\brounded-(0|sm|lg|xl|pill|circle|shaped)\b/g)) radii.add(`classe rounded-${match[1]}`, path)

    // ─── Ombres ───
    for (const match of content.matchAll(/box-shadow:\s*([^;}]+)/g)) {
      const value = clean(match[1]!)
      if (value && value !== 'none' && !value.includes('${')) shadows.add(value, path)
    }

    // ─── Tailles d'icônes ───
    for (const match of content.matchAll(ICON_RE)) {
      const attrs = match[1] ?? ''
      const size = attribute(attrs, 'size')
      iconSizes.add(size ? (/^\d+$/.test(size) ? `${size}px` : size) : isBound(attrs, 'size') ? 'taille dynamique' : 'par défaut (24px)', path)
    }

    // ─── Opacités ───
    const addOpacity = (raw: string, detail: string) => {
      const variable = raw.match(/^var\(--pm-alpha-(\d+)\)$/)
      const percent = variable ? Number(variable[1]) : Math.round(Number(raw) * 1000) / 10
      if (!variable && !(Number(raw) > 0 && Number(raw) < 1)) return
      opacities.add(`${percent} %`, path, { detail: variable ? 'var(--pm-alpha-…)' : detail, px: percent })
    }
    for (const match of content.matchAll(/rgba\(var\(--v-theme-[\w-]+\),\s*(var\(--pm-alpha-\d+\)|[\d.]+)\)/g)) addOpacity(match[1]!, 'couleur en px/rem')
    for (const match of content.matchAll(/(?<![\w-])opacity\s*:\s*(var\(--pm-alpha-\d+\)|\d*\.?\d+)/g)) addOpacity(match[1]!, 'opacity écrite à la main')
    for (const match of content.matchAll(/paletteRgba\('\w+',\s*([\d.]+)\)/g)) addOpacity(match[1]!, 'code paletteRgba')

    // ─── Points de rupture ───
    for (const match of content.matchAll(/@media[^{]*?\((max|min)-width:\s*(\d+)px\)/g)) {
      breakpoints.add(`${match[1]}-width ${match[2]}px`, path, { px: Number(match[2]) })
    }
    for (const _match of content.matchAll(/\buseDisplay\(\)/g)) breakpoints.add('useDisplay() (mobile < 560px)', path, { px: 560 })
  }

  return {
    generatedAt,
    fileCount: files.length,
    fonts: fonts.list(),
    fontSizes: fontSizes.list(),
    fontWeights: fontWeights.list(),
    typographyClasses: typographyClasses.list(),
    colors: colors.list(),
    themeColors: themeColors.list(),
    buttons: buttons.list(),
    customButtons: customButtons.list(),
    radii: radii.list(),
    shadows: shadows.list(),
    iconSizes: iconSizes.list(),
    breakpoints: breakpoints.list(),
    opacities: opacities.list()
  }
}
