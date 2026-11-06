// Reconnaissance des personnes sur ses photos (routes/faces.ts). Les visages sont trouvés et
// décrits dans le navigateur (composables/faces/face.worker.ts, bibliothèque @vladmandic/human) ;
// le serveur ne garde que leur cadre, une petite vignette et leur « empreinte » (vecteur de 1024
// nombres), et fait ici les rapprochements : à qui ressemble ce visage ?
//
// Données strictement privées : tout est rattaché au compte qui possède la photo, jamais montré à
// quelqu'un d'autre, jamais comparé aux visages d'un autre compte.

// Statut d'un visage :
// - unknown : pas encore identifié (« Qui est-ce ? ») ;
// - suggested : ressemble à quelqu'un, à confirmer (« Guillaume ? ») — pas encore dans la recherche ;
// - auto : reconnu automatiquement (très ressemblant) — compte comme la personne, corrigeable ;
// - confirmed : identifié par l'utilisateur — sert de référence pour reconnaître les autres ;
// - ignored : pas un visage, ou personne à ne pas suivre.
export type FaceStatus = 'unknown' | 'suggested' | 'auto' | 'confirmed' | 'ignored'
export const FACE_STATUSES: FaceStatus[] = ['unknown', 'suggested', 'auto', 'confirmed', 'ignored']
// Visages qui comptent comme « la personne » (recherche, nombre de photos).
export const ASSIGNED_STATUSES: FaceStatus[] = ['auto', 'confirmed']

// Seuils de ressemblance (0..1, calcul de `similarity` ci-dessous, le même que celui de la
// bibliothèque). Mesurés sur 39 visages de 8 personnes (novembre 2026) : même personne 0,24..0,66
// (médiane 0,43), personnes différentes 0..0,37 (95 % sous 0,26) ; aucune erreur de reconnaissance
// automatique avec ces valeurs. À ajuster à l'usage.
export const AUTO_SIMILARITY = 0.5
export const SUGGEST_SIMILARITY = 0.38
// Reconnu automatiquement seulement si la 2e personne la plus ressemblante est nettement derrière.
export const AUTO_MARGIN = 0.08
// Références gardées par personne pour la comparaison (visages confirmés les plus récents).
export const MAX_REFERENCES_PER_PERSON = 60

export const DESCRIPTOR_LENGTH = 1024
export const MAX_FACES_PER_PHOTO = 30
export const MAX_PERSON_NAME_LENGTH = 60
// Vignette du visage (JPEG ~96 px envoyé par le navigateur) : plafond par sécurité.
export const MAX_FACE_THUMB_BYTES = 40 * 1024

export interface IFaceBox {
  x: number
  y: number
  w: number
  h: number
}

// Empreinte stockée compressée (BYTEA) : un facteur d'échelle (float32) puis 1 octet signé par
// nombre — 1 028 octets au lieu de 4 096, sans changer les rapprochements de façon visible.
export function encodeDescriptor(values: number[]): Buffer {
  const max = values.reduce((m, v) => Math.max(m, Math.abs(v)), 0) || 1
  const scale = max / 127
  const buffer = Buffer.alloc(4 + values.length)
  buffer.writeFloatLE(scale, 0)
  values.forEach((v, i) => buffer.writeInt8(Math.max(-127, Math.min(127, Math.round(v / scale))), 4 + i))
  return buffer
}

export function decodeDescriptor(buffer: Buffer): Float32Array {
  const scale = buffer.readFloatLE(0)
  const out = new Float32Array(buffer.length - 4)
  for (let i = 0; i < out.length; i++) out[i] = buffer.readInt8(4 + i) * scale
  return out
}

// Ressemblance de deux empreintes, de 0 (rien à voir) à 1 (identiques) : distance euclidienne
// normalisée, comme `human.match.similarity` (ordre 2, multiplicateur 25, plage 0,2..0,8).
export function similarity(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length !== b.length || !a.length) return 0
  let sum = 0
  for (let i = 0; i < a.length; i++) {
    const d = a[i]! - b[i]!
    sum += d * d
  }
  if (sum === 0) return 1
  const root = Math.sqrt(25 * sum)
  const norm = (1 - root / 100 - 0.2) / 0.6
  return Math.max(0, Math.min(1, norm))
}

export interface IPersonReferences {
  personId: number
  descriptors: Float32Array[]
}

export interface IMatch {
  personId: number | null
  status: 'unknown' | 'suggested' | 'auto'
  similarity: number | null
}

