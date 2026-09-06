<template>
  <div v-if="bio" class="bio-fullbleed">
    <div class="bio-content">
      <div ref="bioTextRef" class="bio-text" :class="{ 'bio-text--visible': isVisible }">
        <BaseTypography :text="bio" :variant="ITypographyVariant.body1" class="bio-text-white" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'

defineProps<{ bio?: string }>()

const bioTextRef = ref<HTMLElement | null>(null)
const isVisible = ref(false)

let observer: IntersectionObserver | null = null

onMounted(() => {
  observer = new IntersectionObserver(
    ([entry]) => {
      if (entry?.isIntersecting) {
        isVisible.value = true
        observer?.disconnect()
      }
    },
    { threshold: 0.2 }
  )
})

// La bio arrive de façon asynchrone (chargement du profil) : le `v-if="bio"` peut monter
// ce `div` bien après le `onMounted` du composant, donc on observe dès qu'il apparaît
// plutôt qu'une seule fois au montage.
watch(bioTextRef, (el) => {
  if (el) observer?.observe(el)
})

onBeforeUnmount(() => {
  observer?.disconnect()
})
</script>

<style>
/* Pleine largeur du contenu (dépasse le `px-5` du conteneur parent, cf. HomePage.vue) — PAS un
   full-bleed en `100vw` : sur cette page la colonne de contenu ne fait pas toute la largeur de
   l'écran (sidebar de navigation permanente à gauche, cf. AppProfileSidebar.vue), un `100vw`
   déborderait donc au-delà du contenu réel et provoquerait un scroll horizontal. `calc(100% + 40px)`
   ne dépasse que du padding réellement compensé, quelle que soit la largeur dispo. */
.bio-fullbleed {
  width: calc(100% + 40px);
  margin-left: -20px;
  margin-right: -20px;
  background-color: rgb(var(--v-theme-primary));
}

.bio-content {
  max-width: 700px;
  margin: 0 auto;
  padding: 48px 24px;
}

/* Couleur fixe (pas un token de thème comme `text-white900`) : le fond primary reste le même vert
   foncé quel que soit le thème clair/sombre, le texte doit donc toujours rester blanc, pas suivre
   l'inversion habituelle des tokens entre les deux thèmes. */
.bio-text-white {
  color: #fff !important;
}

.bio-text {
  opacity: 0;
  transform: translateX(-32px);
  transition:
    opacity 0.6s ease,
    transform 0.6s ease;
}

.bio-text--visible {
  opacity: 1;
  transform: translateX(0);
}
</style>
