import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'

// Passe à `true` (et y reste) quand l'élément arrive à moins de deux écrans de la zone visible, en
// haut comme en bas. Sert à charger une image en avance, bien avant `loading="lazy"` dont le seuil
// est trop court pour un défilement rapide. Un seul observateur pour tous les éléments de la page.
const MARGIN = '200% 0px'
const SCROLL_MARGIN = '0px 50%'

let observer: IntersectionObserver | null = null
const callbacks = new WeakMap<Element, () => void>()

const getObserver = (): IntersectionObserver =>
  (observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        callbacks.get(entry.target)?.()
        callbacks.delete(entry.target)
        observer!.unobserve(entry.target)
      }
    },
    // scrollMargin : même avance dans une zone qui défile elle-même (étagères de la bibliothèque) ;
    // ignoré par les navigateurs qui ne le connaissent pas.
    { rootMargin: MARGIN, scrollMargin: SCROLL_MARGIN } as IntersectionObserverInit
  ))

// `immediate` : déjà « proche » (ex. premières lignes de la liste, chargées dès l'ouverture).
export function useNearViewport(target: Ref<Element | null | undefined>, immediate: () => boolean = () => false): Ref<boolean> {
  const near = ref(immediate())

  onMounted(() => {
    const el = target.value
    if (near.value || !el) return
    if (typeof IntersectionObserver === 'undefined') {
      near.value = true
      return
    }
    callbacks.set(el, () => (near.value = true))
    getObserver().observe(el)
  })

  onBeforeUnmount(() => {
    const el = target.value
    if (!el || !observer) return
    callbacks.delete(el)
    observer.unobserve(el)
  })

  return near
}
