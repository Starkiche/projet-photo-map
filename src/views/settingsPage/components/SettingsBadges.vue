<template>
  <div class="badges-page">
    <div v-if="isLoading" class="d-flex justify-center py-8">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <template v-else>
      <!-- En-tête : progression globale, médailles obtenues, prochain objectif. -->
      <section class="badges-hero">
        <div class="badges-hero__ring">
          <svg viewBox="0 0 100 100" class="badges-hero__ring-svg">
            <circle class="badges-hero__ring-track" cx="50" cy="50" r="44" />
            <circle
              class="badges-hero__ring-bar"
              cx="50"
              cy="50"
              r="44"
              :stroke-dasharray="RING_CIRCUMFERENCE"
              :stroke-dashoffset="mounted ? RING_CIRCUMFERENCE * (1 - unlockedCount / Math.max(totalCount, 1)) : RING_CIRCUMFERENCE"
            />
          </svg>
          <div class="badges-hero__ring-content">
            <v-icon :icon="mdiTrophyVariant" size="20" color="white" />
            <span class="badges-hero__ring-count">{{ unlockedCount }}<small>/{{ totalCount }}</small></span>
          </div>
        </div>

        <div class="badges-hero__text">
          <div class="badges-hero__title">Badges</div>
          <div class="badges-hero__subtitle">
            {{ unlockedCount === 0 ? 'Débloqués automatiquement selon votre activité' : `${unlockedCount} débloqué${unlockedCount > 1 ? 's' : ''} sur ${totalCount}` }}
          </div>
          <!-- Médaille la plus haute obtenue dans chaque catégorie. -->
          <div v-if="earnedMedals.length" class="badges-hero__medals">
            <span
              v-for="medal in earnedMedals"
              :key="medal.category"
              class="badges-hero__medal"
              :style="{ background: TIER_GRADIENTS[medal.tier] }"
              :title="`${medal.label} (${BADGE_TIER_LABELS[medal.tier]})`"
            >
              <v-icon :icon="BADGE_CATEGORY_ICONS[medal.category]" size="14" color="white" />
            </span>
          </div>
          <div v-if="nextGoal" class="badges-hero__goal">
            <v-icon :icon="mdiFlagCheckered" size="16" />
            <span>
              Plus que <strong>{{ nextGoal.remaining }}</strong> {{ BADGE_CATEGORY_UNIT_LABELS[nextGoal.category] }} pour
              <strong>{{ nextGoal.label }}</strong>
            </span>
          </div>
        </div>
      </section>

      <!-- Une carte par catégorie : piste des 3 paliers, puis progression vers le suivant. -->
      <div class="badges-grid">
        <section v-for="(group, groupIndex) in groups" :key="group.category" class="badge-card">
          <header class="badge-card__header">
            <span
              class="badge-card__icon"
              :style="{ background: group.currentTier ? TIER_GRADIENTS[group.currentTier] : undefined }"
              :class="{ 'badge-card__icon--none': !group.currentTier }"
            >
              <v-icon :icon="BADGE_CATEGORY_ICONS[group.category]" size="20" color="white" />
            </span>
            <div class="badge-card__heading">
              <div class="badge-card__name">{{ BADGE_CATEGORY_NAMES[group.category] }}</div>
              <div class="badge-card__count">{{ group.count }} {{ BADGE_CATEGORY_UNIT_LABELS[group.category] }}</div>
            </div>
            <span
              class="badge-card__tier"
              :style="group.currentTier ? { color: BADGE_TIER_COLORS[group.currentTier], borderColor: BADGE_TIER_COLORS[group.currentTier] } : undefined"
            >
              {{ group.currentTier ? BADGE_TIER_LABELS[group.currentTier] : 'Aucun palier' }}
            </span>
          </header>

          <!-- Piste : 3 médailles reliées par des segments qui se remplissent selon la progression. -->
          <div class="badge-track">
            <template v-for="(entry, index) in group.entries" :key="entry.tier">
              <div
                v-if="index > 0"
                class="badge-track__segment"
              >
                <span
                  class="badge-track__segment-fill"
                  :style="{ width: mounted ? `${group.segments[index - 1]! * 100}%` : '0%', background: BADGE_TIER_COLORS[entry.tier] }"
                />
              </div>
              <div
                class="badge-medal"
                :class="{ 'badge-medal--locked': !entry.unlocked }"
                :style="{ animationDelay: `${groupIndex * 80 + index * 90}ms` }"
              >
                <span
                  class="badge-medal__disc"
                  :style="entry.unlocked ? { background: TIER_GRADIENTS[entry.tier], boxShadow: `0 4px 14px ${BADGE_TIER_COLORS[entry.tier]}66` } : undefined"
                >
                  <v-icon :icon="entry.unlocked ? BADGE_CATEGORY_ICONS[group.category] : mdiLockOutline" size="20" :color="entry.unlocked ? 'white' : undefined" />
                  <span v-if="entry.unlocked" class="badge-medal__check"><v-icon :icon="mdiCheck" size="12" color="white" /></span>
                </span>
                <span class="badge-medal__tier">{{ BADGE_TIER_LABELS[entry.tier] }}</span>
                <span class="badge-medal__label">{{ entry.label }}</span>
                <span class="badge-medal__threshold">{{ entry.threshold }}</span>
              </div>
            </template>
          </div>

          <!-- Progression vers le prochain palier, ou palier maximum atteint. -->
          <div v-if="group.next" class="badge-card__next">
            <div class="badge-card__next-text">
              <span>Prochain : <strong>{{ group.next.label }}</strong></span>
              <span class="text-medium-emphasis">{{ group.count }} / {{ group.next.threshold }}</span>
            </div>
            <div class="badge-card__bar">
              <span
                class="badge-card__bar-fill"
                :style="{ width: mounted ? `${group.nextProgress * 100}%` : '0%', background: TIER_GRADIENTS[group.next.tier] }"
              />
            </div>
          </div>
          <div v-else class="badge-card__done">
            <v-icon :icon="mdiStarCircle" size="18" :color="BADGE_TIER_COLORS.gold" />
            Palier maximum atteint
          </div>
        </section>
      </div>

      <!-- Succès du Défi quotidien : badges ponctuels (débloqués une fois pour toutes), pas des paliers. -->
      <section v-if="achievements.length" class="challenge-achievements">
        <header class="challenge-achievements__header">
          <span class="challenge-achievements__icon"><v-icon :icon="mdiMapMarkerQuestionOutline" size="20" color="pmWhite" /></span>
          <div>
            <div class="badge-card__name">Défi quotidien</div>
            <div class="badge-card__count">{{ achievements.filter((a) => a.unlocked).length }} / {{ achievements.length }} succès</div>
          </div>
        </header>
        <div class="challenge-achievements__list">
          <div
            v-for="achievement in achievements"
            :key="achievement.key"
            class="challenge-achievement"
            :class="{ 'challenge-achievement--locked': !achievement.unlocked }"
          >
            <span
              class="challenge-achievement__disc"
              :style="achievement.unlocked ? { background: CHALLENGE_ACHIEVEMENT_GRADIENT } : undefined"
            >
              <v-icon
                :icon="achievement.unlocked ? CHALLENGE_ACHIEVEMENT_ICONS[achievement.key] : mdiLockOutline"
                size="20"
                :color="achievement.unlocked ? 'pmWhite' : undefined"
              />
            </span>
            <span class="challenge-achievement__label">{{ achievement.label }}</span>
            <span class="challenge-achievement__desc">{{ achievement.description }}</span>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import {
  BADGE_CATEGORY_ICONS,
  BADGE_CATEGORY_NAMES,
  BADGE_CATEGORY_UNIT_LABELS,
  BADGE_TIER_COLORS,
  BADGE_TIER_LABELS,
  CHALLENGE_ACHIEVEMENT_GRADIENT,
  CHALLENGE_ACHIEVEMENT_ICONS
} from '@/constants/badgeDisplay'
import {
  usersService,
  type BadgeCatalogEntry,
  type BadgeCategory,
  type BadgeTier,
  type ChallengeAchievement
} from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import { mdiCheck, mdiFlagCheckered, mdiLockOutline, mdiMapMarkerQuestionOutline, mdiStarCircle, mdiTrophyVariant } from '@mdi/js'
import { computed, nextTick, onMounted, ref } from 'vue'
import { PALETTE } from '@/assets/styles/palette'

