import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import {
  detectFaces,
  initFaceDetector,
  isFaceDetectionSupported,
  stopFaceDetector
} from '@/composables/faces/faceDetector'
import type { IFacesStatus } from '@/interfaces/IFace'
import {
  getFacesStatus,
  getPhotosToScan,
  saveScanResults,
  setFacesEnabled,
  type IScanResult
} from '@/services/facesService'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

// Analyse des visages de ses photos, en arrière-plan, dans le navigateur (composables/faces) :
// photos jamais analysées (ou retouchées depuis), plus récentes d'abord, par petits lots envoyés au
// serveur. Se met en pause quand l'onglet est caché et reprend tout seul. Une photo ouverte dans le
// visualiseur, ou qu'on vient d'envoyer, passe avant les autres (`scanPhotos`).

const FETCH_BATCH = 20
const SAVE_BATCH = 5
// Photo qui échoue (image illisible…) : laissée de côté jusqu'au rechargement de la page.
const failedIds = new Set<number>()

export const useFaceScanStore = defineStore('faceScan', () => {
  const status = ref<IFacesStatus | null>(null)
  const running = ref(false)
  // Photos analysées pendant cette session (progression).
  const doneInSession = ref(0)
  const unsupported = ref(false)
  const lastError = ref('')

  let stopRequested = false
  let loop: Promise<void> | null = null
  const priority: number[] = []
  // Nombre max de photos du « reste » à analyser avant de s'arrêter (null : tout).
  let budget: number | null = null
  let newPhotosTimer: ReturnType<typeof setTimeout> | null = null

  const enabled = computed(() => status.value?.enabled === true)
  const remaining = computed(() => (status.value ? Math.max(0, status.value.total - status.value.scanned) : 0))

  const refreshStatus = async () => {
    try {
      status.value = await getFacesStatus()
    } catch {
      // Gardé tel quel.
    }
    return status.value
  }

  const waitVisible = () =>
    document.visibilityState === 'visible'
      ? Promise.resolve()
      : new Promise<void>((resolve) => {
          const onChange = () => {
            if (document.visibilityState !== 'visible') return
            document.removeEventListener('visibilitychange', onChange)
            resolve()
          }
          document.addEventListener('visibilitychange', onChange)
        })

  const flush = async (results: IScanResult[]) => {
    if (!results.length) return
    const batch = results.splice(0, results.length)
    const saved = await saveScanResults(batch)
    if (status.value) status.value = { ...status.value, scanned: status.value.scanned + saved.scanned.length }
    bus.emit(EventBusName.FACES_UPDATED, { photoIds: saved.scanned, faces: saved.faces })
  }

  const run = async () => {
    running.value = true
    lastError.value = ''
    const results: IScanResult[] = []
    try {
      await initFaceDetector()
      while (!stopRequested) {
        await waitVisible()
        const wanted = priority.splice(0, FETCH_BATCH)
        if (!wanted.length && budget !== null && budget <= 0) break
        const limit = wanted.length ? wanted.length : Math.min(FETCH_BATCH, budget ?? FETCH_BATCH)
        const photos = (await getPhotosToScan(limit + failedIds.size, wanted.length ? wanted : undefined)).filter(
          (p) => !failedIds.has(p.id)
        )
        if (!photos.length) {
          if (wanted.length) continue
          break
        }
        for (const photo of photos.slice(0, Math.max(limit, wanted.length))) {
          if (stopRequested) break
          await waitVisible()
          try {
            results.push({ photoId: photo.id, src: photo.url, faces: await detectFaces(photo.url, photo.id) })
          } catch (error) {
            failedIds.add(photo.id)
            lastError.value = error instanceof Error ? error.message : String(error)
            continue
          }
          doneInSession.value++
          if (!wanted.length && budget !== null) budget--
          // Une photo demandée (visualiseur) : envoyée tout de suite.
          if (results.length >= SAVE_BATCH || wanted.length) await flush(results)
        }
        await flush(results)
      }
      await flush(results)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      lastError.value = message
      if (/webgl|backend|moteur/i.test(message)) unsupported.value = true
    } finally {
      running.value = false
      stopRequested = false
      budget = null
      loop = null
      void refreshStatus()
    }
  }

  // Lance (ou poursuit) l'analyse. `maxPhotos` : s'arrêter après ce nombre de photos (téléphone :
  // les photos qu'on vient d'envoyer seulement, pas toute la photothèque).
  const start = (options: { maxPhotos?: number } = {}) => {
    if (!enabled.value || unsupported.value) return
    if (!isFaceDetectionSupported()) {
      unsupported.value = true
      return
    }
    if (loop) {
      if (options.maxPhotos === undefined) budget = null
      else if (budget !== null) budget += options.maxPhotos
      return
    }
    stopRequested = false
    budget = options.maxPhotos ?? null
    loop = run()
  }

  const stop = () => {
    stopRequested = true
  }

  // Ces photos d'abord (photo ouverte dans le visualiseur…).
  const scanPhotos = (photoIds: number[]) => {
    if (!enabled.value) return
    for (const id of photoIds) if (!priority.includes(id) && !failedIds.has(id)) priority.push(id)
    start({ maxPhotos: 0 })
  }

  // Photos qu'on vient d'envoyer : analysées quelques secondes après la fin de l'envoi.
  const scanNewSoon = (count: number) => {
    if (newPhotosTimer) clearTimeout(newPhotosTimer)
    newPhotosTimer = setTimeout(async () => {
      if (!status.value) await refreshStatus()
      start({ maxPhotos: count })
    }, 3000)
  }

  const setEnabled = async (value: boolean) => {
    if (!value) {
      stop()
      priority.length = 0
      await loop
      stopFaceDetector()
    }
    await setFacesEnabled(value)
    failedIds.clear()
    doneInSession.value = 0
    await refreshStatus()
    bus.emit(EventBusName.FACES_UPDATED, { photoIds: [], faces: [] })
  }

  return {
    status,
    running,
    doneInSession,
    unsupported,
    lastError,
    enabled,
    remaining,
    refreshStatus,
    start,
    stop,
    scanPhotos,
    scanNewSoon,
    setEnabled
  }
})
