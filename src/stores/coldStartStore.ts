import { defineStore } from 'pinia'
import { ref } from 'vue'

// Écran "Démarrage du serveur en cours..." (ColdStartOverlay.vue), piloté par l'intercepteur fetch
// de main.ts (requêtes vers l'API uniquement).
//
// Affiché quand une requête traîne plus de SHOW_DELAY_MS (serveur Render en veille qui se
// réveille). Garde-fous contre un écran bloqué indéfiniment (constaté dans l'app installée) :
// - il se ferme dès qu'UNE réponse de l'API arrive : le serveur est alors forcément réveillé, inutile
//   d'attendre la fin de toutes les autres requêtes ;
// - une requête qui ne se termine jamais (ex : en cours quand l'app passe en arrière-plan, le
//   système coupe le réseau et la promesse peut ne jamais aboutir) est oubliée après
//   REQUEST_WATCHDOG_MS ;
// - tout est remis à zéro quand l'app revient au premier plan.
const SHOW_DELAY_MS = 4000
const REQUEST_WATCHDOG_MS = 60000

export const useColdStartStore = defineStore('coldStart', () => {
  const isWakingUp = ref(false)
  const pending = new Map<number, ReturnType<typeof setTimeout>>()
  let nextId = 0
  let showTimer: ReturnType<typeof setTimeout> | null = null

  const clearShowTimer = () => {
    if (showTimer) {
      clearTimeout(showTimer)
      showTimer = null
    }
  }

  const reset = () => {
    pending.forEach((watchdog) => clearTimeout(watchdog))
    pending.clear()
    clearShowTimer()
    isWakingUp.value = false
  }

  const forget = (id: number) => {
    const watchdog = pending.get(id)
    if (watchdog) clearTimeout(watchdog)
    pending.delete(id)
    if (pending.size === 0) {
      clearShowTimer()
      isWakingUp.value = false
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
        if (pending.size > 0) isWakingUp.value = true
      }, SHOW_DELAY_MS)
    }
    return id
  }

  // `responded` : une réponse HTTP est arrivée (quel que soit son statut) — le serveur est
  // réveillé, l'écran se ferme même si d'autres requêtes sont encore en cours.
  function onRequestEnd(id: number, responded: boolean) {
    if (responded) {
      reset()
      return
    }
    forget(id)
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') reset()
    })
  }

  return { isWakingUp, onRequestStart, onRequestEnd }
})
