<template>
  <!-- Liste de classement du Défi (jour : fin de partie ; mois : page Défi). Podium or / argent /
       bronze, sa propre ligne surlignée, nombre de défis joués pour le classement du mois. -->
  <div v-if="!entries.length" class="text-center text-medium-emphasis py-6 pm-text-xs">{{ emptyText }}</div>
  <ol v-else class="challenge-ranking">
    <li v-for="entry in entries" :key="entry.username" class="challenge-ranking__row" :class="{ 'challenge-ranking__row--me': entry.isMe }">
      <span class="challenge-ranking__rank" :class="podiumClass(entry.rank)">{{ entry.rank }}</span>
      <v-avatar size="32" :color="entry.avatarUrl ? undefined : 'primary'">
        <v-img alt="" v-if="entry.avatarUrl" :src="entry.avatarUrl" cover />
        <span v-else class="pm-text-xs font-weight-bold text-white">{{ initial(entry) }}</span>
      </v-avatar>
      <span class="challenge-ranking__name">
        {{ entry.isMe ? 'Vous' : entry.displayName || entry.username }}
        <span v-if="entry.days !== undefined" class="challenge-ranking__days">{{ entry.days }} défi{{ entry.days > 1 ? 's' : '' }}</span>
      </span>
      <span class="challenge-ranking__score">{{ entry.score.toLocaleString('fr-FR') }}</span>
    </li>
  </ol>
</template>

<script setup lang="ts">
import type { ChallengeLeaderboardEntry } from '@/services/challengeService'

withDefaults(defineProps<{ entries: ChallengeLeaderboardEntry[]; emptyText?: string }>(), {
  emptyText: 'Personne pour le moment.'
})

const initial = (entry: ChallengeLeaderboardEntry) => (entry.displayName || entry.username || '?').charAt(0).toUpperCase()
const podiumClass = (rank: number) => (rank <= 3 ? `challenge-ranking__rank--${rank}` : '')
</script>

<style scoped>
.challenge-ranking {
  margin: 0;
  padding: 0;
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.challenge-ranking__row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: var(--pm-radius-md);
}

.challenge-ranking__row--me {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.challenge-ranking__rank {
  width: 28px;
  height: 28px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  font-weight: 800;
  font-size: var(--pm-text-md);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.challenge-ranking__rank--1 {
  color: rgb(var(--v-theme-pmWhite));
  background: rgb(var(--v-theme-pmGold));
}

.challenge-ranking__rank--2 {
  color: rgb(var(--v-theme-pmWhite));
  background: rgb(var(--v-theme-pmGray));
}

.challenge-ranking__rank--3 {
  color: rgb(var(--v-theme-pmWhite));
  background: rgb(var(--v-theme-pmRust));
}

.challenge-ranking__name {
  flex: 1;
  min-width: 0;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.challenge-ranking__days {
  margin-left: 6px;
  font-size: var(--pm-text-xs);
  font-weight: 500;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.challenge-ranking__score {
  font-weight: 800;
}
</style>
