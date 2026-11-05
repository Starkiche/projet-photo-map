<template>
  <!-- Indicateur de chargement posé sur une carte ou le globe (zone parente en position relative),
       à la place de l'ancien écran plein page : le reste de la page reste visible et utilisable. -->
  <Transition name="map-loading-fade">
    <div v-if="show" class="map-loading" role="status" aria-live="polite">
      <span class="map-loading__pill">
        <v-progress-circular indeterminate size="18" width="2" color="primary" />
        {{ label }}
      </span>
    </div>
  </Transition>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ show: boolean; label?: string }>(), { label: 'Chargement…' })
</script>

<style scoped>
.map-loading {
  position: absolute;
  inset: 0;
  z-index: 5;
  display: grid;
  place-items: center;
  pointer-events: none;
}

.map-loading__pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-surface), var(--pm-alpha-90));
  box-shadow: var(--pm-shadow-md);
  color: rgb(var(--v-theme-on-surface));
  font-size: var(--pm-text-md);
  font-weight: 600;
}

.map-loading-fade-leave-active {
  transition: opacity 0.3s ease;
}

.map-loading-fade-leave-to {
  opacity: 0;
}
</style>
