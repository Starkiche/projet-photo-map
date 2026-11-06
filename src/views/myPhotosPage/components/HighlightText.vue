<template>
  <!-- Texte avec la partie recherchée en gras (sans tenir compte des majuscules ni des accents). -->
  <span>
    <template v-for="(part, index) in parts" :key="index">
      <mark v-if="part.match" class="highlight-text__match">{{ part.text }}</mark>
      <template v-else>{{ part.text }}</template>
    </template>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ text: string; query: string }>()

// Lettre par lettre sans accent (même longueur que le texte d'origine, pour couper au bon endroit).
const fold = (value: string) =>
  [...value].map((c) => c.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().charAt(0) || c).join('')

const parts = computed(() => {
  const needle = fold(props.query.trim())
  if (!needle) return [{ text: props.text, match: false }]
  const haystack = fold(props.text)
  const start = haystack.indexOf(needle)
  if (start < 0) return [{ text: props.text, match: false }]
  const chars = [...props.text]
  return [
    { text: chars.slice(0, start).join(''), match: false },
    { text: chars.slice(start, start + needle.length).join(''), match: true },
    { text: chars.slice(start + needle.length).join(''), match: false }
  ].filter((p) => p.text)
})
</script>

<style scoped>
.highlight-text__match {
  background: none;
  color: inherit;
  text-decoration: underline;
  text-decoration-color: rgb(var(--v-theme-primary));
  text-decoration-thickness: 2px;
  text-underline-offset: 3px;
}
</style>
