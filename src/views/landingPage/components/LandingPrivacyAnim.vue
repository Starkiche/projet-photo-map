<template>
  <div class="privacy-anim" aria-hidden="true">
    <div class="privacy-anim__selector">
      <div class="privacy-anim__indicator" :style="{ transform: `translateX(${current * 100}%)` }" />
      <div
        v-for="(option, i) in options"
        :key="option.label"
        class="privacy-anim__option"
        :class="{ 'privacy-anim__option--active': current === i }"
      >
        <v-icon :icon="option.icon" size="16" />
        <span>{{ option.label }}</span>
      </div>
    </div>

    <!-- Audience : chaque palier éteint une partie des avatars, jusqu'à ne laisser que « vous ».
         Rouge = vous, orange = vos abonnés, bleu = tous les autres. -->
    <div class="privacy-anim__audience">
      <div
        v-for="(rank, i) in AVATAR_RANKS"
        :key="i"
        class="privacy-anim__avatar"
        :class="[
          `privacy-anim__avatar--${rank === 0 ? 'me' : rank < FOLLOWERS_AUDIENCE ? 'follower' : 'other'}`,
          { 'privacy-anim__avatar--off': rank >= currentOption.audience }
        ]"
      >
        <v-icon :icon="rank === 0 ? mdiAccountCircle : mdiAccount" size="18" />
      </div>
    </div>

    <div class="privacy-anim__caption">
      <Transition name="privacy-caption" mode="out-in">
        <span :key="current">{{ currentOption.caption }}</span>
      </Transition>
    </div>
  </div>
</template>

<script setup lang="ts">
import { mdiAccount, mdiAccountCircle, mdiAccountGroup, mdiEarth, mdiLockOutline } from '@mdi/js'
import { computed, onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps<{ active: boolean }>()

// Rangs 1 à 4 = vos abonnés (orange) : ce sont eux qui restent allumés au palier « Abonnés ».
const FOLLOWERS_AUDIENCE = 5

// `audience` = nombre d'avatars allumés pour ce palier.
const options = [
  { label: 'Public', icon: mdiEarth, audience: 14, caption: "Tout le monde peut voir l'album" },
  { label: 'Abonnés', icon: mdiAccountGroup, audience: FOLLOWERS_AUDIENCE, caption: 'Seuls vos abonnés le voient' },
  { label: 'Privé', icon: mdiLockOutline, audience: 1, caption: 'Vous seul y avez accès' }
]

// Ordre d'extinction des avatars (0 = vous, toujours allumé) — mélangé pour que la grille ne se
// vide pas de façon linéaire, gauche à droite.
const AVATAR_RANKS = [7, 3, 11, 0, 9, 5, 13, 2, 10, 6, 1, 12, 4, 8]

const STEP_MS = 2600
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Sans animation : on reste sur « Privé », le palier le plus parlant.
const current = ref(reducedMotion ? 2 : 0)
const currentOption = computed(() => options[current.value]!)
let timer: ReturnType<typeof setInterval> | null = null

watch(
  () => props.active,
  (active) => {
    if (reducedMotion) return
    if (active && !timer) {
      timer = setInterval(() => (current.value = (current.value + 1) % options.length), STEP_MS)
    } else if (!active && timer) {
      clearInterval(timer)
      timer = null
    }
  },
  { immediate: true }
)

onBeforeUnmount(() => timer && clearInterval(timer))
</script>

<style scoped>
.privacy-anim {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.privacy-anim__selector {
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  padding: 4px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-8));
}

.privacy-anim__indicator {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 4px;
  width: calc((100% - 8px) / 3);
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-shadow-strong);
  transition: transform 0.5s cubic-bezier(0.65, 0, 0.35, 1);
}

.privacy-anim__option {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 6px;
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-60));
  font-size: var(--pm-text-sm);
  font-weight: 600;
  white-space: nowrap;
  transition: color 0.4s;
}

.privacy-anim__option--active {
  color: white;
}

.privacy-anim__audience {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 10px;
  justify-items: center;
}

.privacy-anim__avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  color: white;
  transition:
    opacity 0.45s,
    transform 0.45s cubic-bezier(0.34, 1.56, 0.64, 1),
    background 0.45s;
}

.privacy-anim__avatar--me {
  background: rgb(var(--v-theme-pmRed));
  box-shadow: var(--pm-ring-focus);
}

.privacy-anim__avatar--follower {
  background: rgb(var(--v-theme-pmOrange));
}

.privacy-anim__avatar--other {
  background: rgb(var(--v-theme-pmSky));
}

.privacy-anim__avatar--off {
  opacity: var(--pm-alpha-18);
  transform: scale(0.72);
}

.privacy-anim__caption {
  min-height: 1.4em;
  text-align: center;
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-75));
  font-size: var(--pm-text-md);
  font-weight: 600;
}

.privacy-caption-enter-active,
.privacy-caption-leave-active {
  transition:
    opacity 0.25s,
    transform 0.25s;
}

.privacy-caption-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.privacy-caption-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

@media (max-width: 420px) {
  .privacy-anim__avatar {
    width: 30px;
    height: 30px;
  }
}
</style>