// À qui ressemble ce visage, parmi ses personnes (sauf celles déjà écartées pour ce visage) ?
// Ressemblance avec une personne = la meilleure avec l'une de ses références.
export function matchFace(descriptor: Float32Array, people: IPersonReferences[], rejected: number[] = []): IMatch {
  let best = { personId: null as number | null, score: 0 }
  let second = 0
  for (const person of people) {
    if (rejected.includes(person.personId) || !person.descriptors.length) continue
    let score = 0
    for (const ref of person.descriptors) score = Math.max(score, similarity(descriptor, ref))
    if (score > best.score) {
      second = best.score
      best = { personId: person.personId, score }
    } else if (score > second) {
      second = score
    }
  }
  if (best.personId === null || best.score < SUGGEST_SIMILARITY) return { personId: null, status: 'unknown', similarity: null }
  const status = best.score >= AUTO_SIMILARITY && best.score - second >= AUTO_MARGIN ? 'auto' : 'suggested'
  return { personId: best.personId, status, similarity: best.score }
}

// Visage pas encore confirmé, comparé à une personne qui vient de gagner des références : faut-il
// le lui proposer (ou le lui attribuer) à la place de ce qu'il a ?
export function rematchAgainst(
  current: { personId: number | null; status: FaceStatus; similarity: number | null },
  candidate: { personId: number; score: number }
): IMatch | null {
  if (current.status === 'confirmed' || current.status === 'ignored') return null
  if (candidate.score < SUGGEST_SIMILARITY) return null
  const samePerson = current.personId === candidate.personId
  const currentScore = current.similarity ?? 0
  // Déjà proposé / attribué à quelqu'un d'autre de plus ressemblant : on n'y touche pas.
  if (!samePerson && current.personId !== null && candidate.score <= currentScore) return null
  const margin = samePerson || current.personId === null ? Infinity : candidate.score - currentScore
  const status = candidate.score >= AUTO_SIMILARITY && margin >= AUTO_MARGIN ? 'auto' : 'suggested'
  if (samePerson && status === current.status && Math.abs(candidate.score - currentScore) < 0.005) return null
  // Jamais de rétrogradation pour la même personne (déjà reconnu automatiquement).
  if (samePerson && current.status === 'auto' && status === 'suggested') return null
  return { personId: candidate.personId, status, similarity: candidate.score }
}

// Recouvrement de deux cadres (0..1) : après une retouche, on retrouve le même visage pour lui garder
// la personne déjà confirmée.
export function boxOverlap(a: IFaceBox, b: IFaceBox): number {
  const x1 = Math.max(a.x, b.x)
  const y1 = Math.max(a.y, b.y)
  const x2 = Math.min(a.x + a.w, b.x + b.w)
  const y2 = Math.min(a.y + a.h, b.y + b.h)
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1)
  const union = a.w * a.h + b.w * b.h - inter
  return union > 0 ? inter / union : 0
}

// Nom d'une personne : espaces resserrés, 1 à 60 caractères.
export function normalizePersonName(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const name = value.trim().replace(/\s+/g, ' ')
  return name && name.length <= MAX_PERSON_NAME_LENGTH ? name : null
}

const isNear = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= -1 && n <= 2

// Cadre envoyé par le navigateur, en proportions de l'image (0..1) ; un visage coupé par le bord
// déborde un peu : ramené dans l'image.
export function parseBox(value: unknown): IFaceBox | null {
  const box = value as Partial<IFaceBox> | null
  if (!box || !isNear(box.x) || !isNear(box.y) || !isNear(box.w) || !isNear(box.h)) return null
  const x = Math.max(0, box.x)
  const y = Math.max(0, box.y)
  const w = Math.min(box.w - (x - box.x), 1 - x)
  const h = Math.min(box.h - (y - box.y), 1 - y)
  return w > 0 && h > 0 ? { x, y, w, h } : null
}

export function parseDescriptor(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length !== DESCRIPTOR_LENGTH) return null
  return value.every((n) => typeof n === 'number' && Number.isFinite(n)) ? (value as number[]) : null
}

// Vignette « data:image/jpeg;base64,… » → octets (null si absente, invalide ou trop lourde).
export function parseFaceThumb(value: unknown): Buffer | null {
  if (typeof value !== 'string') return null
  const match = /^data:image\/(jpeg|webp|png);base64,([A-Za-z0-9+/=]+)$/.exec(value)
  if (!match) return null
  const bytes = Buffer.from(match[2]!, 'base64')
  return bytes.length && bytes.length <= MAX_FACE_THUMB_BYTES ? bytes : null
}

export function faceThumbDataUrl(bytes: Buffer | null): string | null {
  if (!bytes?.length) return null
  // JPEG (FF D8), WebP (RIFF) ou PNG.
  const mime = bytes[0] === 0xff ? 'image/jpeg' : bytes[0] === 0x52 ? 'image/webp' : 'image/png'
  return `data:${mime};base64,${bytes.toString('base64')}`
}