// Rendu "métal" des médailles débloquées (dégradés fixes, indépendants du thème — même choix que
// BADGE_TIER_COLORS).
const TIER_GRADIENTS: Record<BadgeTier, string> = {
  bronze: `linear-gradient(135deg, ${PALETTE.pmHoney} 0%, ${PALETTE.pmRust} 45%, ${PALETTE.pmBronze} 100%)`,
  silver: `linear-gradient(135deg, ${PALETTE.pmWhite} 0%, ${PALETTE.pmSilver} 45%, ${PALETTE.pmGray} 100%)`,
  gold: `linear-gradient(135deg, ${PALETTE.pmHoney} 0%, ${PALETTE.pmGold} 45%, ${PALETTE.pmOchre} 100%)`
}
const RING_CIRCUMFERENCE = 2 * Math.PI * 44

const authStore = useAuthStore()
const isLoading = ref(true)
const catalog = ref<BadgeCatalogEntry[]>([])
const achievements = ref<ChallengeAchievement[]>([])
// Passe à true juste après l'affichage : déclenche le remplissage animé des jauges.
const mounted = ref(false)

onMounted(async () => {
  if (!authStore.currentUsername) {
    isLoading.value = false
    return
  }
  try {
    const profile = await usersService.getByUsername(authStore.currentUsername)
    catalog.value = profile.badgeCatalog
    achievements.value = profile.challengeAchievements ?? []
  } finally {
    isLoading.value = false
    await nextTick()
    requestAnimationFrame(() => (mounted.value = true))
  }
})

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

