// Vidéos d'album : compressées dans le navigateur avant l'envoi (Mediabunny, qui s'appuie sur les
// encodeurs matériels du navigateur — WebCodecs). Sortie : MP4 H.264 720p ~2,5 Mbit/s + AAC, lisible
// partout ; ~6 Mo pour 20 s. Plus une image d'aperçu (JPEG) et les infos lues dans le fichier
// (durée, dimensions, date et position GPS si présentes).
import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  CanvasSink,
  Conversion,
  Input,
  Mp4OutputFormat,
  Output,
  Quality,
  canEncodeAudio,
  canEncodeVideo
} from 'mediabunny'

// Durée maximale par défaut (offre gratuite) ; l'appelant passe celle de son offre (60 s / 3 min).
export const MAX_VIDEO_DURATION_S = 60
const MAX_VIDEO_SIDE = 1280
const VIDEO_BITRATE = 2_500_000
const AUDIO_BITRATE = 128_000
const MAX_FRAME_RATE = 30
const POSTER_SIDE = 1280

export interface ICompressedVideo {
  video: Blob
  poster: Blob
  duration: number
  width: number
  height: number
  date?: string
  // Date du fichier d'origine sur l'appareil (ms).
  lastModified?: number
  latitude?: number
  longitude?: number
  cameraModel?: string
}

export class VideoCompressionError extends Error {
  constructor(
    message: string,
    readonly reason: 'too_long' | 'unsupported' | 'unreadable'
  ) {
    super(message)
  }
}

export const isVideoFile = (file: File) =>
  file.type.startsWith('video/') || /\.(mov|mp4|m4v|webm|3gp)$/i.test(file.name)

// Compression vidéo possible dans ce navigateur (WebCodecs + encodeur H.264).
export const canCompressVideos = async (): Promise<boolean> => {
  if (typeof window === 'undefined' || typeof VideoEncoder === 'undefined') return false
  try {
    return await canEncodeVideo('avc', { width: 1280, height: 720, bitrate: VIDEO_BITRATE })
  } catch {
    return false
  }
}

// Position ISO 6709 (« +48.8566+002.3522+035.000/ ») des métadonnées QuickTime / MP4.
const parseIso6709 = (value: string): { latitude: number; longitude: number } | null => {
  const match = /([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)/.exec(value)
  if (!match) return null
  const latitude = Number(match[1])
  const longitude = Number(match[2])
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180)
    return null
  if (latitude === 0 && longitude === 0) return null
  return { latitude, longitude }
}

// Valeur d'une métadonnée en texte. Les atomes « udta » d'un MP4 (Android / Samsung : « ©xyz » pour
// la position, « ©mdl » pour le modèle…) arrivent bruts (Uint8Array) : décodés en Latin-1, le texte
// utile est entouré de quelques octets de taille / langue, ignorés par les recherches ci-dessous.
const asText = (value: unknown): string | null => {
  if (typeof value === 'string') return value
  if (value instanceof Uint8Array) return new TextDecoder('latin1').decode(value)
  if (Array.isArray(value)) return value.filter((v) => typeof v === 'string').join(' ')
  return null
}

const findLocation = (raw: Record<string, unknown> | undefined) => {
  if (!raw) return null
  // D'abord les clés connues (iPhone : com.apple.quicktime.location.ISO6709 ; Android : ©xyz)…
  for (const [key, value] of Object.entries(raw)) {
    if (!/xyz|location|iso6709|gps/i.test(key)) continue
    const text = asText(value)
    const loc = text ? parseIso6709(text) : null
    if (loc) return loc
  }
  // … puis n'importe quelle valeur au format ISO 6709 (« +48.8566+002.3522/ »).
  for (const value of Object.values(raw)) {
    const text = asText(value)
    if (!text || !/[+-]\d{1,3}\.\d+[+-]\d{1,3}\.\d+/.test(text)) continue
    const loc = parseIso6709(text)
    if (loc) return loc
  }
  return null
}

// Modèle de l'appareil : iPhone (com.apple.quicktime.model, ex. « iPhone 15 Pro »), Android
// (com.android.model, ex. « SM-G780G »), atome « ©mdl » ; à défaut, la marque. Même forme que le
// modèle lu dans l'EXIF des photos.
const cleanText = (text: string) =>
  text
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
const findCameraModel = (raw: Record<string, unknown> | undefined): string | undefined => {
  if (!raw) return undefined
  const pick = (pattern: RegExp) => {
    for (const [key, value] of Object.entries(raw)) {
      if (!pattern.test(key)) continue
      const text = asText(value)
      const cleaned = text ? cleanText(text) : ''
      // Atome brut : quelques octets d'en-tête en tête de chaîne, on garde la partie lisible.
      const readable = cleaned.match(/[A-Za-z0-9][\w .()+-]{1,60}$/)?.[0]?.trim()
      if (readable) return readable
    }
    return undefined
  }
  return (
    pick(/quicktime\.model|android\.model|©mdl|^model$/i) ?? pick(/quicktime\.make|android\.manufacturer|©mak|^make$/i)
  )
}

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2)

const canvasToJpeg = async (canvas: HTMLCanvasElement | OffscreenCanvas): Promise<Blob> => {
  if ('convertToBlob' in canvas) return canvas.convertToBlob({ type: 'image/jpeg', quality: 0.88 })
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('poster'))), 'image/jpeg', 0.88)
  )
}

