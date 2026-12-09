<template>
  <!-- Choix d'une icône (catégorie ou sujet d'aide) parmi HELP_ICONS. -->
  <div class="help-icon-picker">
    <button
      v-for="(path, name) in HELP_ICONS"
      :key="name"
      type="button"
      class="help-icon-picker__item"
      :class="{ 'help-icon-picker__item--active': model === name }"
      :aria-label="String(name)"
      :aria-pressed="model === name"
      @click="model = String(name)"
    >
      <v-icon :icon="path" size="20" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { HELP_ICONS } from '../helpIcons'

const model = defineModel<string>({ required: true })
</script>

<style scoped>
.help-icon-picker {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(38px, 1fr));
  gap: 6px;
  max-height: 168px;
  overflow-y: auto;
  padding: 6px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.help-icon-picker__item {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 38px;
  border: 1.5px solid transparent;
  border-radius: var(--pm-radius-md);
  background: none;
  color: inherit;
  cursor: pointer;
}

.help-icon-picker__item:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.help-icon-picker__item--active {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}
</style>