// Regroupe les 12 entrées du catalogue (4 catégories x 3 paliers) par catégorie, dans l'ordre
// bronze/argent/or déjà garanti par computeBadgeCatalog() côté backend, avec la progression :
// - segments : remplissage de la ligne entre deux médailles successives ;
// - next / nextProgress : prochain palier et avancement depuis le palier précédent.
const groups = computed(() => {
  const byCategory = new Map<BadgeCategory, BadgeCatalogEntry[]>()
  for (const entry of catalog.value) {
    if (!byCategory.has(entry.category)) byCategory.set(entry.category, [])
    byCategory.get(entry.category)!.push(entry)
  }
  return [...byCategory.entries()].map(([category, entries]) => {
    const count = entries[0]?.count ?? 0
    const unlocked = entries.filter((e) => e.unlocked)
    const currentTier = unlocked.length ? unlocked[unlocked.length - 1]!.tier : null
    const nextIndex = entries.findIndex((e) => !e.unlocked)
    const next = nextIndex >= 0 ? entries[nextIndex]! : null
    const previousThreshold = nextIndex > 0 ? entries[nextIndex - 1]!.threshold : 0
    const nextProgress = next ? clamp01((count - previousThreshold) / (next.threshold - previousThreshold)) : 1
    const segments = entries.slice(1).map((entry, i) => {
      const from = entries[i]!.threshold
      return clamp01((count - from) / (entry.threshold - from))
    })
    return { category, entries, count, currentTier, next, nextProgress, segments }
  })
})

const totalCount = computed(() => catalog.value.length)
const unlockedCount = computed(() => catalog.value.filter((e) => e.unlocked).length)

// Médaille la plus haute obtenue par catégorie (en-tête).
const earnedMedals = computed(() =>
  groups.value
    .filter((g) => g.currentTier)
    .map((g) => {
      const entry = g.entries.find((e) => e.tier === g.currentTier)!
      return { category: g.category, tier: g.currentTier!, label: entry.label }
    })
)

