<template>
  <!-- Qui vient (aperçu) : « Tout le monde », ou l'avatar et le nom de chacun. Personne : rien. -->
  <div v-if="joined.length" class="tp-people">
    <span v-if="isEveryone" class="tp-people__all">
      <v-icon :icon="mdiAccountGroupOutline" size="12" />
      Tout le monde
    </span>
    <template v-else>
      <span v-for="person in joined" :key="person.id" class="tp-people__person">
        <img v-if="person.avatarUrl" :src="person.avatarUrl" alt="" class="tp-people__avatar" />
        <span v-else class="tp-people__avatar tp-people__avatar--initial">{{ person.displayName.charAt(0).toUpperCase() }}</span>
        {{ person.displayName }}
      </span>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { ITripParticipant } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { mdiAccountGroupOutline } from '@mdi/js'
import { computed } from 'vue'

const props = defineProps<{ ids?: number[]; participants: ITripParticipant[] }>()

const joined = computed(() => props.participants.filter((p) => props.ids?.includes(p.id)))
const isEveryone = computed(() => props.participants.length > 1 && joined.value.length === props.participants.length)
</script>

<style scoped>
.tp-people {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
  margin-top: 3px;
}

.tp-people__all,
.tp-people__person {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 8px 1px 2px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-pmPaper));
  color: rgb(var(--v-theme-pmInk));
  font-size: var(--pm-text-xs);
  font-weight: 600;
}

.tp-people__all {
  padding-left: 7px;
  background: rgb(var(--v-theme-pmParchment));
  color: rgb(var(--v-theme-pmGreen));
}

.tp-people__avatar {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  object-fit: cover;
}

.tp-people__avatar--initial {
  display: grid;
  place-items: center;
  background: rgb(var(--v-theme-pmGreen));
  color: rgb(var(--v-theme-pmWhite));
  font-size: 0.62rem;
  font-weight: 800;
}
</style>
