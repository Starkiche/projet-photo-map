import { ApiError } from '@/services/voyageService'

// Nouvelles tentatives d'un envoi après une erreur passagère (albumPhotoUpload.ts).

// Attentes avant chaque nouvelle tentative (ms).
export const RETRY_DELAYS_MS = [2000, 5000, 15000]

// « Arrêter l'envoi » demandé pendant une attente : on n'attend pas la tentative suivante.
export class UploadStoppedError extends Error {}

export interface RetryOptions {
  signal?: AbortSignal
  // Hors ligne : true pendant l'attente du retour du réseau, puis false.
  onWaiting?: (waiting: boolean) => void
  delays?: number[]
}

// fetch rejette avec une TypeError quand la requête n'aboutit pas (réseau coupé, CORS).
export const isNetworkError = (error: unknown) => error instanceof TypeError
// Réseau, réponse coupée, serveur occupé ou qui redémarre ; pas un refus (quota, album plein…).
export const isTransientError = (error: unknown) =>
  !(error instanceof ApiError) || error.status >= 500 || error.status === 408 || error.status === 429

export const isOffline = () => navigator.onLine === false

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    if (signal?.aborted) return resolve()
    const done = () => {
      clearTimeout(timer)
      signal?.removeEventListener('abort', done)
      resolve()
    }
    const timer = setTimeout(done, ms)
    signal?.addEventListener('abort', done)
  })

export const waitForNetwork = async ({ signal, onWaiting }: RetryOptions) => {
  if (!isOffline()) return
  onWaiting?.(true)
  await new Promise<void>((resolve) => {
    if (signal?.aborted) return resolve()
    const done = () => {
      window.removeEventListener('online', done)
      signal?.removeEventListener('abort', done)
      resolve()
    }
    window.addEventListener('online', done)
    signal?.addEventListener('abort', done)
  })
  onWaiting?.(false)
}

// Attend avant la tentative suivante. Hors ligne : jusqu'au retour du réseau, sans compter de
// tentative. Renvoie le nombre de tentatives consommées, ou null s'il n'en reste plus.
export const waitBeforeRetry = async (used: number, options: RetryOptions): Promise<number | null> => {
  const { signal, delays = RETRY_DELAYS_MS } = options
  let next = used
  if (isOffline()) {
    await waitForNetwork(options)
    // Connexion tout juste revenue : souvent encore instable.
    await wait(1000, signal)
  } else {
    if (used >= delays.length) return null
    await wait(delays[used]!, signal)
    next++
  }
  if (signal?.aborted) throw new UploadStoppedError()
  return next
}

export const withRetry = async <T>(action: () => Promise<T>, options: RetryOptions): Promise<T> => {
  let used = 0
  for (;;) {
    try {
      return await action()
    } catch (error) {
      if (!isTransientError(error)) throw error
      const next = await waitBeforeRetry(used, options)
      if (next === null) throw error
      used = next
    }
  }
}
