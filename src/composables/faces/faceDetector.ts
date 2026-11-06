// Accès au worker d'analyse des visages (face.worker.ts) : créé au premier besoin, arrêté après une
// minute sans travail pour rendre la mémoire (modèles + calcul : 100 à 200 Mo).
import type { IDetectedFace } from '@/interfaces/IFace'
import type { FaceWorkerMessage, FaceWorkerRequest, FaceWorkerResponse } from './face.worker'

const IDLE_TERMINATE_MS = 60_000

let worker: Worker | null = null
let nextId = 1
let idleTimer: ReturnType<typeof setTimeout> | null = null
const pending = new Map<number, { resolve: (value: FaceWorkerResponse) => void; reject: (error: Error) => void }>()

const terminate = () => {
  worker?.terminate()
  worker = null
  for (const { reject } of pending.values()) reject(new Error('Analyse interrompue'))
  pending.clear()
}

const getWorker = (): Worker => {
  if (worker) return worker
  worker = new Worker(new URL('./face.worker.ts', import.meta.url), { type: 'module' })
  worker.onmessage = (event: MessageEvent<FaceWorkerResponse>) => {
    const entry = pending.get(event.data.id)
    if (!entry) return
    pending.delete(event.data.id)
    entry.resolve(event.data)
    scheduleIdle()
  }
  worker.onerror = () => terminate()
  return worker
}

const scheduleIdle = () => {
  if (idleTimer) clearTimeout(idleTimer)
  idleTimer = setTimeout(() => {
    if (!pending.size) terminate()
  }, IDLE_TERMINATE_MS)
}

const send = (message: FaceWorkerMessage): Promise<FaceWorkerResponse> => {
  const id = nextId++
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    if (idleTimer) clearTimeout(idleTimer)
    getWorker().postMessage({ id, ...message } satisfies FaceWorkerRequest)
  })
}

// Le navigateur sait-il faire tourner l'analyse (worker + OffscreenCanvas + WebGL) ?
export const isFaceDetectionSupported = (): boolean =>
  typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap !== 'undefined'

// Charge les modèles ; rejette si le moteur de calcul n'est pas disponible.
export async function initFaceDetector(): Promise<string> {
  const response = await send({ type: 'init' })
  if (response.error) throw new Error(response.error)
  return response.backend ?? ''
}

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api'

// `photoId` : repli par le serveur si R2 refuse la lecture directe de l'image.
export async function detectFaces(url: string, photoId?: number): Promise<IDetectedFace[]> {
  const relay = photoId
    ? {
        url: new URL(`${API_BASE_URL}/faces/image/${photoId}`, window.location.origin).href,
        token: localStorage.getItem('authToken')
      }
    : undefined
  const response = await send({ type: 'detect', url, relay })
  if (response.error) throw new Error(response.error)
  return response.faces ?? []
}

export const stopFaceDetector = terminate