// Prochain objectif : le palier non débloqué le plus proche, en proportion du chemin restant.
const nextGoal = computed(() => {
  const candidates = groups.value
    .filter((g) => g.next)
    .map((g) => ({ category: g.category, label: g.next!.label, remaining: g.next!.threshold - g.count, progress: g.nextProgress }))
  candidates.sort((a, b) => b.progress - a.progress)
  return candidates[0] ?? null
})
</script>

<style scoped>
.badges-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

/* ---------- En-tête ---------- */
.badges-hero {
  position: relative;
  display: flex;
  align-items: center;
  gap: 20px;
  overflow: hidden;
  padding: 20px;
  border-radius: var(--pm-radius-xl);
  color: rgb(var(--v-theme-pmWhite));
  background:
    radial-gradient(circle at 85% 15%, rgba(var(--v-theme-pmWhite), var(--pm-alpha-18)) 0%, transparent 45%),
    linear-gradient(135deg, rgb(var(--v-theme-primary)) 0%, rgba(var(--v-theme-primary), var(--pm-alpha-75)) 100%);
  box-shadow: var(--pm-shadow-primary);
}

.badges-hero__ring {
  position: relative;
  flex-shrink: 0;
  width: 96px;
  height: 96px;
}

.badges-hero__ring-svg {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.badges-hero__ring-track,
.badges-hero__ring-bar {
  fill: none;
  stroke-width: 8;
}

.badges-hero__ring-track {
  stroke: rgba(var(--v-theme-pmWhite), var(--pm-alpha-25));
}

.badges-hero__ring-bar {
  stroke: rgb(var(--v-theme-pmWhite));
  stroke-linecap: round;
  transition: stroke-dashoffset 1s cubic-bezier(0.22, 1, 0.36, 1);
}

.badges-hero__ring-content {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
}

.badges-hero__ring-count {
  font-size: var(--pm-text-2xl);
  font-weight: 800;
  line-height: 1.1;
}

.badges-hero__ring-count small {
  font-size: var(--pm-text-xs);
  font-weight: 600;
  opacity: var(--pm-alpha-75);
}

.badges-hero__text {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.badges-hero__title {
  font-size: var(--pm-text-2xl);
  font-weight: 800;
  line-height: 1.1;
}

.badges-hero__subtitle {
  font-size: var(--pm-text-md);
  opacity: var(--pm-alpha-90);
}

.badges-hero__medals {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 2px;
}

.badges-hero__medal {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  box-shadow:
    var(--pm-ring-focus), var(--pm-shadow-strong);
}

.badges-hero__goal {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  margin-top: 4px;
  padding: 5px 10px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-sm);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
}

/* ---------- Cartes par catégorie ---------- */
.badges-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
}

@media (min-width: 1024px) {
  .badges-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.badge-card {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 18px;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-md);
}

.badge-card__header {
  display: flex;
  align-items: center;
  gap: 12px;
}

.badge-card__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  border-radius: var(--pm-radius-lg);
  box-shadow: var(--pm-shadow-md);
}

.badge-card__icon--none {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-25));
  box-shadow: none;
}

.badge-card__heading {
  flex: 1 1 auto;
  min-width: 0;
}

.badge-card__name {
  font-size: var(--pm-text-lg);
  font-weight: 700;
  color: rgb(var(--v-theme-on-surface));
}

.badge-card__count {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.badge-card__tier {
  flex-shrink: 0;
  padding: 3px 10px;
  border: 1.5px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-18));
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-xs);
  font-weight: 700;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

/* Piste des paliers : médaille — segment — médaille — segment — médaille. */
.badge-track {
  display: flex;
  align-items: flex-start;
}

.badge-track__segment {
  position: relative;
  flex: 1 1 auto;
  height: 4px;
  margin-top: 26px; /* centre vertical des disques (52px) */
  border-radius: 2px;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  overflow: hidden;
}

