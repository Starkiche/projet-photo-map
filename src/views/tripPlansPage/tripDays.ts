// Un "jour" de bloc n'est jamais stocké : c'est une date calculée entre `item.startDate` et
// `item.endDate` (bornes incluses). Ces deux champs restent des chaînes "DD/MM/YYYY" (même
// convention que partout ailleurs dans les plans de voyage), alors que `dayDate` sur les lieux/
// billets voyage en ISO "YYYY-MM-DD" (colonne DATE native côté backend, tri/comparaison fiables).

// Anciennement dans TripBlockCard.vue — déplacé ici pour être partagé avec TripDayCard.vue.
export const parseDashDate = (value?: string): Date | undefined => {
  if (!value) return undefined
  const parts = value.includes('/') ? value.split('/') : value.split('-')
  if (parts.length !== 3) return undefined
  const [day, month, year] = parts.map(Number)
  if (!day || !month || !year) return undefined
  return new Date(year, month - 1, day)
}

export const dateToISO = (date: Date): string => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// Liste des jours ISO entre deux dates "DD/MM/YYYY" (bornes incluses) — vide si l'une des deux
// dates est absente/invalide ou si la plage est inversée.
export const getDaysBetween = (startDate?: string, endDate?: string): string[] => {
  const start = parseDashDate(startDate)
  const end = parseDashDate(endDate)
  if (!start || !end || start > end) return []
  const days: string[] = []
  const cursor = new Date(start)
  while (cursor <= end) {
    days.push(dateToISO(cursor))
    cursor.setDate(cursor.getDate() + 1)
  }
  return days
}
