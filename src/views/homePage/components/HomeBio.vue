<template>
  <!-- Bio : sous le nom, dans un cadre (carte claire, guillemet en pastille à gauche) pour qu'elle ne
       soit pas qu'un texte posé sur la page. Son propre profil comme celui d'un autre. -->
  <figure v-if="bio" class="profile-bio">
    <span class="profile-bio__quote" aria-hidden="true">
      <v-icon :icon="mdiFormatQuoteOpen" size="18" />
    </span>
    <blockquote class="profile-bio__text">{{ bio }}</blockquote>
  </figure>
</template>

<script setup lang="ts">
import { mdiFormatQuoteOpen } from '@mdi/js'

defineProps<{ bio?: string }>()
</script>

<style scoped>
.profile-bio {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  max-width: 640px;
  margin: 0;
  padding: 16px 20px 16px 16px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-sm);
}

.profile-bio__quote {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

/* Retours à la ligne de la bio conservés. */
.profile-bio__text {
  min-width: 0;
  margin: 0;
  padding-top: 4px;
  font-size: var(--pm-text-lg);
  line-height: 1.6;
  white-space: pre-line;
  overflow-wrap: anywhere;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

/* Téléphone : toute la largeur, texte aligné à gauche (plus lisible dans un cadre que centré). */
@media (max-width: 559px) {
  .profile-bio {
    align-self: stretch;
    max-width: none;
    padding: 14px 16px 14px 12px;
    gap: 12px;
    text-align: left;
  }

  .profile-bio__text {
    padding-top: 3px;
    font-size: var(--pm-text-md);
  }
}
</style>