.badge-track__segment-fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 2px;
  transition: width 0.9s cubic-bezier(0.22, 1, 0.36, 1) 0.3s;
}

.badge-medal {
  display: flex;
  flex-direction: column;
  align-items: center;
  flex-shrink: 0;
  width: 84px;
  text-align: center;
  animation: badge-medal-in 0.5s cubic-bezier(0.34, 1.4, 0.64, 1) both;
}

.badge-medal__disc {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
}

/* Reflet sur les médailles débloquées. */
.badge-medal:not(.badge-medal--locked) .badge-medal__disc::after {
  content: '';
  position: absolute;
  inset: 4px 10px auto 10px;
  height: 40%;
  border-radius: 50% 50% 40% 40%;
  background: linear-gradient(to bottom, rgba(var(--v-theme-pmWhite), var(--pm-alpha-60)), rgba(var(--v-theme-pmWhite), 0));
  pointer-events: none;
}

.badge-medal--locked .badge-medal__disc {
  border: 2px dashed rgba(var(--v-theme-on-surface), var(--pm-alpha-25));
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-35));
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.badge-medal__check {
  position: absolute;
  right: -2px;
  bottom: -2px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: rgb(var(--v-theme-success, var(--v-theme-primary)));
  box-shadow: var(--pm-ring-focus);
}

.badge-medal__tier {
  margin-top: 8px;
  font-size: var(--pm-text-2xs);
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.badge-medal__label {
  margin-top: 2px;
  font-size: var(--pm-text-xs);
  font-weight: 600;
  line-height: 1.25;
  color: rgb(var(--v-theme-on-surface));
}

.badge-medal--locked .badge-medal__label {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-50));
}

.badge-medal__threshold {
  margin-top: 2px;
  font-size: var(--pm-text-2xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-50));
}

/* Progression vers le prochain palier. */
.badge-card__next {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.badge-card__next-text {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: var(--pm-text-sm);
  color: rgb(var(--v-theme-on-surface));
}

.badge-card__bar {
  position: relative;
  height: 8px;
  overflow: hidden;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.badge-card__bar-fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: var(--pm-radius-pill);
  transition: width 1s cubic-bezier(0.22, 1, 0.36, 1) 0.2s;
}

.badge-card__done {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: var(--pm-text-sm);
  font-weight: 600;
  color: rgb(var(--v-theme-on-surface));
}

@keyframes badge-medal-in {
  from {
    opacity: 0;
    transform: scale(0.6) translateY(8px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

/* Petits écrans : médailles un peu plus étroites pour que la piste tienne. */
@media (max-width: 380px) {
  .badge-medal {
    width: 72px;
  }

  .badges-hero {
    gap: 14px;
    padding: 16px;
  }

  .badges-hero__ring {
    width: 80px;
    height: 80px;
  }
}

/* --- Succès du Défi --- */
.challenge-achievements {
  margin-top: 16px;
  padding: 16px;
  border-radius: var(--pm-radius-lg);
  border: 1px solid rgba(var(--v-border-color), 0.12);
  background: rgb(var(--v-theme-surface));
}

.challenge-achievements__header {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.challenge-achievements__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: linear-gradient(135deg, rgb(var(--v-theme-pmLavender)) 0%, rgb(var(--v-theme-pmViolet)) 50%, rgb(var(--v-theme-pmGrape)) 100%);
}

.challenge-achievements__list {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.challenge-achievement {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  text-align: center;
}

.challenge-achievement__disc {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  box-shadow: var(--pm-shadow-strong);
}

.challenge-achievement--locked .challenge-achievement__disc {
  box-shadow: none;
}

.challenge-achievement__label {
  font-size: var(--pm-text-sm);
  font-weight: 700;
}

.challenge-achievement__desc {
  font-size: var(--pm-text-2xs);
  line-height: 1.3;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.challenge-achievement--locked .challenge-achievement__label {
  opacity: var(--pm-alpha-60);
}
</style>
