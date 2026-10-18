import { defineStore } from 'pinia'
import { ref } from 'vue'

// Écran "Démarrage du serveur" (ColdStartScreen.vue), piloté par l'intercepteur fetch de main.ts
// (requêtes vers l'API uniquement).
//
// Affiché quand une requête traîne plus de SHOW_DELAY_MS (serveur Render en veille qui se
// réveille). Une fois affiché, le serveur est interrogé toutes les PING_INTERVAL_MS (route légère
// et publique). Barre de progression en % simulée : vitesse variable (passages lents / normaux /
// rapides), ~90 % en ~30 s ; au-delà de 90 % sans réponse, progression très ralentie (vers 99 %,
// jamais 100). Dès que le serveur répond, la barre file jusqu'à 100 %, puis l'écran se ferme et
// l'on retrouve la page demandée — rechargée si des requêtes ont échoué pendant l'attente.
//
// Garde-fous contre un écran bloqué indéfiniment (constaté dans l'app installée) :
// - il se ferme dès qu'UNE réponse de l'API arrive : le serveur est alors forcément réveillé ;
// - une requête qui ne se termine jamais (ex : en cours quand l'app passe en arrière-plan, le
//   système coupe le réseau et la promesse peut ne jamais aboutir) est oubliée après
//   REQUEST_WATCHDOG_MS ;
// - tout est remis à zéro quand l'app revient au premier plan.
const SHOW_DELAY_MS = 4000
const REQUEST_WATCHDOG_MS = 60000
const PING_INTERVAL_MS = 3000
// Ouverture de l'app : délai de réponse au-delà duquel le serveur est supposé endormi.
const STARTUP_PROBE_MS = 1500
const TICK_MS = 200
// Points de % gagnés par tick selon l'allure du moment (moyenne ~0,6 / tick ≈ 3 %/s → 90 % en ~30 s).
const PACES = [0.18, 0.53, 1.05]
const PACE_CHANGE_TICKS = 10
const SLOW_ZONE = 90
const FINISH_STEP = 7
const PING_PATH = '/settings/registrations-enabled'

