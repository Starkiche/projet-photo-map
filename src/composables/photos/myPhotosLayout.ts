// Mise en page de la grille « Toutes mes photos » (MyPhotosPage.vue), calculée uniquement à partir
// de la date de chaque photo : grille carrée groupée par mois, donc la position de chaque case est
// connue d'avance, sans rien charger. Seules les cases à l'écran sont ensuite réellement affichées
// (visibleCells) : 1 600 photos = un grand espace vide de la bonne hauteur, pas 1 600 éléments.

export interface IMyPhotosSection {
  // 'YYYY-MM', ou '' pour les photos sans date (toujours à la fin).
  key: string
  label: string
  // Position (px) du titre du mois dans la grille, puis de sa 1re ligne de photos.
  top: number
  rowsTop: number
  height: number
  // Indice de sa 1re photo dans la liste complète, et nombre de photos.
  start: number
  count: number
}

export interface IMyPhotosLayout {
  columns: number
  cellSize: number
  gap: number
  rowHeight: number
  sections: IMyPhotosSection[]
  totalHeight: number
}

export interface IMyPhotosCell {
  index: number
  top: number
  left: number
}

export const SECTION_HEADER_HEIGHT = 48

const monthFormatter = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })

// « avril 2021 » → « Avril 2021 » ; '' → « Sans date ».
export function monthLabel(key: string): string {
  if (!key) return 'Sans date'
  const [year, month] = key.split('-').map(Number)
  const label = monthFormatter.format(new Date(year!, (month ?? 1) - 1, 1))
  return label.charAt(0).toUpperCase() + label.slice(1)
}

// Taille visée d'une case : ~4 colonnes sur un téléphone, plus sur un écran large.
export function columnsFor(width: number, mobile: boolean): number {
  return Math.max(3, Math.round(width / (mobile ? 100 : 170)))
}

export function computeMyPhotosLayout(dates: string[], width: number, mobile: boolean): IMyPhotosLayout {
  const gap = mobile ? 2 : 4
  const columns = columnsFor(width, mobile)
  const cellSize = Math.max(0, (width - gap * (columns - 1)) / columns)
  // Grille pas encore mesurée (largeur 0) : aucune case.
  const rowHeight = cellSize > 0 ? cellSize + gap : 0
  const sections: IMyPhotosSection[] = []
  let top = 0
  let i = 0
  while (i < dates.length) {
    const key = dates[i]!.slice(0, 7)
    let end = i + 1
    while (end < dates.length && dates[end]!.slice(0, 7) === key) end++
    const count = end - i
    const height = SECTION_HEADER_HEIGHT + Math.ceil(count / columns) * rowHeight
    sections.push({ key, label: monthLabel(key), top, rowsTop: top + SECTION_HEADER_HEIGHT, height, start: i, count })
    top += height
    i = end
  }
  return { columns, cellSize, gap, rowHeight, sections, totalHeight: top }
}

// Mois affichés entre `from` et `to` (px dans la grille), recherche dichotomique (sections triées).
export function visibleSections(layout: IMyPhotosLayout, from: number, to: number): IMyPhotosSection[] {
  const { sections } = layout
  let lo = 0
  let hi = sections.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (sections[mid]!.top + sections[mid]!.height <= from) lo = mid + 1
    else hi = mid
  }
  const result: IMyPhotosSection[] = []
  for (let s = lo; s < sections.length && sections[s]!.top < to; s++) result.push(sections[s]!)
  return result
}

// Cases (photos) dont la ligne recoupe [from, to].
export function visibleCells(layout: IMyPhotosLayout, from: number, to: number): IMyPhotosCell[] {
  const { columns, rowHeight, cellSize, gap } = layout
  const cells: IMyPhotosCell[] = []
  if (!rowHeight) return cells
  for (const section of visibleSections(layout, from, to)) {
    const rows = Math.ceil(section.count / columns)
    const firstRow = Math.max(0, Math.floor((from - section.rowsTop) / rowHeight))
    const lastRow = Math.min(rows - 1, Math.floor((to - section.rowsTop) / rowHeight))
    for (let row = firstRow; row <= lastRow; row++) {
      for (let col = 0; col < columns; col++) {
        const offset = row * columns + col
        if (offset >= section.count) break
        cells.push({
          index: section.start + offset,
          top: section.rowsTop + row * rowHeight,
          left: col * (cellSize + gap)
        })
      }
    }
  }
  return cells
}

// Case d'une photo donnée, où qu'elle soit (photo où a commencé un glissé de sélection, cf.
// useTouchDragSelect : gardée affichée même sortie de l'écran).
export function cellOf(layout: IMyPhotosLayout, index: number): IMyPhotosCell | undefined {
  const { columns, rowHeight, cellSize, gap } = layout
  if (!rowHeight) return undefined
  const section = layout.sections.find((s) => index >= s.start && index < s.start + s.count)
  if (!section) return undefined
  const offset = index - section.start
  return {
    index,
    top: section.rowsTop + Math.floor(offset / columns) * rowHeight,
    left: (offset % columns) * (cellSize + gap)
  }
}

// Mois affiché à une position donnée (bulle de la barre de défilement rapide).
export function sectionAt(layout: IMyPhotosLayout, y: number): IMyPhotosSection | undefined {
  return visibleSections(layout, y, y + 1)[0] ?? layout.sections[layout.sections.length - 1]
}
