// Charte graphique : palette fixe de l'appli, seule source des couleurs (en plus des couleurs du
// thème qui changent entre clair et sombre : primary, surface, on-surface…, cf. plugins/vuetify.ts).
// Ajoutée telle quelle aux deux thèmes Vuetify : mêmes valeurs en clair et en sombre, pour les
// éléments qui ne changent pas avec le thème (photos, illustrations, cartes blanches des animations,
// fonds sombres fixes). Utilisation :
//  - CSS : rgb(var(--v-theme-pmInk)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)) ;
//  - props Vuetify : color="pmWhite" ;
//  - code : PALETTE.pmInk (valeur hex, aussi pour les cartes, le canvas, Cesium…).
// Les palettes de données (catégories des finances, types d'adresses, motifs des tranches
// d'albums, couleurs proposées à l'utilisateur, logos de marques, drapeaux) ont leur propre fichier.
// Correspondance d'une couleur quelconque : nearestPaletteColor (écart perceptuel, Lab).

export const PALETTE = {
  // Neutres
  pmBlack: '#000000',
  pmWhite: '#ffffff',
  pmInk: '#1d1d20',
  pmGraphite: '#2f3033',
  pmSlate: '#57606a',
  pmGray: '#8a8f96',
  pmSilver: '#cfd1d4',
  pmMist: '#e6e6e2',
  pmPaper: '#f6f5f2',
  // Verts
  pmForestDeep: '#101a0e',
  pmForest: '#2f3f28',
  pmSage: '#6c8a5c',
  pmLeaf: '#9fd49a',
  pmMint: '#d6e9c4',
  pmGreen: '#2e7d32',
  pmEmerald: '#22a05a',
  pmLime: '#c0d92c',
  // Bleus
  pmNight: '#0b1433',
  pmNavy: '#23406b',
  pmBlue: '#3b6ea8',
  pmIndigo: '#3f51b5',
  pmSky: '#38a1e8',
  pmMapBlue: '#1976d2',
  pmWater: '#aad3df',
  // Chauds
  pmUmber: '#3b2c07',
  pmBronze: '#8f6c3f',
  pmOchre: '#a8781f',
  pmTan: '#d4c19a',
  pmGold: '#c9a24a',
  pmGoldLight: '#e2bf66',
  pmHoney: '#ffd68c',
  pmCream: '#ffecd6',
  // Tuile du logo (icône de l'app, favicon.svg, AppLogoMark.vue).
  pmLinen: '#f9ebd7',
  pmParchment: '#f3eee2',
  pmOrange: '#f39c32',
  pmAmber: '#ef6c00',
  pmYellow: '#f5b400',
  pmRust: '#c2652a',
  // Bois (étagères de la bibliothèque d'albums, LibraryShelves.vue)
  pmWoodLight: '#cf9f6a',
  pmWood: '#9a6a3e',
  pmWoodDark: '#6e4826',
  pmWoodDeep: '#4f3219',
  // Rouges
  pmRed: '#e0262b',
  pmCoral: '#e5484d',
  pmBrick: '#c0453b',
  pmWine: '#8a1f1f',
  pmRose: '#f2a99f',
  // Violets
  pmViolet: '#7c3aed',
  pmPlum: '#8a5a9e',
  pmGrape: '#4c1d95',
  pmLavender: '#c4b5fd'
} as const

export type IPaletteColor = keyof typeof PALETTE

// Familles, pour l'affichage dans la charte.
export const PALETTE_FAMILIES: { label: string; colors: IPaletteColor[] }[] = [
  { label: 'Neutres', colors: ['pmBlack', 'pmInk', 'pmGraphite', 'pmSlate', 'pmGray', 'pmSilver', 'pmMist', 'pmPaper', 'pmWhite'] },
  { label: 'Verts', colors: ['pmForestDeep', 'pmForest', 'pmGreen', 'pmEmerald', 'pmSage', 'pmLeaf', 'pmLime', 'pmMint'] },
  { label: 'Bleus', colors: ['pmNight', 'pmNavy', 'pmIndigo', 'pmBlue', 'pmMapBlue', 'pmSky', 'pmWater'] },
  {
    label: 'Chauds',
    colors: ['pmUmber', 'pmBronze', 'pmOchre', 'pmGold', 'pmGoldLight', 'pmTan', 'pmHoney', 'pmCream', 'pmLinen', 'pmParchment', 'pmRust', 'pmAmber', 'pmOrange', 'pmYellow']
  },
  { label: 'Bois', colors: ['pmWoodDeep', 'pmWoodDark', 'pmWood', 'pmWoodLight'] },
  { label: 'Rouges', colors: ['pmWine', 'pmBrick', 'pmRed', 'pmCoral', 'pmRose'] },
  { label: 'Violets', colors: ['pmGrape', 'pmViolet', 'pmPlum', 'pmLavender'] }
]

// ─── Correspondance ───
const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number]

const labOf = (hex: string): [number, number, number] => {
  const [r, g, b] = rgbOf(hex).map((value) => {
    const c = value / 255
    return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92
  }) as [number, number, number]
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047
  const y = r * 0.2126 + g * 0.7152 + b * 0.0722
  const z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))]
}

// Écart perceptuel entre deux couleurs (ΔE 1976) : < 2 invisible, < 10 proche, > 20 différente.
export const colorDeltaE = (a: string, b: string): number => {
  const [l1, a1, b1] = labOf(a)
  const [l2, a2, b2] = labOf(b)
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2)
}

// « #ABC » / « #aabbccdd » → « #aabbcc ».
export const normalizeHexColor = (raw: string): string => {
  let hex = raw.replace('#', '').toLowerCase()
  if (hex.length <= 4) hex = [...hex].map((char) => char + char).join('')
  return `#${hex.slice(0, 6)}`
}

// Couleur de la palette la plus proche d'une couleur hex.
export const nearestPaletteColor = (hex: string): { name: IPaletteColor; deltaE: number } => {
  const target = normalizeHexColor(hex)
  let best: { name: IPaletteColor; deltaE: number } = { name: 'pmBlack', deltaE: Infinity }
  for (const [name, value] of Object.entries(PALETTE) as [IPaletteColor, string][]) {
    const deltaE = colorDeltaE(target, value)
    if (deltaE < best.deltaE) best = { name, deltaE }
  }
  return best
}

// Couleur de la palette avec une opacité, pour le code (canvas, cartes…) : « rgba(r, g, b, a) ».
export const paletteRgba = (name: IPaletteColor, alpha: number): string => `rgba(${rgbOf(PALETTE[name]).join(', ')}, ${alpha})`

// Fichiers qui définissent des palettes de données (chacune sa seule source) : leurs couleurs ne
// sont pas ramenées à la palette.
export const DATA_PALETTE_FILES = [
  'views/adminFinancesPage/helpers/financePalette.ts',
  'views/adressesPage/adresseTypeConfig.ts',
  'views/voyagesPage/constants/spinePatterns.ts',
  'views/voyagesPage/components/ModalSpineCustomizer.vue',
  'views/adminPage/AdminResourcesPage.vue',
  'views/registerPage/RegisterPage.vue',
  'views/landingPage/components/LandingFranceAnim.vue'
]