export const compressVideo = async (
  file: File,
  onProgress?: (progress: number) => void,
  maxDurationSeconds = MAX_VIDEO_DURATION_S
): Promise<ICompressedVideo> => {
  if (!(await canCompressVideos())) {
    throw new VideoCompressionError(
      'Votre navigateur ne permet pas de préparer les vidéos. Essayez avec Chrome, Edge ou Safari à jour.',
      'unsupported'
    )
  }

  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) })
  let duration: number
  let videoTrack
  try {
    duration = await input.computeDuration()
    videoTrack = await input.getPrimaryVideoTrack()
  } catch {
    throw new VideoCompressionError(`« ${file.name} » n'a pas pu être lue.`, 'unreadable')
  }
  if (!videoTrack) throw new VideoCompressionError(`« ${file.name} » ne contient pas de vidéo.`, 'unreadable')
  if (duration > maxDurationSeconds + 0.5) {
    const maxLabel = maxDurationSeconds >= 120 ? `${maxDurationSeconds / 60} min` : `${maxDurationSeconds} s`
    throw new VideoCompressionError(
      `« ${file.name} » dure ${Math.round(duration)} s : ${maxLabel} maximum par vidéo${maxDurationSeconds < 180 ? ' (3 min avec Premium)' : ''}.`,
      'too_long'
    )
  }
  if (!(await videoTrack.canDecode())) {
    throw new VideoCompressionError(
      `Ce navigateur ne sait pas lire le format de « ${file.name} ». Essayez de l'envoyer depuis le téléphone qui l'a filmée.`,
      'unsupported'
    )
  }

  // Date et position lues dans le fichier (avant de les retirer de la version compressée).
  let date: string | undefined
  let location: { latitude: number; longitude: number } | null = null
  let cameraModel: string | undefined
  try {
    const tags = await input.getMetadataTags()
    if (tags.date && !Number.isNaN(tags.date.getTime())) date = tags.date.toISOString().slice(0, 10)
    const raw = tags.raw as Record<string, unknown> | undefined
    location = findLocation(raw)
    cameraModel = findCameraModel(raw)
    // Aide au diagnostic (console du navigateur) : métadonnées trouvées dans la vidéo d'origine.
    console.info('[Vidéo] métadonnées', file.name, { keys: Object.keys(raw ?? {}), location, cameraModel, date })
  } catch {
    // Métadonnées illisibles : la vidéo reste utilisable sans.
  }
  // Sans date dans la vidéo : le serveur essaie le nom du fichier (VID-…-WA…) puis la date du fichier
  // sur l'appareil (`lastModified`, renvoyé ci-dessous), cf. backend lib/photoDate.ts.

  // 720p : grand côté à 1280 px au plus, en gardant les proportions (dimensions paires pour H.264).
  const srcW = videoTrack.displayWidth
  const srcH = videoTrack.displayHeight
  const scale = Math.min(1, MAX_VIDEO_SIDE / Math.max(srcW, srcH))
  const width = even(srcW * scale)
  const height = even(srcH * scale)

  const audioCodec = (await canEncodeAudio('aac')) ? 'aac' : 'opus'
  const target = new BufferTarget()
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target })
  const conversion = await Conversion.init({
    input,
    output,
    tracks: 'primary',
    video: {
      codec: 'avc',
      width,
      height,
      fit: 'contain',
      frameRate: MAX_FRAME_RATE,
      quality: new Quality({ bitrate: VIDEO_BITRATE }),
      forceTranscode: true,
      allowTransformationMetadata: false
    },
    audio: { codec: audioCodec, quality: new Quality({ bitrate: AUDIO_BITRATE }) },
    // Rien de la vidéo d'origine dans le fichier publié (position GPS comprise) : elle est gardée à part.
    tags: {},
    showWarnings: false
  })
  if (!conversion.isValid) {
    throw new VideoCompressionError(`« ${file.name} » n'a pas pu être convertie dans ce navigateur.`, 'unsupported')
  }
  conversion.onProgress = (progress) => onProgress?.(progress)
  await conversion.execute()
  if (!target.buffer) throw new VideoCompressionError(`« ${file.name} » n'a pas pu être convertie.`, 'unreadable')
  const video = new Blob([target.buffer], { type: 'video/mp4' })

  // Image d'aperçu : une image vers le début (pas la toute première, souvent floue ou noire).
  const posterInput = new Input({ formats: ALL_FORMATS, source: new BlobSource(video) })
  const posterTrack = await posterInput.getPrimaryVideoTrack()
  if (!posterTrack) throw new VideoCompressionError(`Aperçu de « ${file.name} » impossible.`, 'unreadable')
  const posterScale = Math.min(1, POSTER_SIDE / Math.max(width, height))
  const sink = new CanvasSink(posterTrack, {
    width: even(width * posterScale),
    height: even(height * posterScale),
    fit: 'contain'
  })
  const frame = (await sink.getCanvas(Math.min(0.6, duration / 3))) ?? (await sink.getCanvas(0))
  if (!frame) throw new VideoCompressionError(`Aperçu de « ${file.name} » impossible.`, 'unreadable')
  const poster = await canvasToJpeg(frame.canvas)

  return {
    video,
    poster,
    duration: Math.round(duration * 10) / 10,
    width,
    height,
    date,
    lastModified: file.lastModified,
    ...(cameraModel && { cameraModel }),
    ...(location ?? {})
  }
}
