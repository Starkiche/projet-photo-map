<template>
  <div class="trip-who">
    <!-- « Qui vient ? » sur une adresse ou un billet : avatars des inscrits, « J'y vais » / « Je n'y
         vais plus » pour soi, et inscription des autres (ex. participant sans compte) via le menu. -->
    <span v-if="joined.length" class="trip-who__avatars" :title="joined.map((p) => p.displayName).join(', ')">
      <v-avatar v-for="person in joined.slice(0, 4)" :key="person.id" size="22" color="primary" class="trip-who__avatar">
        <v-img alt="" v-if="person.avatarUrl" :src="person.avatarUrl" cover />
        <span v-else class="trip-who__initial">{{ person.displayName.charAt(0).toUpperCase() }}</span>
      </v-avatar>
      <span v-if="joined.length > 4" class="trip-who__more">+{{ joined.length - 4 }}</span>
    </span>
    <span v-else class="trip-who__none">{{ emptyLabel ?? "Personne pour l'instant" }}</span>

    <template v-if="canEdit">
      <button
        v-if="meId"
        type="button"
        class="trip-who__me"
        :class="{ 'trip-who__me--joined': iJoined }"
        :title="iJoined ? 'Je n\'y vais plus' : 'Je participe'"
        @click="join?.(kind, id, !iJoined)"
      >
        <v-icon :icon="iJoined ? mdiCheck : mdiAccountPlusOutline" size="14" />
        {{ joinLabel ?? "J'y vais" }}
      </button>

      <!-- Inscrire / désinscrire les autres participants. -->
      <v-menu v-if="others.length" location="bottom end" :close-on-content-click="false">
        <template #activator="{ props: menuProps }">
          <button v-bind="menuProps" type="button" class="trip-who__others" aria-label="Qui vient ?" title="Qui vient ?">
            <v-icon :icon="mdiAccountMultipleOutline" size="16" />
          </button>
        </template>
        <v-card class="trip-who__menu" rounded="lg">
          <div class="trip-who__menu-head">
            <span class="trip-who__menu-title">Qui vient ?</span>
            <!-- Tout le monde, ou (si tout le monde vient déjà) personne. -->
            <button v-if="everyoneJoined" type="button" class="trip-who__menu-all" @click="joinEveryone?.(kind, id, false)">Personne</button>
            <button v-else type="button" class="trip-who__menu-all" @click="joinEveryone?.(kind, id, true)">Tout le monde</button>
          </div>
          <label v-for="person in others" :key="person.id" class="trip-who__menu-row">
            <input type="checkbox" :checked="participantIds?.includes(person.id)" @change="join?.(kind, id, !participantIds?.includes(person.id), person.id)" />
            {{ person.displayName }}
            <span v-if="!person.hasAccount" class="trip-who__menu-hint">sans compte</span>
          </label>
        </v-card>
      </v-menu>
    </template>
  </div>
</template>

<script setup lang="ts">
import type { ITripParticipant } from '@/views/tripPlansPage/interfaces/ITripPlan'
import { TRIP_JOIN_EVERYONE_KEY, TRIP_JOIN_KEY, TRIP_ME_PARTICIPANT_KEY } from '@/views/tripPlansPage/tripPlaceDrag'
import { mdiAccountMultipleOutline, mdiAccountPlusOutline, mdiCheck } from '@mdi/js'
import { computed, inject, ref } from 'vue'

const props = defineProps<{
  kind: 'place' | 'ticket' | 'stay'
  id: number
  participantIds?: number[]
  participants: ITripParticipant[]
  canEdit: boolean
  // Texte quand personne n'est inscrit (prix total : « Tout le monde »).
  emptyLabel?: string
  // Libellé du bouton pour soi (hébergement : « J'y dors »).
  joinLabel?: string
}>()

const join = inject(TRIP_JOIN_KEY, null)
const joinEveryone = inject(TRIP_JOIN_EVERYONE_KEY, null)
const meIdRef = inject(TRIP_ME_PARTICIPANT_KEY, ref(null))
const meId = computed(() => meIdRef.value)

const joined = computed(() => props.participants.filter((p) => props.participantIds?.includes(p.id)))
const iJoined = computed(() => !!meId.value && !!props.participantIds?.includes(meId.value))
const others = computed(() => props.participants.filter((p) => p.id !== meId.value))
const everyoneJoined = computed(() => props.participants.length > 0 && props.participants.every((p) => props.participantIds?.includes(p.id)))
</script>

<style scoped>
.trip-who {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}

.trip-who__avatars {
  display: flex;
  align-items: center;
}

.trip-who__avatar {
  border: 2px solid rgb(var(--v-theme-surface));
}

.trip-who__avatar + .trip-who__avatar {
  margin-left: -7px;
}

.trip-who__initial {
  font-size: 0.62rem;
  font-weight: 800;
  color: rgb(var(--v-theme-pmWhite));
}

.trip-who__more {
  margin-left: 4px;
  font-size: var(--pm-text-xs);
  font-weight: 700;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.trip-who__none {
  font-size: var(--pm-text-xs);
  font-style: italic;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.trip-who__me {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-left: auto;
  padding: 2px 9px;
  border-radius: var(--pm-radius-pill);
  border: 1px solid rgba(var(--v-theme-primary), var(--pm-alpha-50));
  background: none;
  color: rgb(var(--v-theme-primaryText));
  font-size: var(--pm-text-xs);
  font-weight: 800;
  cursor: pointer;
}

.trip-who__me--joined {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.trip-who__others {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 50%;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  cursor: pointer;
}

.trip-who__menu {
  padding: 10px 12px;
  min-width: 200px;
}

.trip-who__menu-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
}

.trip-who__menu-title {
  font-size: var(--pm-text-xs);
  font-weight: 800;
}

.trip-who__menu-all {
  padding: 2px 10px;
  border: 1px solid rgba(var(--v-theme-primary), var(--pm-alpha-50));
  border-radius: var(--pm-radius-pill);
  background: none;
  color: rgb(var(--v-theme-primaryText));
  font-size: var(--pm-text-xs);
  font-weight: 800;
  cursor: pointer;
}

.trip-who__menu-all:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.trip-who__menu-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  font-size: var(--pm-text-md);
  cursor: pointer;
}

.trip-who__menu-row input {
  accent-color: rgb(var(--v-theme-primary));
}

.trip-who__menu-hint {
  margin-left: auto;
  font-size: var(--pm-text-2xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}
</style>
