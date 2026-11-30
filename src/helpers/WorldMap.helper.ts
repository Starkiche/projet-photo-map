import { GLOBE_LAND } from '@/views/landingPage/components/globeLand'

// Carte du monde « plate » en SVG (viewBox 0 0 720 360 : longitude → x, latitude → y, 2 unités par
// degré), tracée depuis les contours de globeLand.ts. Un contour qui passe la ligne de changement de
// date est déroulé au lieu de traverser toute la carte : il déborde un peu à gauche ou à droite.
// Sert au petit globe de /bienvenue (LandingGlobeMiniAnim.vue) et à l'aperçu « Globe » d'un profil
// (ProfileMiniMap.vue).
export const WORLD_LAND_PATH = GLOBE_LAND.split(';')
  .map((ring) => {
    const values = ring.split(',').map(Number)
    let x = 0
    let y = 0
    let shift = 0
    let previous = 0
    const points: string[] = []
    for (let i = 0; i < values.length; i += 2) {
      x += values[i]!
      y += values[i + 1]!
      const lon = x / 10 + shift
      if (i > 0 && lon - previous > 180) shift -= 360
      if (i > 0 && lon - previous < -180) shift += 360
      const unwrapped = x / 10 + shift
      previous = unwrapped
      points.push(`${((unwrapped + 180) * 2).toFixed(1)},${((90 - y / 10) * 2).toFixed(1)}`)
    }
    return `M${points.join('L')}Z`
  })
  .join('')

// Position d'un point sur cette carte.
export const worldMapPoint = (lat: number, lng: number): { x: number; y: number } => ({ x: (lng + 180) * 2, y: (90 - lat) * 2 })
