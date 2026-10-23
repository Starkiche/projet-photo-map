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

// Dates d'un voyage pour l'affichage (« 7 – 16 juillet 2027 », « 30 juin – 4 juillet 2027 »,
// « Départ le 7 juillet 2027 », « Dates à définir »), à partir des chaînes "DD/MM/YYYY".
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
export const formatTripDates = (startDate?: string, endDate?: string): string => {
  const start = parseDashDate(startDate)
  const end = parseDashDate(endDate)
  const day = (d: Date) => (d.getDate() === 1 ? '1er' : String(d.getDate()))
  const full = (d: Date) => `${day(d)} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`
  if (!start) return end ? `Retour le ${full(end)}` : 'Dates à définir'
  if (!end || end.getTime() === start.getTime()) return end ? `Le ${full(start)}` : `Départ le ${full(start)}`
  if (start.getFullYear() !== end.getFullYear()) return `${full(start)} – ${full(end)}`
  if (start.getMonth() !== end.getMonth()) return `${day(start)} ${MONTHS[start.getMonth()]} – ${full(end)}`
  return `${day(start)} – ${full(end)}`
}

// Durée en jours (bornes incluses), ou null sans les deux dates.
export const tripDurationDays = (startDate?: string, endDate?: string): number | null => {
  const start = parseDashDate(startDate)
  const end = parseDashDate(endDate)
  if (!start || !end || end < start) return null
  return Math.round((end.getTime() - start.getTime()) / 86400000) + 1
}

// Dates possibles pour une étape : pas avant le départ du voyage, ni après son retour s'il est
// renseigné (sinon jusqu'à 3 ans, comme à la création du voyage).
export const tripStageDateBounds = (planStartDate?: string, planEndDate?: string): { min?: Date; max: Date } => ({
  min: parseDashDate(planStartDate),
  max: parseDashDate(planEndDate) ?? new Date(new Date().setFullYear(new Date().getFullYear() + 3))
})

// Message d'erreur si une plage de dates d'étape sort du voyage, sinon null.
export const tripStageDatesError = (start: Date | undefined, end: Date | undefined, planStartDate?: string, planEndDate?: string): string | null => {
  const planStart = parseDashDate(planStartDate)
  const planEnd = parseDashDate(planEndDate)
  const label = (d: Date) => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
  if (planStart && start && start < planStart) return `Les dates ne peuvent pas être avant le départ du voyage (${label(planStart)}).`
  if (planEnd && (end ?? start) && (end ?? start)! > planEnd) return `Les dates ne peuvent pas être après le retour du voyage (${label(planEnd)}).`
  return null
}
