import type { Router } from 'vue-router'

// Écran blanc quand un morceau de l'app (page, fenêtre…) ne se télécharge pas :
// - app restée ouverte en arrière-plan pendant une mise en ligne : elle réclame des fichiers de
//   l'ancienne version, qui n'existent plus ;
// - réseau du téléphone qui flanche au moment de l'ouverture (réveil, passage Wi-Fi → 4G).
// Dans les deux cas, recharger la page suffit (c'est ce que faisait l'utilisateur en fermant puis
// rouvrant l'app). Au plus un rechargement automatique toutes les RELOAD_MIN_INTERVAL_MS, pour ne
// jamais boucler si le problème persiste. Le démarrage lui-même (avant l'affichage de l'app) est
// couvert par le filet de index.html.
const STORAGE_KEY = 'pm-chunk-reload-at'
export const RELOAD_MIN_INTERVAL_MS = 10_000

export const isChunkLoadError = (error: unknown): boolean => {
  const message = error instanceof Error ? error.message : String(error ?? '')
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS|not a valid JavaScript MIME type/i.test(
    message
  )
}

/** Recharge la page (ou ouvre `url`) sauf si un rechargement automatique vient d'avoir lieu. */
export const reloadOnce = (url?: string): boolean => {
  try {
    const last = Number(sessionStorage.getItem(STORAGE_KEY)) || 0
    if (Date.now() - last < RELOAD_MIN_INTERVAL_MS) return false
    sessionStorage.setItem(STORAGE_KEY, String(Date.now()))
  } catch {
    // Sans stockage, impossible de garantir qu'on ne boucle pas : pas de rechargement automatique.
    return false
  }
  if (url) window.location.assign(url)
  else window.location.reload()
  return true
}

export const installStaleChunkReload = (router: Router) => {
  // Préchargement d'un morceau raté (émis par Vite).
  window.addEventListener('vite:preloadError', (event) => {
    if (reloadOnce()) event.preventDefault()
  })
  // Page impossible à charger : on recharge directement sur la page demandée.
  router.onError((error, to) => {
    if (isChunkLoadError(error)) reloadOnce(to.fullPath)
  })
}
