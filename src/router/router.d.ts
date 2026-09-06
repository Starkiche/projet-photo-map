import type { Component } from 'vue'

declare module 'vue-router' {
  interface RouteMeta {
    layout?: Component
    sidebar?: {
      component: Component
      title: string
    }
    // Liste blanche explicite : seules les routes marquées `public: true` sont accessibles sans
    // session (cf. router/index.ts) — tout le reste exige une connexion par défaut.
    public?: boolean
    requiresAdmin?: boolean
    // Affiche AppProfileSidebar (nav persistante entre les pages d'un profil, cf.
    // AppLayoutDefault.vue) tant que la route consultée porte ce flag.
    showProfileSidebar?: boolean
  }
}
