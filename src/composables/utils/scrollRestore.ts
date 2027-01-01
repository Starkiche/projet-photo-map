import { nextTick, onBeforeUnmount } from 'vue'
import type { RouteLocationNormalized } from 'vue-router'

// Retour arrière sur une longue liste (albums, toutes mes photos) : on la retrouve là où on l'avait
// quittée. La position est notée en quittant la page (`trackPageScroll`, router/index.ts) ; la page la
// reprend elle-même une fois ses données affichées (`useScrollRestore`), car avant elle est trop courte.
//
// La position est rattachée à l'entrée d'historique, pas à l'adresse : rouvrir la page par le menu la
// montre du début. Gardée en mémoire seulement (perdue si l'app est rechargée).
//
// Repères dans la page, facultatifs :
// - `data-scroll-anchor="id"` : élément sur lequel se recaler, quand la hauteur de ce qui précède peut
//   changer d'une visite à l'autre (cartes dessinées à l'approche de l'écran) ;
// - `data-scroll-row="id"` : ligne qui défile horizontalement, remise à sa place elle aussi.

const STATE_KEY = 'pageEntry'
// Durée pendant laquelle la page reste calée sur son repère, le temps que les cartes se dessinent.
const HOLD_MS = 1500
const USER_SCROLL_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const

interface IPageEntry {
  key: string
  path: string
  // Adresse de la page d'où l'on vient, qui est donc juste derrière dans l'historique.
  // `history.state.back` ne suffit pas : après « Voir l'album » depuis une photo ouverte, il saute
  // une page (cf. modalHistory.ts).
  previous: string
}

interface ISavedScroll {
  top: number
  anchor?: { id: string; offset: number }
  rows: Record<string, number>
}

const saved = new Map<string, ISavedScroll>()
let currentKey = ''
let pending: ISavedScroll | null = null
let entryCount = 0

const getMain = () => document.getElementById('main')
const readEntry = (): IPageEntry | undefined => window.history.state?.[STATE_KEY]
const offsetInMain = (el: Element, main: HTMLElement) =>
  el.getBoundingClientRect().top - main.getBoundingClientRect().top

const capture = (main: HTMLElement): ISavedScroll => {
  const rows: Record<string, number> = {}
  for (const row of main.querySelectorAll<HTMLElement>('[data-scroll-row]')) {
    if (row.scrollLeft > 0) rows[row.dataset.scrollRow!] = row.scrollLeft
  }
  const mainTop = main.getBoundingClientRect().top
  const first = [...main.querySelectorAll<HTMLElement>('[data-scroll-anchor]')].find(
    (el) => el.getBoundingClientRect().bottom > mainTop
  )
  return {
    top: main.scrollTop,
    anchor: first && { id: first.dataset.scrollAnchor!, offset: offsetInMain(first, main) },
    rows
  }
}

// À appeler dans `router.afterEach` (navigation réussie) : la page quittée est encore affichée.
export const trackPageScroll = (to: RouteLocationNormalized, from: RouteLocationNormalized) => {
  const main = getMain()
  if (main && currentKey) saved.set(currentKey, capture(main))

  // Même chemin : retour sur une entrée connue, ou simple changement de paramètres. Sinon l'état a été
  // recopié d'une autre page (remplacement dans l'historique) ou n'existe pas encore.
  let entry = readEntry()
  if (entry?.path !== to.path) {
    entry = { key: `${Date.now()}-${++entryCount}`, path: to.path, previous: from.fullPath }
    window.history.replaceState({ ...window.history.state, [STATE_KEY]: entry }, '')
  }
  currentKey = `${entry.key}|${to.fullPath}`
  pending = saved.get(currentKey) ?? null
}

// La page juste derrière dans l'historique est-elle celle-ci ? (un « retour » y ramène alors)
export const isPreviousPage = (fullPath: string) => readEntry()?.previous === fullPath

export const useScrollRestore = () => {
  let alive = true
  let stopHolding = () => {}

  // Garde le repère à sa place jusqu'à ce que l'utilisateur défile, touche ou tape.
  const holdAnchor = (main: HTMLElement, { id, offset }: { id: string; offset: number }) => {
    const find = () =>
      [...main.querySelectorAll<HTMLElement>('[data-scroll-anchor]')].find((el) => el.dataset.scrollAnchor === id)
    const until = performance.now() + HOLD_MS
    let frame = 0
    const align = () => {
      const el = find()
      const shift = el ? offsetInMain(el, main) - offset : 0
      if (Math.abs(shift) >= 1) main.scrollTop += shift
      if (performance.now() < until) frame = requestAnimationFrame(align)
      else stopHolding()
    }
    stopHolding = () => {
      cancelAnimationFrame(frame)
      USER_SCROLL_EVENTS.forEach((name) => window.removeEventListener(name, stopHolding, true))
      stopHolding = () => {}
    }
    USER_SCROLL_EVENTS.forEach((name) =>
      window.addEventListener(name, stopHolding, { capture: true, passive: true })
    )
    align()
  }

  // À appeler quand les données de la page sont là. Sans effet hors retour arrière, ou si
  // l'utilisateur a déjà commencé à défiler.
  const restoreScroll = async () => {
    await nextTick()
    const main = getMain()
    // Page déjà quittée : la position en attente est celle de la suivante.
    if (!alive || !main || !pending) return
    const target = pending
    pending = null
    if (main.scrollTop > 0) return
    for (const row of main.querySelectorAll<HTMLElement>('[data-scroll-row]')) {
      const left = target.rows[row.dataset.scrollRow!]
      if (left) row.scrollLeft = left
    }
    if (target.top <= 0) return
    main.scrollTop = target.top
    if (target.anchor) holdAnchor(main, target.anchor)
  }

  onBeforeUnmount(() => {
    alive = false
    stopHolding()
  })

  return { restoreScroll }
}
