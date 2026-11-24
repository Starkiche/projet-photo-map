import RouteName from '@/router/RouteName'
import { ref } from 'vue'
import type { RouteLocationNormalized } from 'vue-router'

// Profil de quelqu'un d'autre ouvert depuis Explorer (fil d'actualité, carte des photos, liste des
// utilisateurs…) : un bouton en haut du profil ramène à la page d'Explorer d'où l'on vient (retour
// arrière : même onglet, même position), y compris après un passage par ses albums, son globe, ses
// adresses, ses statistiques ou un de ses albums, puis retour sur son profil.
//
// La marque (onglet d'Explorer, profil consulté, position d'Explorer dans l'historique) est posée
// dans l'état de l'historique, pas dans l'URL : elle reste en revenant sur une page par « retour » /
// « suivant », et ne suit pas un lien partagé. Elle est posée par le routeur après chaque navigation
// (pas par chaque lien d'Explorer) : depuis le visualiseur de photos, la page du profil REMPLACE
// l'entrée « sentinelle » de la modale (modalHistory.ts), `history.state.back` n'indique alors plus
// Explorer. La position (`history.state.position`, tenue par vue-router) permet de revenir d'un seul
// saut à Explorer, quel que soit le nombre de pages vues chez la personne entre-temps.

const STATE_KEY = 'fromExplore'

interface IExploreMark {
  tab: string
  username: string
  position: number
}

const BACK_LABELS: Record<string, string> = {
  feed: "Retour au fil d'actualité",
  theme: 'Retour à la recherche par thème',
  addressLists: 'Retour aux adresses de la communauté',
  communityGlobe: 'Retour à la carte des photos',
  users: 'Retour aux utilisateurs'
}

// Marque de la page affichée (null sinon) : le bouton ne s'affiche que sur le profil marqué.
const currentMark = ref<IExploreMark | null>(null)
export const profileFromExploreTab = ref<string | null>(null)

const readMark = (): IExploreMark | null => {
  const mark = history.state?.[STATE_KEY]
  return mark && typeof mark.tab === 'string' && typeof mark.position === 'number' ? mark : null
}
const writeMark = (mark: IExploreMark) => history.replaceState({ ...history.state, [STATE_KEY]: mark }, '')

// Pages « chez la personne » qui gardent la marque : son profil, ses rubriques, un album ouvert.
const isPersonPage = (to: RouteLocationNormalized, username: string) =>
  to.name === RouteName.VOYAGE_CONSULT ||
  ((to.name === RouteName.USER_PROFILE || !!to.meta.profileSection) && to.params.username === username)

export const trackProfileFromExplore = (to: RouteLocationNormalized, from: RouteLocationNormalized) => {
  const position = typeof history.state?.position === 'number' ? history.state.position : null
  let mark = readMark()
  if (position !== null && to.name === RouteName.USER_PROFILE && from.name === RouteName.EXPLORE && history.state?.forward !== from.fullPath) {
    // Arrivée sur un profil depuis Explorer (sauf retour arrière vers un profil vu AVANT Explorer,
    // dont l'entrée a Explorer pour page suivante) : Explorer est l'entrée juste avant.
    mark = { tab: typeof from.query.tab === 'string' ? from.query.tab : 'feed', username: String(to.params.username), position: position - 1 }
    writeMark(mark)
  } else if (!mark && position !== null && currentMark.value && position > currentMark.value.position && isPersonPage(to, currentMark.value.username)) {
    // Nouvelle page chez la même personne (rubrique, album, retour au profil par le bandeau) :
    // elle garde le chemin vers Explorer.
    mark = currentMark.value
    writeMark(mark)
  }
  if (mark && (!isPersonPage(to, mark.username) || position === null || position <= mark.position)) mark = null
  currentMark.value = mark
  profileFromExploreTab.value = mark && to.name === RouteName.USER_PROFILE ? mark.tab : null
}

// Retour à la page d'Explorer d'où l'on vient (d'un seul saut dans l'historique).
export const goBackToExplore = (go: (delta: number) => void) => {
  const mark = currentMark.value
  const position = history.state?.position
  if (mark && typeof position === 'number') go(mark.position - position)
}

export const exploreBackLabel = (tab: string) => BACK_LABELS[tab] ?? "Retour à l'explorateur"
