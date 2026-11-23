import type { Component } from 'vue'

declare module 'vue-router' {
  interface RouteMeta {
    layout?: Component
    sidebar?: {
      component: Component
      title: string
      // Mobile : s'ouvre en feuille par le bas (au lieu d'un tiroir à gauche).
      sheet?: boolean
    }
    // Liste blanche explicite : seules les routes marquées `public: true` sont accessibles sans
    // session (cf. router/index.ts) — tout le reste exige une connexion par défaut.
    public?: boolean
    requiresAdmin?: boolean
    // Affiche AppProfileSidebar (nav persistante entre les pages d'un profil, cf.
    // AppLayoutDefault.vue) tant que la route consultée porte ce flag.
    showProfileSidebar?: boolean
    // Pas de pied de page (PC) : pages carte / globe plein cadre (cf. AppLayoutDefault.vue).
    hideFooter?: boolean
    // Bloque le scroll vertical de #main sur mobile (cf. AppLayoutDefault.vue) — pour une page
    // dont le contenu doit occuper exactement l'écran sans scroll de page (ex: le globe Cesium,
    // dont la navigation tactile déclenchait sinon aussi un scroll de la page).
    mobileNoScroll?: boolean
    // Même chose sur tous les appareils (PC compris) : page carte plein cadre (ex: adresses).
    noScroll?: boolean
    // Rubrique d'un profil (albums, globe, adresses, statistiques) : chez quelqu'un d'autre, bandeau
    // « Albums de B » collé en haut, avec retour à son profil (ProfileContextBar.vue, profileSections.ts).
    profileSection?: 'albums' | 'globe' | 'adresses' | 'stats'
  }
}
