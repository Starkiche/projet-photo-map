<template>
  <!-- Bandeau des pages visibles sans compte (album public ouvert depuis un lien partagé) : la barre
       de navigation n'existe pas pour un visiteur, ce bandeau la remplace et l'invite à s'inscrire. -->
  <div class="visitor-banner">
    <img :src="logoImage" alt="Photo Map" class="visitor-banner__logo" />
    <div class="visitor-banner__text">
      <span class="visitor-banner__title">Photo Map</span>
      <span class="visitor-banner__tagline">Racontez vos voyages en photos, sur la carte.</span>
    </div>
    <div class="visitor-banner__actions">
      <PmBtn variant="text" size="sm" text="Se connecter" @click="openLogin()" />
      <PmBtn size="sm" :text="mobile ? 'S\'inscrire' : 'Créer un compte'" @click="goToRegister()" />
    </div>
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import logoImage from '@/assets/images/app_logo/logo.png'
import AuthModal from '@/components/app/AuthModal.vue'
import { setReturnTo } from '@/composables/utils/useReturnTo'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import { useRoute } from 'vue-router'
import { useDisplay } from 'vuetify'

const route = useRoute()
const { open } = useModalStore()
const { mobile } = useDisplay()

// La page courante est retenue dans les deux cas : depuis la modale de connexion, on peut encore
// basculer vers l'inscription (confirmation par email, cf. useReturnTo).
const openLogin = () => {
  setReturnTo(route.fullPath)
  open({ component: AuthModal, componentProps: { stayOnPage: true } })
}

const goToRegister = () => {
  setReturnTo(route.fullPath)
  router.push({ name: RouteName.REGISTER })
}
</script>

<style scoped>
.visitor-banner {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 -20px 16px;
  padding: 10px 20px;
  background: rgba(var(--v-theme-surface), var(--pm-alpha-90));
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border-bottom: 1px solid rgba(var(--v-border-color), 0.12);
}

.visitor-banner__logo {
  width: 36px;
  height: 36px;
  object-fit: contain;
  flex-shrink: 0;
}

.visitor-banner__text {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  line-height: 1.2;
}

.visitor-banner__title {
  font-weight: 700;
  font-size: var(--pm-text-lg);
  color: rgb(var(--v-theme-primary));
}

.visitor-banner__tagline {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.visitor-banner__actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

@media (max-width: 600px) {
  .visitor-banner__tagline {
    display: none;
  }
}
</style>
