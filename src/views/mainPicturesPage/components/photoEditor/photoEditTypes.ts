// Éditeur de photo : réglages (enregistrés côté serveur pour rouvrir l'éditeur là où on l'avait
// laissé), filtres prédéfinis et géométrie partagée entre le rendu (photoEditRenderer.ts) et le
// cadre de recadrage (PhotoEditorCropOverlay.vue).

export interface IPhotoEditAdjustments {
  exposure: number
  brightness: number
  contrast: number
  highlights: number
  shadows: number
  saturation: number
  vibrance: number
  temperature: number
  sharpness: number
  vignette: number
}

export type AdjustmentKey = keyof IPhotoEditAdjustments

// Rectangle de recadrage, en fraction (0..1) du cadre : l'image après rotation par quart de tour,
// miroir et redressement.
export interface ICropRect {
  x: number
  y: number
  w: number
  h: number
}

export type AspectId = 'free' | 'original' | '1:1' | '4:5' | '3:2' | '4:3' | '16:9' | '9:16'

export interface IPhotoEditSettings {
  version: 1
  // Quarts de tour dans le sens horaire.
  rotation: 0 | 1 | 2 | 3
  flipH: boolean
  flipV: boolean
  // Redressement, en degrés (-45..45, sens horaire).
  straighten: number
  aspect: AspectId
  crop: ICropRect
  adjust: IPhotoEditAdjustments
  filter: { id: string | null; intensity: number }
  // Vidéo : passage gardé (secondes) et son coupé.
  trim?: { start: number; end: number }
  muted?: boolean
}

export const FULL_CROP: ICropRect = { x: 0, y: 0, w: 1, h: 1 }

export const DEFAULT_ADJUSTMENTS: IPhotoEditAdjustments = {
  exposure: 0,
  brightness: 0,
  contrast: 0,
  highlights: 0,
  shadows: 0,
  saturation: 0,
  vibrance: 0,
  temperature: 0,
  sharpness: 0,
  vignette: 0
}

export const defaultSettings = (): IPhotoEditSettings => ({
  version: 1,
  rotation: 0,
  flipH: false,
  flipV: false,
  straighten: 0,
  aspect: 'free',
  crop: { ...FULL_CROP },
  adjust: { ...DEFAULT_ADJUSTMENTS },
  filter: { id: null, intensity: 1 }
})

// Réglages enregistrés : complétés par les valeurs par défaut (champ ajouté après coup, etc.).
export const normalizeSettings = (value: unknown): IPhotoEditSettings => {
  const base = defaultSettings()
  if (!value || typeof value !== 'object') return base
  const v = value as Partial<IPhotoEditSettings>
  return {
    ...base,
    ...v,
    version: 1,
    crop: { ...base.crop, ...(v.crop ?? {}) },
    adjust: { ...base.adjust, ...(v.adjust ?? {}) },
    filter: { ...base.filter, ...(v.filter ?? {}) }
  }
}

const isFullCrop = (c: ICropRect) => Math.abs(c.x) < 1e-4 && Math.abs(c.y) < 1e-4 && Math.abs(c.w - 1) < 1e-4 && Math.abs(c.h - 1) < 1e-4

// Aucune retouche (image identique à l'original).
export const isIdentity = (s: IPhotoEditSettings): boolean =>
  s.rotation === 0 &&
  !s.flipH &&
  !s.flipV &&
  s.straighten === 0 &&
  isFullCrop(s.crop) &&
  Object.values(s.adjust).every((v) => v === 0) &&
  (!s.filter.id || s.filter.intensity === 0)

// --- Outils de réglage (ordre d'affichage, groupes) ---

export interface IAdjustmentTool {
  key: AdjustmentKey
  label: string
  group: 'Lumière' | 'Couleur' | 'Détails'
  // Curseur de 0 à 100 (netteté) ou de -100 à 100.
  min: number
}

export const ADJUSTMENT_TOOLS: IAdjustmentTool[] = [
  { key: 'exposure', label: 'Exposition', group: 'Lumière', min: -100 },
  { key: 'brightness', label: 'Luminosité', group: 'Lumière', min: -100 },
  { key: 'contrast', label: 'Contraste', group: 'Lumière', min: -100 },
  { key: 'highlights', label: 'Hautes lumières', group: 'Lumière', min: -100 },
  { key: 'shadows', label: 'Ombres', group: 'Lumière', min: -100 },
  { key: 'saturation', label: 'Saturation', group: 'Couleur', min: -100 },
  { key: 'vibrance', label: 'Vibrance', group: 'Couleur', min: -100 },
  { key: 'temperature', label: 'Température', group: 'Couleur', min: -100 },
  { key: 'sharpness', label: 'Netteté', group: 'Détails', min: 0 },
  { key: 'vignette', label: 'Vignettage', group: 'Détails', min: -100 }
]

// --- Filtres prédéfinis : des combinaisons des réglages, plus noir et blanc / sépia / délavé ---

export interface IFilterParams extends Partial<IPhotoEditAdjustments> {
  grayscale?: number
  sepia?: number
  fade?: number
}

