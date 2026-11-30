<template>
  <div class="all-pictures-container">
    <ProfileGlobe :username="username" />
  </div>
</template>

<script setup lang="ts">
import ProfileGlobe from './components/ProfileGlobe.vue'

const { username } = defineProps<{ username: string }>()
</script>

<style scoped lang="scss">
/* Moins le bandeau « Globe de B » (`--profile-bar-h`) et, sur mobile, la bannière du haut
   (`--mobile-header-h`), affichés au-dessus (AppLayoutDefault.vue) : sinon le conteneur, d'une
   hauteur de page entière, dépassait en bas et coupait la bascule 2D / 3D. */
.all-pictures-container {
  width: 100%;
  height: calc(100% - var(--profile-bar-h, 0px) - var(--mobile-header-h, 0px));
  min-height: calc(100% - var(--profile-bar-h, 0px) - var(--mobile-header-h, 0px));
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

@media (max-width: 1023px) {
  .all-pictures-container {
    align-items: stretch;
  }
}
</style>
