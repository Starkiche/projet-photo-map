<template>
  <!-- « Complétez votre profil » (son propre profil, tant qu'il manque quelque chose) : anneau de
       progression et message qui suit l'avancement, puis une tuile par étape. Tuile à faire : toute
       cliquable (ouvre l'action) ; tuile faite : cochée, en vert, rangée à la fin. -->
  <section v-if="!allComplete" class="completion">
    <div class="completion__head">
      <div class="completion__ring" role="img" :aria-label="`${completedCount} étapes sur ${items.length}`">
        <svg viewBox="0 0 44 44">
          <circle cx="22" cy="22" r="19" class="completion__ring-track" />
          <circle
            cx="22"
            cy="22"
            r="19"
            class="completion__ring-value"
            pathLength="100"
            :style="{ strokeDashoffset: 100 - progress }"
          />
        </svg>
        <span class="completion__ring-label">
          <strong>{{ completedCount }}</strong>/{{ items.length }}
        </span>
      </div>
      <div class="completion__intro">
        <h2 class="completion__title">Complétez votre profil</h2>
        <p class="completion__subtitle">{{ encouragement }}</p>
      </div>
    </div>

    <div class="completion__steps">
      <component
        :is="item.done ? 'div' : 'button'"
        v-for="item in sortedItems"
        :key="item.key"
        :type="item.done ? undefined : 'button'"
        class="completion-step"
        :class="{ 'completion-step--done': item.done }"
        :style="{ '--step-color': item.color }"
        @click="!item.done && item.action()"
      >
        <span class="completion-step__icon">
          <v-icon :icon="item.done ? mdiCheck : item.icon" size="20" />
        </span>
        <span class="completion-step__text">
          <span class="completion-step__label">{{ item.label }}</span>
          <span class="completion-step__hint">
            <template v-if="item.done">C'est fait</template>
            <template v-else>
              {{ item.cta }}
              <v-icon :icon="mdiArrowRight" size="14" />
            </template>
          </span>
        </span>
      </component>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { PublicProfile } from '@/services/usersService'
import { isProfileComplete } from '../helpers/profileCompletion'
import {
  mdiAccountCircleOutline,
  mdiArrowRight,
  mdiBookOpenPageVariantOutline,
  mdiCheck,
  mdiHeartOutline,
  mdiImageOutline,
  mdiMapMarkerOutline,
  mdiTextAccount,
  mdiTagTextOutline
} from '@mdi/js'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { computed } from 'vue'
import { PALETTE } from '@/assets/styles/palette'

const props = defineProps<{ profile: PublicProfile }>()

const emit = defineEmits<{ 'trigger-avatar': []; 'trigger-cover': []; 'add-album': []; 'add-address': [] }>()

const goToProfileSettings = () => router.push({ name: RouteName.SETTINGS, query: { section: 'profile' } })

const items = computed(() => [
  {
    key: 'pseudo',
    label: 'Votre pseudo',
    cta: 'Ajouter',
    icon: mdiTagTextOutline,
    color: PALETTE.pmGrape,
    done: !!props.profile.displayName,
    action: goToProfileSettings
  },
  {
    key: 'avatar',
    label: 'Photo de profil',
    cta: 'Ajouter',
    icon: mdiAccountCircleOutline,
    color: PALETTE.pmMapBlue,
    done: !!props.profile.avatarUrl,
    action: () => emit('trigger-avatar')
  },
  {
    key: 'cover',
    label: 'Photo de couverture',
    cta: 'Ajouter',
    icon: mdiImageOutline,
    color: PALETTE.pmSage,
    done: !!props.profile.coverUrl,
    action: () => emit('trigger-cover')
  },
  { key: 'bio', label: 'Une bio', cta: 'Rédiger', icon: mdiTextAccount, color: PALETTE.pmAmber, done: !!props.profile.bio, action: goToProfileSettings },
  {
    key: 'interests',
    label: "Centres d'intérêt photo",
    cta: 'Choisir',
    icon: mdiHeartOutline,
    color: PALETTE.pmCoral,
    done: props.profile.interests.length > 0,
    action: goToProfileSettings
  },
  {
    key: 'album',
    label: 'Un premier album',
    cta: 'Créer',
    icon: mdiBookOpenPageVariantOutline,
    color: PALETTE.pmEmerald,
    done: props.profile.voyageCount > 0,
    action: () => emit('add-album')
  },
  {
    key: 'address',
    label: 'Une première adresse',
    cta: 'Ajouter',
    icon: mdiMapMarkerOutline,
    color: PALETTE.pmAmber,
    done: props.profile.addressCount > 0,
    action: () => emit('add-address')
  }
])

// Étapes à faire d'abord, celles déjà faites à la fin.
const sortedItems = computed(() => [...items.value.filter((i) => !i.done), ...items.value.filter((i) => i.done)])
const completedCount = computed(() => items.value.filter((i) => i.done).length)
const progress = computed(() => Math.round((completedCount.value / items.value.length) * 100))
const allComplete = computed(() => isProfileComplete(props.profile))

const encouragement = computed(() => {
  const left = items.value.length - completedCount.value
  if (left === 1) return 'Plus qu’une étape et votre profil est prêt à être découvert !'
  if (completedCount.value === 0) return 'Quelques minutes pour un profil qui donne envie de vous suivre.'
  if (progress.value >= 50) return `Vous y êtes presque : encore ${left} étapes.`
  return `Bien parti ! Encore ${left} étapes pour un profil qui donne envie de vous suivre.`
})
</script>

<style scoped>
.completion {
  margin-top: 28px;
  padding: 22px;
  border: 1px solid rgba(var(--v-theme-primary), var(--pm-alpha-12));
  border-radius: var(--pm-radius-xl);
  background:
    radial-gradient(circle at 0% 0%, rgba(var(--v-theme-primary), var(--pm-alpha-12)), transparent 55%),
    rgb(var(--v-theme-surface));
}

.completion__head {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 18px;
}

/* Anneau de progression : l'arc se remplit en douceur quand une étape est faite. */
.completion__ring {
  position: relative;
  flex-shrink: 0;
  width: 64px;
  height: 64px;
}

.completion__ring svg {
  width: 100%;
  height: 100%;
  rotate: -90deg;
}

.completion__ring-track,
.completion__ring-value {
  fill: none;
  stroke-width: 4.5;
}

.completion__ring-track {
  stroke: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.completion__ring-value {
  stroke: rgb(var(--v-theme-primary));
  stroke-linecap: round;
  stroke-dasharray: 100;
  transition: stroke-dashoffset 0.8s ease;
}

.completion__ring-label {
  position: absolute;
  inset: 0;
  display: flex;
  flex-wrap: wrap;
  align-content: center;
  align-items: baseline;
  justify-content: center;
  white-space: nowrap;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.completion__ring-label strong {
  font-size: var(--pm-text-xl);
  font-weight: 800;
  color: rgb(var(--v-theme-on-surface));
}

/* !important : typography.scss impose la taille des h2. */
.completion__title {
  margin: 0;
  font-size: var(--pm-text-xl) !important;
  font-weight: 800;
  line-height: 1.2 !important;
}

.completion__subtitle {
  margin: 4px 0 0;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.completion__steps {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px;
}

.completion-step {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  padding: 12px 14px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-surface));
  text-align: left;
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease,
    translate 0.2s ease;
}

button.completion-step:hover {
  border-color: color-mix(in srgb, var(--step-color) 45%, transparent);
  box-shadow: var(--pm-shadow-primary);
  translate: 0 -2px;
}

.completion-step__icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: var(--pm-radius-md);
  background: color-mix(in srgb, var(--step-color) 13%, transparent);
  color: var(--step-color);
}

.completion-step__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.completion-step__label {
  font-size: var(--pm-text-md);
  font-weight: 700;
  line-height: 1.25;
}

.completion-step__hint {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: var(--pm-text-sm);
  font-weight: 700;
  color: var(--step-color);
}

/* Étape faite : verte, cochée, discrète (couleurs posées ici : la couleur de l'étape est en style
   en ligne, une variable redéfinie dans cette classe ne l'emporterait pas). */
.completion-step--done .completion-step__icon {
  background: rgba(var(--v-theme-pmEmerald), var(--pm-alpha-12));
  color: rgb(var(--v-theme-pmEmerald));
}

.completion-step--done .completion-step__hint {
  color: rgb(var(--v-theme-pmEmerald));
}

.completion-step--done {
  border-style: dashed;
  background: transparent;
  opacity: var(--pm-alpha-75);
}

.completion-step--done .completion-step__label {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.completion-step--done .completion-step__hint {
  font-weight: 600;
}

@media (max-width: 559px) {
  .completion {
    padding: 18px 16px;
  }

  .completion__steps {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .completion-step {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }

}
</style>