export interface IPhotoFilter {
  id: string
  label: string
  params: IFilterParams
}

export const PHOTO_FILTERS: IPhotoFilter[] = [
  { id: 'natural', label: 'Naturel+', params: { contrast: 0.1, vibrance: 0.3, shadows: 0.12 } },
  { id: 'vivid', label: 'Vif', params: { saturation: 0.3, contrast: 0.2, vibrance: 0.2 } },
  { id: 'warm', label: 'Chaud', params: { temperature: 0.45, saturation: 0.05 } },
  { id: 'cool', label: 'Froid', params: { temperature: -0.45, contrast: 0.05 } },
  { id: 'bw', label: 'Noir & blanc', params: { grayscale: 1, contrast: 0.1 } },
  { id: 'bw-contrast', label: 'N&B contrasté', params: { grayscale: 1, contrast: 0.45, shadows: -0.1 } },
  { id: 'sepia', label: 'Sépia', params: { sepia: 0.85, contrast: 0.05 } },
  { id: 'vintage', label: 'Vintage', params: { sepia: 0.3, fade: 0.5, saturation: -0.2, temperature: 0.2, vignette: 0.3 } },
  { id: 'film', label: 'Film', params: { fade: 0.35, contrast: 0.15, saturation: -0.1, temperature: 0.1, vignette: 0.15 } },
  { id: 'fade', label: 'Délavé', params: { fade: 0.7, contrast: -0.15, saturation: -0.15 } }
]

// Valeurs finales passées au rendu : réglages de l'utilisateur + filtre (selon son intensité).
export interface IRenderParams extends IPhotoEditAdjustments {
  grayscale: number
  sepia: number
  fade: number
}

export const NEUTRAL_PARAMS: IRenderParams = { ...DEFAULT_ADJUSTMENTS, grayscale: 0, sepia: 0, fade: 0 }

export const renderParams = (s: IPhotoEditSettings, filterOverride?: IPhotoFilter | null): IRenderParams => {
  const filter = filterOverride !== undefined ? filterOverride : PHOTO_FILTERS.find((f) => f.id === s.filter.id) ?? null
  const intensity = filterOverride !== undefined ? 1 : s.filter.intensity
  const out: IRenderParams = { ...NEUTRAL_PARAMS, ...s.adjust }
  if (filter) {
    for (const [key, value] of Object.entries(filter.params) as [keyof IRenderParams, number][]) {
      out[key] = out[key] + value * intensity
    }
  }
  for (const key of Object.keys(out) as (keyof IRenderParams)[]) {
    const min = key === 'sharpness' || key === 'grayscale' || key === 'sepia' || key === 'fade' ? 0 : -1
    out[key] = Math.min(1, Math.max(min, out[key]))
  }
  return out
}

// --- Géométrie ---

export const ASPECTS: { id: AspectId; label: string }[] = [
  { id: 'free', label: 'Libre' },
  { id: 'original', label: 'Original' },
  { id: '1:1', label: '1:1' },
  { id: '4:5', label: '4:5' },
  { id: '3:2', label: '3:2' },
  { id: '4:3', label: '4:3' },
  { id: '16:9', label: '16:9' },
  { id: '9:16', label: '9:16' }
]

// Taille du cadre (image après quarts de tour) pour une image source de `srcW` × `srcH`.
export const frameSize = (srcW: number, srcH: number, rotation: number) =>
  rotation % 2 === 1 ? { width: srcH, height: srcW } : { width: srcW, height: srcH }

// Rapport largeur / hauteur imposé (en pixels), ou null pour un cadrage libre.
export const aspectRatio = (aspect: AspectId, frameW: number, frameH: number): number | null => {
  if (aspect === 'free') return null
  if (aspect === 'original') return frameW / frameH
  const [w, h] = aspect.split(':').map(Number)
  return w! / h!
}

// Plus grand rectangle centré au rapport `ratio` dans le cadre (fractions du cadre).
export const centeredCrop = (ratio: number | null, frameW: number, frameH: number): ICropRect => {
  if (!ratio) return { ...FULL_CROP }
  const frameRatio = frameW / frameH
  const w = frameRatio > ratio ? ratio / frameRatio : 1
  const h = frameRatio > ratio ? 1 : frameRatio / ratio
  return { x: (1 - w) / 2, y: (1 - h) / 2, w, h }
}

// Agrandissement nécessaire pour qu'une image redressée de `angleDeg` couvre tout le cadre (pas de
// coins vides).
export const coverScale = (frameW: number, frameH: number, angleDeg: number) => {
  const a = Math.abs((angleDeg * Math.PI) / 180)
  return Math.cos(a) + Math.max(frameW / frameH, frameH / frameW) * Math.sin(a)
}

// Taille en pixels de l'image finale.
export const outputSize = (s: IPhotoEditSettings, srcW: number, srcH: number) => {
  const frame = frameSize(srcW, srcH, s.rotation)
  return {
    width: Math.max(1, Math.round(s.crop.w * frame.width)),
    height: Math.max(1, Math.round(s.crop.h * frame.height))
  }
}
