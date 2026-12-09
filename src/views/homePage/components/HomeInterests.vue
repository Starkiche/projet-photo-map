<template>
  <!-- Centres d'intérêt photo : petites pastilles sous la bio (plus de titre de section). -->
  <ul v-if="resolvedInterests.length" class="profile-interests" aria-label="Centres d'intérêt photo">
    <li v-for="interest in resolvedInterests" :key="interest.value" class="profile-interests__chip">
      <v-icon :icon="interest.icon" size="14" />
      {{ interest.label }}
    </li>
  </ul>
</template>

<script setup lang="ts">
import { getInterestByValue, type IPhotographyInterest } from '@/constants/photographyInterests'
import { computed } from 'vue'

const props = defineProps<{ interests: string[] }>()

const resolvedInterests = computed<IPhotographyInterest[]>(() =>
  props.interests.map(getInterestByValue).filter((i): i is IPhotographyInterest => i !== undefined)
)
</script>

<style scoped>
.profile-interests {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.profile-interests__chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  color: rgb(var(--v-theme-primaryText));
  font-size: var(--pm-text-md);
  font-weight: 600;
}
</style>
