import type { IPhoto } from '@/interfaces/IPhoto'

// Jours d'un album où l'on peut écrire une note (onglet Notes, ModalVoyageNotes.vue, VoyageNotes.vue).
// Les notes restent stockées par numéro de jour depuis le début de l'album (« Jour N: texte »).
//  - album d'un mois au plus : tous les jours, du premier au dernier ;
//  - album plus long : seulement les jours qui ont au moins une photo (un album de 3 ans avec
//    30 photos n'a pas un millier de jours vides), plus ceux qui ont déjà une note.
export const LONG_ALBUM_DAYS = 31

export function parseAlbumDate(value: string): Date {
  const [dd, mm, yyyy] = value.split(/[-/]/)
  return new Date(Number(yyyy), Number(mm) - 1, Number(dd))
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// Date d'une photo ("JJ/MM/AAAA" ou ISO) en clé AAAA-MM-JJ
export function photoDateKey(photoDate: string): string {
  const parts = photoDate.split('/')
  if (parts.length === 3) {
    const [dd, mm, yyyy] = parts
    return `${yyyy}-${(mm ?? '').padStart(2, '0')}-${(dd ?? '').padStart(2, '0')}`
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(photoDate)) return photoDate.slice(0, 10)
  const d = new Date(photoDate)
  return isNaN(d.getTime()) ? photoDate : toDateKey(d)
}

export function albumDayCount(startDate: string | undefined, endDate: string | undefined): number {
  if (!startDate || !endDate) return 1
  const diff = Math.round((parseAlbumDate(endDate).getTime() - parseAlbumDate(startDate).getTime()) / 86400000)
  return Math.max(1, diff + 1)
}

export const isLongAlbum = (startDate: string | undefined, endDate: string | undefined) =>
  albumDayCount(startDate, endDate) > LONG_ALBUM_DAYS

// Numéros de jour (1 = premier jour de l'album) ouverts aux notes, dans l'ordre
export function noteDayNumbers(
  startDate: string | undefined,
  endDate: string | undefined,
  photos: Pick<IPhoto, 'date'>[],
  daysWithNotes: number[] = []
): number[] {
  const count = albumDayCount(startDate, endDate)
  const all = Array.from({ length: count }, (_, i) => i + 1)
  if (count <= LONG_ALBUM_DAYS || !startDate) return all
  const start = parseAlbumDate(startDate)
  const photoKeys = new Set(photos.map((p) => photoDateKey(p.date)))
  const kept = new Set(daysWithNotes)
  return all.filter((day) => kept.has(day) || photoKeys.has(toDateKey(addDays(start, day - 1))))
}
