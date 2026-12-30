// Grille « justifiée » (façon Google Photos / Flickr) du détail d'un album sur PC
// (VoyageConsultPage.vue) : des rangées de même hauteur, où chaque photo garde ses proportions et
// où chaque rangée remplit toute la largeur. L'ordre de l'album se lit de gauche à droite, rangée
// par rangée (contrairement à une cascade en colonnes).
//
// Ce module ne fait que regrouper les photos en rangées : le gabarit répartit ensuite la largeur
// au pixel près avec flexbox (flex-grow = proportions de la photo), sans arrondi à gérer ici.

export interface IJustifiedRow {
  // Indice de la 1re photo de la rangée dans la liste, et nombre de photos.
  start: number
  count: number
  // Hauteur de la rangée (px) : calculée pour remplir la largeur, sauf pour la dernière rangée
  // incomplète, laissée à la hauteur visée et alignée à gauche (pas étirée).
  height: number
  filled: boolean
}

// Bornes des proportions (largeur / hauteur) : un panorama très étiré ou une capture d'écran très
// haute écraseraient sinon toute leur rangée.
const MIN_RATIO = 0.5
const MAX_RATIO = 3

// Proportions d'une photo, carré si ses dimensions sont inconnues (anciennes photos sans EXIF).
export function photoRatio(width?: number, height?: number): number {
  if (!width || !height) return 1
  return Math.min(MAX_RATIO, Math.max(MIN_RATIO, width / height))
}

// Hauteur visée des rangées selon la largeur de la grille : des vignettes plus grandes sur grand écran.
export function targetRowHeight(width: number): number {
  if (width >= 1400) return 340
  if (width >= 1000) return 290
  return 240
}

// Hauteur d'une rangée de proportions `ratioSum` (et `count` photos) qui remplit exactement `width`.
const rowHeightFor = (width: number, gap: number, ratioSum: number, count: number) =>
  (width - gap * (count - 1)) / ratioSum

// Hauteur (px réels de l'écran) jusqu'où la miniature de rangée, haute de 640 px, reste nette.
const ROW_THUMB_MAX_HEIGHT = 760

// Image d'une case de la grille : la miniature de rangée, sauf si la rangée est trop haute pour elle
// (panorama seul sur sa rangée, écran très dense) ou si elle n'est pas encore générée.
export function justifiedPhotoSrc(photo: { rowThumb?: string; url: string; full: string }, rowHeight: number, pixelRatio = window.devicePixelRatio || 1): string {
  return (rowHeight * pixelRatio <= ROW_THUMB_MAX_HEIGHT && photo.rowThumb) || photo.url || photo.full
}

export function computeJustifiedRows(ratios: number[], width: number, targetHeight: number, gap: number): IJustifiedRow[] {
  const rows: IJustifiedRow[] = []
  // Grille pas encore mesurée : aucune rangée.
  if (width <= 0 || targetHeight <= 0) return rows
  let start = 0
  let ratioSum = 0
  for (let i = 0; i < ratios.length; i++) {
    ratioSum += ratios[i]!
    const count = i - start + 1
    // La rangée déborde à la hauteur visée : on la ferme, avec ou sans cette dernière photo — celle
    // des deux dont la hauteur est la plus proche de la hauteur visée.
    if (ratioSum * targetHeight + gap * (count - 1) < width) continue
    const withLast = rowHeightFor(width, gap, ratioSum, count)
    const withoutSum = ratioSum - ratios[i]!
    const withoutLast = count > 1 ? rowHeightFor(width, gap, withoutSum, count - 1) : Infinity
    if (Math.abs(withoutLast - targetHeight) < Math.abs(withLast - targetHeight)) {
      rows.push({ start, count: count - 1, height: withoutLast, filled: true })
      start = i
      ratioSum = ratios[i]!
      // La photo reportée peut à elle seule remplir une rangée (panorama sur une grille étroite).
      if (ratioSum * targetHeight >= width) {
        rows.push({ start, count: 1, height: rowHeightFor(width, gap, ratioSum, 1), filled: true })
        start = i + 1
        ratioSum = 0
      }
    } else {
      rows.push({ start, count, height: withLast, filled: true })
      start = i + 1
      ratioSum = 0
    }
  }
  if (start < ratios.length) {
    rows.push({ start, count: ratios.length - start, height: targetHeight, filled: false })
  }
  return rows
}
