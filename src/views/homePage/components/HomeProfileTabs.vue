<template>
  <!-- Onglets du profil (Vitrine, Adresses, Albums, Globe, Statistiques), collés en haut de l'écran
       en défilant, à la façon d'Instagram. Pastilles de la charte (PmChip) : l'onglet ouvert est la
       pastille verte pleine. Navigation par l'URL (`?onglet=`, cf. profileTabs.ts) : lien
       partageable, bouton retour. Mobile : icônes seules, les 5 pastilles se partagent la largeur. -->
  <nav class="profile-tabs" aria-label="Sections du profil">
    <!-- Pas de `to` sur les pastilles : vue-router ignore la query pour dire si un lien est
         « actif » (les 5 liens mènent à la même page) ; onglet actif = `activeTab`, navigation au clic. -->
    <PmChip
      v-for="tab in PROFILE_TABS"
      :key="tab.value"
      :icon="tab.icon"
      :text="mobile ? '' : tab.label"
      :active="tab.value === activeTab"
      :aria-label="tab.label"
      :title="mobile ? tab.label : undefined"
      class="profile-tabs__tab"
      @click="tab.value !== activeTab && router.push(profileTabRoute(username, tab.value))"
    />
  </nav>
</template>

<script setup lang="ts">
import PmChip from '@/components/ui-kit/form/PmChip.vue'
import router from '@/router'
import { useDisplay } from 'vuetify'
import { PROFILE_TABS, profileTabRoute, type ProfileTab } from '../helpers/profileTabs'

defineProps<{ username: string; activeTab: ProfileTab }>()

const { mobile } = useDisplay()
</script>

<style scoped>
/* Collée en haut de #main (le conteneur qui défile) ; au-dessus des contrôles des cartes (1000)
   qui passent dessous en défilant, sous les fiches et overlays (1900+). */
.profile-tabs {
  position: sticky;
  top: 0;
  z-index: 1001;
  display: flex;
  justify-content: center;
  gap: 8px;
  margin: 0 -24px 20px;
  padding: 10px 24px;
  background: rgb(var(--v-theme-mainBg));
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
}

@media (max-width: 559px) {
  /* Marge à droite : la pastille flottante des notifications (en haut à droite, AppNavMobile.vue)
     revient en remontant et ne doit pas masquer le dernier onglet. Même marge à gauche, pour que
     les onglets restent centrés dans la barre. */
  .profile-tabs {
    gap: 6px;
    margin: 0 -16px 16px;
    padding: 8px 56px;
  }

  .profile-tabs__tab {
    flex: 1 1 0;
    justify-content: center;
    min-width: 0;
    padding: 0;
  }
}
</style>
