import useModalStore from '@/stores/modalStore'
import { onBeforeUnmount, shallowReactive, watch } from 'vue'
import type { RouteLocationRaw, Router } from 'vue-router'

// Bouton « retour » (téléphone ou navigateur) avec une modale ouverte (photo, partage…) : il ferme
// la modale au lieu de quitter la page. À l'ouverture, une entrée d'historique « sentinelle » est
// ajoutée sur la même URL ; « retour » la retire, et on ferme la modale du dessus.
//
// Le routeur ne doit pas traiter ces allers-retours (même URL) : il relancerait une navigation vers
// la page déjà affichée (gardes, remise à zéro de la pagination, remontée en haut de page…). Son
// écouteur `popstate` passe AVANT le nôtre (enregistré plus tôt ; la phase de capture n'y change
// rien sur `window`), on ne peut donc pas l'arrêter : on le met en sourdine (`router.listening`,
// prévu pour ça) tant que la sentinelle est l'entrée courante, et on le rallume au retour.
//
// Modale fermée par l'interface (croix, glissement…) : la sentinelle est retirée par un
// `history.back()`, différé d'un tour pour savoir si une navigation suit (ex : « Voir l'album »
// ferme la modale puis change de page). Dans ce cas la nouvelle page REMPLACE la sentinelle au
// lieu de s'empiler dessus : « retour » depuis l'album ramène bien à la page d'avant.

const SENTINEL_KEY = 'modalSentinel'

// Autres états que « retour » doit refermer avant de quitter la page (ex : sélection de photos sur
// mobile), inscrits par `useBackToClose`. Ils profitent de la même sentinelle que les modales ; une
// modale ouverte par-dessus passe en premier.
interface IBackLayer {
  active: () => boolean
  close: () => void
}
const backLayers = shallowReactive<IBackLayer[]>([])

export const useBackToClose = (active: () => boolean, close: () => void) => {
  const layer: IBackLayer = { active, close }
  backLayers.push(layer)
  onBeforeUnmount(() => {
    const index = backLayers.indexOf(layer)
    if (index !== -1) backLayers.splice(index, 1)
  })
}

let appRouter: Router | null = null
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
  if (appRouter) appRouter.listening = false
}

// Retour arrière depuis la sentinelle : le routeur réécoute. S'il a sauté plusieurs pages d'un coup
// (appui long sur « retour »), il n'a pas vu passer ce changement d'URL : on le lui fait suivre.
const resumeRouter = (sameUrl: boolean) => {
  if (!appRouter) return
  appRouter.listening = true
  if (!sameUrl) appRouter.replace(location.pathname + location.search + location.hash)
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
  if (appRouter) appRouter.listening = true
  const state = { ...history.state }
  delete state[SENTINEL_KEY]
  history.replaceState(state, '')
}

// Remplace la page affichée elle-même, pas la sentinelle d'une modale qu'on vient de fermer : la
// sentinelle est d'abord retirée (retour arrière), puis la page remplacée. Ex : album supprimé depuis
// sa modale de confirmation → liste des albums ; « retour » ne ramène plus sur l'album disparu.
export const replaceCurrentPage = async (to: RouteLocationRaw) => {
  if (!appRouter) return
  if (pendingBack) {
    clearTimeout(pendingBack)
    removeSentinel()
  }
  if (backInFlight) {
    // Garde-fou : retour arrière jamais signalé par le navigateur → on n'attend pas indéfiniment.
    await Promise.race([backInFlight, new Promise((resolve) => setTimeout(resolve, 600))])
  }
  await appRouter.replace(to)
}

export const installModalHistory = (router: Router) => {
  appRouter = router
  const modalStore = useModalStore()

  const isAnythingOpen = () => !!modalStore.state.isOpen || backLayers.some((layer) => layer.active())
  // « Retour » : la modale du dessus d'abord, sinon le dernier état inscrit encore ouvert.
  const closeTop = () => {
    if (modalStore.state.isOpen) {
      modalStore.close()
      return
    }
    ;[...backLayers]
      .reverse()
      .find((layer) => layer.active())
      ?.close()
  }

  watch(
    isAnythingOpen,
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
        resumeRouter(sameUrl)
        if (sameUrl) {
          event.stopImmediatePropagation()
        }
        // Modale rouverte pendant le retour arrière : elle a droit à sa sentinelle.
        if (isAnythingOpen()) {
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
        resumeRouter(sameUrl)
        if (sameUrl) {
          event.stopImmediatePropagation()
        }
        closeTop()
        // Modale empilée (ex : retouche par-dessus la photo), ou sélection restée ouverte sous la
        // modale : on revient sur ce qui est en dessous, qui garde son propre « retour ».
        if (sameUrl && isAnythingOpen()) {
          pushSentinel()
        }
        return
      }
      // « Suivant » vers une ancienne sentinelle (modale déjà fermée) : on n'y reste pas.
      if (event.state?.[SENTINEL_KEY]) {
        event.stopImmediatePropagation()
        if (appRouter) appRouter.listening = false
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
