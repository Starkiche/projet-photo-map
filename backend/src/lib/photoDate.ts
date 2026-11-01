// Date (et heure) d'une photo ou vidéo envoyée, par ordre de fiabilité :
//   1. date de prise de vue lue dans le fichier (EXIF, métadonnées vidéo) ;
//   2. date écrite dans le nom du fichier : WhatsApp, Messenger / Facebook, Android, captures
//      d'écran… WhatsApp et Messenger retirent les EXIF des photos envoyées, il ne reste souvent que ça ;
//   3. date du fichier sur l'appareil (`lastModified` envoyé par le navigateur) : pour une photo reçue
//      par messagerie, en général le moment où elle a été reçue, donc proche de la vraie date ;
//   4. à défaut, le jour de l'envoi.
// Les heures sont celles de l'appareil (pas de fuseau dans les noms de fichiers) ; un horodatage
// (Facebook, lastModified) est converti à l'heure de Paris.

export interface PhotoDate {
  date: string // YYYY-MM-DD
  time?: string // HH:MM:SS
}

const TIME_ZONE = 'Europe/Paris'
const MIN_YEAR = 1990

const pad = (n: number) => String(n).padStart(2, '0')

// Composants plausibles (vraie date du calendrier, pas dans le futur) → date, sinon null.
function build(year: number, month: number, day: number, time?: [number, number, number], now = Date.now()): PhotoDate | null {
  if (year < MIN_YEAR || month < 1 || month > 12 || day < 1) return null
  const utc = new Date(Date.UTC(year, month - 1, day))
  if (utc.getUTCMonth() !== month - 1 || utc.getUTCDate() !== day) return null
  // Un jour de marge : décalage horaire entre l'appareil et le serveur.
  if (utc.getTime() > now + 86_400_000) return null
  const date = `${year}-${pad(month)}-${pad(day)}`
  if (!time) return { date }
  const [hh, mi, ss] = time
  if (hh > 23 || mi > 59 || ss > 59) return { date }
  return { date, time: `${pad(hh)}:${pad(mi)}:${pad(ss)}` }
}

// Horodatage (ms) → date et heure à Paris.
export function dateFromTimestamp(ms: number, now = Date.now()): PhotoDate | null {
  if (!Number.isFinite(ms) || ms <= 0) return null
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    })
      .formatToParts(new Date(ms))
      .map((p) => [p.type, p.value])
  )
  return build(Number(parts.year), Number(parts.month), Number(parts.day), [Number(parts.hour), Number(parts.minute), Number(parts.second)], now)
}

type Match = (m: RegExpMatchArray, now: number) => PhotoDate | null
const n = (s: string | undefined) => Number(s)
const withTime: Match = (m, now) => build(n(m[1]), n(m[2]), n(m[3]), [n(m[4]), n(m[5]), n(m[6])], now)
const dateOnly: Match = (m, now) => build(n(m[1]), n(m[2]), n(m[3]), undefined, now)

// Du plus précis au plus général ; `(?<!\d)` / `(?!\d)` : jamais au milieu d'un nombre plus long.
const FILENAME_PATTERNS: [RegExp, Match][] = [
  // Facebook / Messenger téléchargé : FB_IMG_1681571234567.jpg (horodatage en ms)
  [/FB_IMG_(\d{13})(?!\d)/i, (m, now) => dateFromTimestamp(n(m[1]), now)],
  // WhatsApp ordinateur / web : « WhatsApp Image 2023-04-15 at 14.32.10.jpeg » (ou « à » en français),
  // macOS : « Capture d'écran 2023-04-15 à 14.32.10 », « Screenshot 2023-04-15 at 14.32.10 »,
  // Samsung récent : Screenshot_2023-04-15-14-32-10-123_com.whatsapp.jpg
  [/(?<!\d)((?:19|20)\d{2})-(\d{2})-(\d{2})(?:[ _-]|\s+(?:at|à)\s+)(\d{1,2})[.:h-](\d{2})[.:-](\d{2})(?!\d)/i, withTime],
  // Android, Samsung, Pixel, captures : 20230415_143210.jpg, IMG_20230415_143210.jpg,
  // PXL_20230415_143210123.jpg, VID_20230415_143210.mp4, Screenshot_20230415-143210.png
  [/(?<!\d)((?:19|20)\d{2})(\d{2})(\d{2})[_-](\d{2})(\d{2})(\d{2})\d{0,3}(?!\d)/, withTime],
  // Oppo, Realme, Xiaomi… : IMG20230415143210.jpg (exactement 14 chiffres)
  [/(?<!\d)((?:19|20)\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?!\d)/, withTime],
  // WhatsApp téléphone : IMG-20230415-WA0012.jpg, VID-20230415-WA0003.mp4 (jour seulement)
  [/(?<!\d)((?:19|20)\d{2})(\d{2})(\d{2})-WA\d/i, dateOnly],
  // Date seule : photo 2023-04-15.jpg, 2023_04_15.jpg
  [/(?<!\d)((?:19|20)\d{2})[-_](\d{2})[-_](\d{2})(?!\d)/, dateOnly],
  // Date seule compacte : photo_20230415.jpg (exactement 8 chiffres)
  [/(?<!\d)((?:19|20)\d{2})(\d{2})(\d{2})(?!\d)/, dateOnly]
]

export function dateFromFilename(filename: string, now = Date.now()): PhotoDate | null {
  // Messenger sur téléphone : received_1234567890123456.jpeg — un identifiant, pas une date.
  if (/^received_\d+/i.test(filename)) return null
  for (const [pattern, toDate] of FILENAME_PATTERNS) {
    const match = filename.match(pattern)
    const result = match ? toDate(match, now) : null
    if (result) return result
  }
  return null
}

// Date retenue pour une photo envoyée (cf. ordre en tête de fichier). `fromFile` : date lue dans le
// fichier ('' si absente) ; `lastModified` : date du fichier sur l'appareil (ms), si connue.
export function resolvePhotoDate(
  fromFile: { date?: string; time?: string },
  filename: string,
  lastModified?: number | null,
  now = Date.now()
): { date: string; takenTime?: string } {
  const candidates = [
    fromFile.date && /^\d{4}-\d{2}-\d{2}$/.test(fromFile.date) ? { date: fromFile.date, time: fromFile.time || undefined } : null,
    () => dateFromFilename(filename, now),
    () => (lastModified ? dateFromTimestamp(lastModified, now) : null)
  ]
  for (const candidate of candidates) {
    const found = typeof candidate === 'function' ? candidate() : candidate
    if (found) return { date: found.date, ...(found.time && { takenTime: found.time }) }
  }
  return { date: new Date(now).toISOString().slice(0, 10) }
}

// `lastModified` reçu du navigateur (nombre ou chaîne), sinon null.
export const parseLastModified = (value: unknown): number | null => {
  const ms = typeof value === 'number' ? value : typeof value === 'string' && value !== '' ? Number(value) : NaN
  return Number.isFinite(ms) && ms > 0 ? ms : null
}

// Date saisie à la main (« Changer la date ») : YYYY-MM-DD, vraie date du calendrier, pas dans le futur.
export function isValidPhotoDate(value: string, now = Date.now()): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  return !!match && build(Number(match[1]), Number(match[2]), Number(match[3]), undefined, now) !== null
}
