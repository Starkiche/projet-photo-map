/// <reference lib="webworker" />
// Analyse des visages d'une photo, hors du fil principal (l'interface reste fluide) : la bibliothèque
// @vladmandic/human trouve les visages (blazeface + facemesh) et calcule leur empreinte (faceres,
// 1024 nombres). Modèles servis par le site (public/models/faces, ~9 Mo, gardés en cache par le
// navigateur), chargés au premier appel. Rien n'est envoyé ailleurs que dans la réponse au fil principal.
import { Human, type Config } from '@vladmandic/human'

import type { IDetectedFace } from '@/interfaces/IFace'

// Grand côté de l'image analysée : assez pour les visages d'une photo de groupe, sans surcharger
// les petits téléphones.
const MAX_SIDE = 1600
// Visage trop petit (px sur l'image analysée) : empreinte peu fiable, ignoré.
const MIN_FACE_PX = 40
const MIN_SCORE = 0.55
const THUMB_SIZE = 96

const config: Partial<Config> = {
  modelBasePath: `${self.location.origin}/models/faces/`,
  backend: 'webgl',
  warmup: 'none',
  cacheSensitivity: 0,
  debug: false,
  filter: { enabled: false },
  gesture: { enabled: false },
  body: { enabled: false },
  hand: { enabled: false },
  object: { enabled: false },
  segmentation: { enabled: false },
  face: {
    enabled: true,
    detector: {
      enabled: true,
      rotation: true,
      maxDetected: 30,
      minConfidence: 0.5,
      minSize: MIN_FACE_PX,
      return: false
    },
    mesh: { enabled: true },
    iris: { enabled: false },
    attention: { enabled: false },
    emotion: { enabled: false },
    description: { enabled: true },
    antispoof: { enabled: false },
    liveness: { enabled: false }
  } as Config['face']
}

let loading: Promise<Human> | null = null

const getHuman = () => {
  loading ??= (async () => {
    const instance = new Human(config)
    await instance.load()
    if (!instance.tf.getBackend()) throw new Error('Moteur de calcul indisponible')
    return instance
  })()
  loading.catch(() => {
    loading = null
  })
  return loading
}

export interface IImageRelay {
  // Image relayée par le serveur (GET /api/faces/image/:photoId) et jeton de connexion.
  url: string
  token: string | null
}

// R2 refuse la lecture directe (règle CORS du bucket absente) : plus d'essai direct pour cette session.
let directBlocked = false

// Image de la photo : directement sur R2 (règle CORS GET), sinon relayée par le serveur. Une version
// déjà en cache sans en-têtes CORS (affichée par une balise <img>) fait échouer la 1re lecture
// directe : on la redemande sans le cache avant de conclure que R2 la refuse.
async function fetchImage(url: string, relay?: IImageRelay): Promise<Blob> {
  if (!directBlocked) {
    for (const cache of ['default', 'reload'] as const) {
      try {
        const response = await fetch(url, { mode: 'cors', cache })
        if (response.ok) return await response.blob()
      } catch {
        // Essai suivant.
      }
    }
    if (relay) directBlocked = true
  }
  if (!relay) throw new Error('Image illisible')
  const response = await fetch(relay.url, { headers: relay.token ? { Authorization: `Bearer ${relay.token}` } : {} })
  if (!response.ok) throw new Error(`Image indisponible (${response.status})`)
  return response.blob()
}

function blobToDataUrl(blob: Blob): string {
  return new FileReaderSync().readAsDataURL(blob)
}

async function cropThumb(source: OffscreenCanvas, box: [number, number, number, number]): Promise<string | null> {
  const [x, y, w, h] = box
  const side = Math.max(w, h) * 1.35
  const cx = x + w / 2
  const cy = y + h / 2
  const canvas = new OffscreenCanvas(THUMB_SIZE, THUMB_SIZE)
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.drawImage(source, cx - side / 2, cy - side / 2, side, side, 0, 0, THUMB_SIZE, THUMB_SIZE)
  try {
    return blobToDataUrl(await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 }))
  } catch {
    return null
  }
}

async function detect(url: string, relay?: IImageRelay): Promise<IDetectedFace[]> {
  const instance = await getHuman()
  const bitmap = await createImageBitmap(await fetchImage(url, relay))
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = new OffscreenCanvas(
    Math.max(1, Math.round(bitmap.width * scale)),
    Math.max(1, Math.round(bitmap.height * scale))
  )
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()

  const result = await instance.detect(canvas)
  const faces: IDetectedFace[] = []
  for (const face of result.face) {
    if (!face.embedding?.length || face.score < MIN_SCORE || Math.min(face.box[2], face.box[3]) < MIN_FACE_PX) continue
    // Cadre ramené dans l'image (un visage coupé par le bord déborde un peu).
    const [rx, ry, rw, rh] = face.boxRaw
    const x = Math.max(0, rx)
    const y = Math.max(0, ry)
    const w = Math.min(rw - (x - rx), 1 - x)
    const h = Math.min(rh - (y - ry), 1 - y)
    if (w <= 0 || h <= 0) continue
    faces.push({
      box: { x, y, w, h },
      descriptor: Array.from(face.embedding, (v) => Math.round(v * 10000) / 10000),
      score: Math.round(face.score * 1000) / 1000,
      thumb: await cropThumb(canvas, face.box)
    })
  }
  return faces
}

export type FaceWorkerMessage = { type: 'detect'; url: string; relay?: IImageRelay } | { type: 'init' }
export type FaceWorkerRequest = FaceWorkerMessage & { id: number }
export type FaceWorkerResponse = { id: number; faces?: IDetectedFace[]; backend?: string; error?: string }

self.onmessage = async (event: MessageEvent<FaceWorkerRequest>) => {
  const message = event.data
  const reply = (data: Omit<FaceWorkerResponse, 'id'>) =>
    self.postMessage({ id: message.id, ...data } satisfies FaceWorkerResponse)
  try {
    if (message.type === 'init') {
      const instance = await getHuman()
      reply({ backend: instance.tf.getBackend() })
    } else {
      reply({ faces: await detect(message.url, message.relay) })
    }
  } catch (error) {
    reply({ error: error instanceof Error ? error.message : String(error) })
  }
}
