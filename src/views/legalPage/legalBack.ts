import router from '@/router'

// Bouton retour des pages À propos / Contact : page précédente du site, ou l'accueil si on est
// arrivé directement sur la page (lien partagé, onglet neuf) — l'accueil renvoie lui-même un
// visiteur non connecté sur /bienvenue.
export const goBackOrHome = () => {
  if (window.history.state?.back) router.back()
  else router.push('/')
}
