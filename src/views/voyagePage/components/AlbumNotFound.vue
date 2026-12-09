<template>
  <!-- Album impossible à afficher (VoyageConsultPage.vue) : supprimé, privé / pas partagé avec nous,
       ou serveur injoignable. Petite pile de photos dessinée en CSS, cadre vide au premier plan. -->
  <section class="album-missing" role="status">
    <div class="album-missing__art" aria-hidden="true">
      <span class="album-missing__photo album-missing__photo--back" />
      <span class="album-missing__photo album-missing__photo--middle" />
      <span class="album-missing__photo album-missing__photo--front">
        <span class="album-missing__frame">
          <v-icon :icon="kind === 'network' ? mdiWifiOff : mdiImageSearchOutline" size="32" />
        </span>
      </span>
    </div>

    <h1 class="album-missing__title">{{ content.title }}</h1>
    <p class="album-missing__text">{{ content.text }}</p>

    <div class="album-missing__actions">
      <template v-if="kind === 'visitor'">
        <PmBtn :icon="mdiLoginVariant" text="Se connecter" @click="emit('login')" />
      </template>
      <template v-else-if="kind === 'network'">
        <PmBtn :icon="mdiRefresh" text="Réessayer" @click="emit('retry')" />
        <PmBtn v-if="libraryTo" variant="outline" :icon="mdiBookshelf" text="Mes albums" :to="libraryTo" />
      </template>
      <template v-else>
        <PmBtn v-if="libraryTo" :icon="mdiBookshelf" text="Mes albums" :to="libraryTo" />
        <PmBtn variant="outline" :icon="mdiCompassOutline" text="Explorer" :to="{ name: RouteName.EXPLORE }" />
      </template>
    </div>
  </section>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import { mdiBookshelf, mdiCompassOutline, mdiImageSearchOutline, mdiLoginVariant, mdiRefresh, mdiWifiOff } from '@mdi/js'
import { computed } from 'vue'

const props = defineProps<{
  // missing : supprimé ou pas accessible ; network : serveur injoignable ; visitor : pas connecté.
  kind: 'missing' | 'network' | 'visitor'
}>()
const emit = defineEmits<{ retry: []; login: [] }>()

const authStore = useAuthStore()
const libraryTo = computed(() =>
  authStore.currentUsername ? { name: RouteName.VOYAGES, params: { username: authStore.currentUsername } } : undefined
)

const CONTENT = {
  missing: {
    title: 'Album introuvable',
    text: "Il a peut-être été supprimé, ou son auteur ne le partage pas avec vous. Vérifiez le lien qu'on vous a envoyé."
  },
  network: {
    title: "Impossible d'ouvrir l'album",
    text: 'Le serveur ne répond pas pour le moment. Vérifiez votre connexion, puis réessayez.'
  },
  visitor: {
    title: 'Album privé ou introuvable',
    text: "Cet album n'est pas public. Connectez-vous pour le voir si son auteur vous y a donné accès."
  }
} as const
const content = computed(() => CONTENT[props.kind])
</script>

<style scoped>
.album-missing {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 460px;
  margin: 48px auto;
  padding: 0 16px;
  text-align: center;
}

/* Pile de trois photos inclinées ; celle du dessus est un cadre vide. */
.album-missing__art {
  position: relative;
  width: 180px;
  height: 160px;
  margin-bottom: 28px;
}

.album-missing__art::before {
  content: '';
  position: absolute;
  inset: 10px -20px -6px;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgba(var(--v-theme-primary), var(--pm-alpha-12)), transparent);
}

.album-missing__photo {
  position: absolute;
  top: 12px;
  left: 30px;
  width: 120px;
  height: 136px;
  padding: 8px 8px 26px;
  border-radius: var(--pm-radius-xs);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-md);
}

.album-missing__photo::after {
  content: '';
  display: block;
  height: 100%;
  border-radius: var(--pm-radius-xs);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-18));
}

.album-missing__photo--back {
  transform: rotate(-12deg) translate(-18px, 6px);
}

.album-missing__photo--back::after {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.album-missing__photo--middle {
  transform: rotate(9deg) translate(20px, 2px);
}

.album-missing__photo--front {
  transform: rotate(-2deg);
  animation: album-missing-float 4s ease-in-out infinite;
}

.album-missing__photo--front::after {
  display: none;
}

.album-missing__frame {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  border: 2px dashed rgba(var(--v-theme-primary), var(--pm-alpha-50));
  border-radius: var(--pm-radius-xs);
  color: rgb(var(--v-theme-primaryText));
}

@keyframes album-missing-float {
  50% {
    transform: rotate(-2deg) translateY(-6px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .album-missing__photo--front {
    animation: none;
  }
}

.album-missing__title {
  margin: 0 0 8px;
  font-size: var(--pm-text-2xl);
  font-weight: 700;
}

.album-missing__text {
  margin: 0 0 24px;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.album-missing__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px;
}
</style>