export const useColdStartStore = defineStore('coldStart', () => {
  const isWakingUp = ref(false)
  // Secondes écoulées depuis l'apparition de l'écran (bouton "Recharger" au-delà d'une minute).
  const elapsedSeconds = ref(0)
  // Progression affichée (%), simulée ; `finishing` : serveur prêt, la barre file vers 100 %.
  const progress = ref(0)
  let finishing = false
  let pace = PACES[1]!
  let ticks = 0
  const pending = new Map<number, ReturnType<typeof setTimeout>>()
  let nextId = 0
  let showTimer: ReturnType<typeof setTimeout> | null = null
  let pingTimer: ReturnType<typeof setInterval> | null = null
  let tickTimer: ReturnType<typeof setInterval> | null = null
  // Une requête a échoué (réseau) pendant l'attente : la page sera rechargée au réveil.
  let hadFailures = false
  // fetch d'origine (non intercepté), fourni par main.ts : les "pings" ne doivent pas eux-mêmes
  // compter comme des requêtes en attente.
  let rawFetch: typeof fetch | null = null
  let apiBase = '/api'

  const configure = (originalFetch: typeof fetch, base: string) => {
    rawFetch = originalFetch
    apiBase = base.replace(/\/$/, '')
  }

  const stopTimers = () => {
    if (showTimer) clearTimeout(showTimer)
    if (pingTimer) clearInterval(pingTimer)
    if (tickTimer) clearInterval(tickTimer)
    showTimer = pingTimer = tickTimer = null
  }

  const reset = () => {
    pending.forEach((watchdog) => clearTimeout(watchdog))
    pending.clear()
    stopTimers()
    isWakingUp.value = false
    elapsedSeconds.value = 0
    progress.value = 0
    finishing = false
  }

  // Barre arrivée à 100 % : écran fermé ; page rechargée si des requêtes ont échoué entre-temps.
  const complete = () => {
    const shouldReload = hadFailures
    hadFailures = false
    reset()
    if (shouldReload) window.location.reload()
  }

  // Serveur réveillé : si l'écran est affiché, la barre file d'abord jusqu'à 100 %.
  const onServerReady = () => {
    if (!isWakingUp.value) {
      hadFailures = false
      reset()
      return
    }
    if (finishing) return
    finishing = true
    if (pingTimer) clearInterval(pingTimer)
    pingTimer = null
  }

  const tick = () => {
    ticks++
    if (ticks % Math.round(1000 / TICK_MS) === 0) elapsedSeconds.value++
    if (finishing) {
      progress.value = Math.min(100, progress.value + FINISH_STEP)
      if (progress.value >= 100) {
        // 100 % atteint : on s'arrête, petite pause sur la barre pleine, puis l'app.
        if (tickTimer) clearInterval(tickTimer)
        tickTimer = null
        setTimeout(complete, 250)
      }
      return
    }
    if (progress.value < SLOW_ZONE) {
      // Allure changée de temps en temps, avec un peu d'irrégularité à chaque tick.
      if (ticks % PACE_CHANGE_TICKS === 0) pace = PACES[Math.floor(Math.random() * PACES.length)]!
      progress.value = Math.min(SLOW_ZONE, progress.value + pace * (0.5 + Math.random()))
    } else {
      // Toujours pas de serveur à 90 % : progression très ralentie, sans jamais atteindre 100.
      progress.value = Math.min(99, progress.value + (99 - progress.value) * 0.004)
    }
  }

  const ping = async () => {
    if (!rawFetch) return
    try {
      const response = await rawFetch(`${apiBase}${PING_PATH}`, { cache: 'no-store' })
      if (response.ok) onServerReady()
    } catch {
      // Toujours endormi (ou réseau coupé) : prochain essai au tick suivant.
    }
  }

  const showScreen = () => {
    if (isWakingUp.value) return
    isWakingUp.value = true
    finishing = false
    ticks = 0
    pace = PACES[1]!
    elapsedSeconds.value = Math.round(SHOW_DELAY_MS / 1000)
    // L'attente a déjà duré SHOW_DELAY_MS : la barre ne part pas de zéro.
    progress.value = 6
    tickTimer = setInterval(tick, TICK_MS)
    pingTimer = setInterval(ping, PING_INTERVAL_MS)
    ping()
  }

  const forget = (id: number) => {
    const watchdog = pending.get(id)
    if (watchdog) clearTimeout(watchdog)
    pending.delete(id)
    // Plus aucune requête en attente avant l'apparition de l'écran : rien à signaler. Une fois
    // l'écran affiché, c'est le ping qui décide de sa fermeture.
    if (pending.size === 0 && !isWakingUp.value && showTimer) {
      clearTimeout(showTimer)
      showTimer = null
    }
  }

  // Renvoie un identifiant à repasser à onRequestEnd().
  function onRequestStart(): number {
    const id = nextId++
    pending.set(
      id,
      setTimeout(() => forget(id), REQUEST_WATCHDOG_MS)
    )
    if (!showTimer && !isWakingUp.value) {
      showTimer = setTimeout(() => {
        showTimer = null
        if (pending.size > 0) showScreen()
      }, SHOW_DELAY_MS)
    }
    return id
  }

  // `responded` : une réponse HTTP est arrivée (quel que soit son statut) — le serveur est
  // réveillé. Sinon (erreur réseau) : la requête a échoué, à recharger au réveil.
  function onRequestEnd(id: number, responded: boolean) {
    if (responded) {
      onServerReady()
      return
    }
    if (isWakingUp.value) hadFailures = true
    forget(id)
  }

  // Vérification dès l'ouverture de l'app : le serveur s'endort après 15 min sans visite, c'est donc
  // surtout à l'ouverture qu'il dort. S'il ne répond pas en STARTUP_PROBE_MS, l'écran de démarrage
  // s'affiche tout de suite (au lieu de l'écran de chargement habituel pendant SHOW_DELAY_MS) ;
  // s'il répond, rien ne s'affiche.
  const probeAtStartup = () => {
    if (!rawFetch) return
    let answered = false
    const timer = setTimeout(() => {
      if (!answered) showScreen()
    }, STARTUP_PROBE_MS)
    rawFetch(`${apiBase}${PING_PATH}`, { cache: 'no-store' })
      .then((response) => {
        answered = true
        clearTimeout(timer)
        if (response.ok && isWakingUp.value) onServerReady()
        else if (!response.ok) showScreen()
      })
      .catch(() => {
        // Pas de réponse exploitable : l'écran prend le relais et continue d'interroger le serveur.
        answered = true
        clearTimeout(timer)
        showScreen()
      })
  }

  // Bouton "Réessayer" de l'écran : recharge la page (le réveil continue côté serveur).
  const retryNow = () => window.location.reload()

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reset()
    })
  }

  return { isWakingUp, elapsedSeconds, progress, configure, probeAtStartup, onRequestStart, onRequestEnd, retryNow }
})
