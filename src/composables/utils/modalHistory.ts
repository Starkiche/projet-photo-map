import useModalStore from '@/stores/modalStore'
import { watch } from 'vue'
import type { Router } from 'vue-router'

// Bouton « retour » (téléphone ou navigateur) avec une modale ouverte (photo, partage…) : il ferme
// la modale au lieu de quitter la page. À l'ouverture, une entrée d'historique « sentinelle » est
// ajoutée sur la même URL ; « retour » la retire, et on ferme la modale du dessus.
//
// Le routeur n'est pas prévenu de ces allers-retours (même URL) : notre écouteur `popstate` passe
// avant le sien (phase de capture) et l'arrête. Sinon il relancerait une navigation vers la page
// déjà affichée (garde du routeur, remontée en haut de page…).
//
// Modale fermée par l'interface (croix, glissement…) : la sentinelle est retirée par un
// `history.back()`, différé d'un tour pour savoir si une navigation suit (ex : « Voir l'album »
// ferme la modale puis change de page). Dans ce cas la nouvelle page REMPLACE la sentinelle au
// lieu de s'empiler dessus : « retour » depuis l'album ramène bien à la page d'avant.

const SENTINEL_KEY = 'modalSentinel'

let onSentinel = false
let sentinelUrl = ''
let pendingBack: ReturnType<typeof setTimeout> | null = null
// `history.back()` lancé par nous, pas encore arrivé (popstate) : à ignorer à son arrivée.
let backInFlight: Promise<void> | null = null
let resolveBackInFlight: (() => void) | null = null

const pushSentinel = () => {
  history.pushState({ ...history.state, [SENTINEL_KEY]: true }, '')
  onSentinel = true
  sentinelUrl = location.href
}

const removeSentinel = () => {
  pendingBack = null
  onSentinel = false
  backInFlight = new Promise((resolve) => {
    resolveBackInFlight = resolve
  })
  history.back()
}

// La page suivante prend la place de la sentinelle. Le routeur recopie `history.state` dans la
// nouvelle entrée : on retire d'abord la marque de la sentinelle.
const leaveSentinel = () => {
  if (pendingBack) {
    clearTimeout(pendingBack)
    pendingBack = null
  }
  onSentinel = false
  const state = { ...history.state }
  delete state[SENTINEL_KEY]
  history.replaceState(state, '')
}

export const installModalHistory = (router: Router) => {
  const modalStore = useModalStore()

  watch(
    () => modalStore.state.isOpen,
    (isOpen) => {
      if (isOpen) {
        // Fermée puis rouverte dans le même tour (passage d'une modale à une autre) : on garde
        // la sentinelle déjà en place.
        if (pendingBack) {
          clearTimeout(pendingBack)
          pendingBack = null
        } else if (!onSentinel && !backInFlight) {
          pushSentinel()
        }
      } else if (onSentinel) {
        pendingBack = setTimeout(removeSentinel, 0)
      }
    },
    { flush: 'sync' }
  )

  window.addEventListener(
    'popstate',
    (event) => {
      const sameUrl = location.href === sentinelUrl
      if (backInFlight) {
        backInFlight = null
        resolveBackInFlight?.()
        resolveBackInFlight = null
        if (sameUrl) {
          event.stopImmediatePropagation()
        }
        // Modale rouverte pendant le retour arrière : elle a droit à sa sentinelle.
        if (modalStore.state.isOpen) {
          pushSentinel()
        }
        return
      }
      if (onSentinel) {
        onSentinel = false
        if (pendingBack) {
          clearTimeout(pendingBack)
          pendingBack = null
        }
        // Retour de plusieurs pages d'un coup (appui long sur « retour ») : la page change, le
        // routeur doit traiter la navigation.
        if (sameUrl) {
          event.stopImmediatePropagation()
        }
        modalStore.close()
        // Modale empilée (ex : retouche par-dessus la photo) : on revient sur celle d'en dessous,
        // qui garde son propre « retour ».
        if (sameUrl && modalStore.state.isOpen) {
          pushSentinel()
        }
        return
      }
      // « Suivant » vers une ancienne sentinelle (modale déjà fermée) : on n'y reste pas.
      if (event.state?.[SENTINEL_KEY]) {
        event.stopImmediatePropagation()
        backInFlight = new Promise((resolve) => {
          resolveBackInFlight = resolve
        })
        history.back()
      }
    },
    { capture: true }
  )

  // Changement de page pendant qu'une sentinelle est en place (lien dans une modale, fermeture
  // suivie d'une navigation) : la nouvelle page la remplace. `RouterLink` passe aussi par
  // `router.push`.
  const push = router.push.bind(router)
  router.push = (to) => {
    if (onSentinel) {
      leaveSentinel()
      return router.replace(to)
    }
    if (backInFlight) {
      return backInFlight.then(() => push(to))
    }
    return push(to)
  }
}
