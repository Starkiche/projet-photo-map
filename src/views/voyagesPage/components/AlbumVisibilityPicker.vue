<template>
  <!-- Visibilité d'un album en 3 cartes à choisir (création et modification d'un album) : chaque
       niveau est expliqué, plutôt qu'une liste déroulante. -->
  <div class="album-visibility" role="radiogroup" aria-label="Visibilité de l'album">
    <button
      v-for="option in VISIBILITY_CHOICES"
      :key="option.value"
      type="button"
      role="radio"
      :aria-checked="model === option.value"
      :disabled="disablePrivate && option.value === 'private'"
      :title="disablePrivate && option.value === 'private' ? 'Un album partagé ne peut pas être privé' : undefined"
      class="album-visibility__option"
      :class="{ 'album-visibility__option--active': model === option.value }"
      :style="{ '--option-color': `var(--v-theme-${option.color})` }"
      @click="model = option.value"
    >
      <v-icon :icon="option.icon" size="22" class="album-visibility__icon" />
      <span class="album-visibility__label">{{ option.label }}</span>
      <span class="album-visibility__desc">{{ option.description }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { mdiAccountMultipleOutline, mdiEarth, mdiLockOutline } from '@mdi/js'
import type { AlbumVisibility } from '../constants/albumVisibilityOptions'

const model = defineModel<AlbumVisibility | undefined>()
// Album partagé : public ou abonnés seulement.
defineProps<{ disablePrivate?: boolean }>()

// `color` : code couleur de chaque visibilité (le même que les chips des albums), appliqué au choix
// sélectionné.
const VISIBILITY_CHOICES: {
  value: AlbumVisibility
  label: string
  description: string
  icon: string
  color: string
}[] = [
  {
    value: 'public',
    label: 'Public',
    description: 'Tout le monde, même sans compte',
    icon: mdiEarth,
    color: 'success'
  },
  {
    value: 'followers',
    label: 'Abonnés',
    description: 'Seulement vos abonnés',
    icon: mdiAccountMultipleOutline,
    color: 'warning'
  },
  { value: 'private', label: 'Privé', description: 'Uniquement vous', icon: mdiLockOutline, color: 'error' }
]
</script>

<style scoped>
.album-visibility {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.album-visibility__option {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px 8px;
  border-radius: var(--pm-radius-lg);
  border: 1.5px solid rgba(var(--v-border-color), 0.18);
  background: rgb(var(--v-theme-surface));
  color: inherit;
  text-align: center;
  appearance: none;
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}

.album-visibility__option:disabled {
  opacity: var(--pm-alpha-35);
  cursor: not-allowed;
}

.album-visibility__option--active {
  border-color: rgb(var(--option-color));
  background: rgba(var(--option-color), 0.1);
}

.album-visibility__icon {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.album-visibility__option--active .album-visibility__icon,
.album-visibility__option--active .album-visibility__label {
  color: rgb(var(--option-color));
}

.album-visibility__label {
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.album-visibility__desc {
  font-size: var(--pm-text-2xs);
  line-height: 1.3;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
