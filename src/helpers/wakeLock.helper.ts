// Écran gardé allumé pendant un envoi (Wake Lock, si le navigateur le permet). Le navigateur l'annule
// dès qu'on quitte l'appli : redemandé au retour, tant que l'envoi n'est pas fini.
interface WakeLockSentinelLike {
  release: () => Promise<void>
}

export const keepScreenAwake = (): (() => void) => {
  const api = (navigator as unknown as { wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> } }).wakeLock
  if (!api) return () => undefined

  let released = false
  let sentinel: WakeLockSentinelLike | null = null
  const request = async () => {
    if (released || document.visibilityState !== 'visible') return
    try {
      const lock = await api.request('screen')
      // Envoi terminé pendant la demande.
      if (released) await lock.release()
      else sentinel = lock
    } catch {
      // Refusé (batterie faible…) : l'envoi continue, l'écran peut s'éteindre.
    }
  }
  document.addEventListener('visibilitychange', request)
  void request()

  return () => {
    released = true
    document.removeEventListener('visibilitychange', request)
    void sentinel?.release().catch(() => undefined)
    sentinel = null
  }
}
