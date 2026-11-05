<template>
  <!-- Bio : un paragraphe sous le nom, dans l'en-tête du profil (comme l'exemple de /bienvenue/profil). -->
  <p v-if="bio" class="profile-bio">{{ bio }}</p>
</template>

<script setup lang="ts">
defineProps<{ bio?: string }>()
</script>

<style scoped>
/* Retours à la ligne de la bio conservés. */
.profile-bio {
  max-width: 640px;
  margin: 0;
  font-size: var(--pm-text-lg);
  line-height: 1.6;
  white-space: pre-line;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}
</style>
