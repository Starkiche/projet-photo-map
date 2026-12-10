<template>
  <!-- Profil d'un autre : une fois l'en-tête (photo, nom, Suivre) sorti de l'écran, une barre compacte
       glisse en haut avec sa photo, son nom et le bouton Suivre — qui reste ainsi à portée de pouce.
       Un appui sur le nom remonte en haut du profil. Ancre collée de hauteur nulle : la barre ne
       décale rien dans la page. -->
  <div class="sticky-anchor">
    <div class="sticky-header" :class="{ 'sticky-header--visible': visible }" :aria-hidden="!visible" :inert="!visible">
      <div class="sticky-header__inner">
        <button type="button" class="sticky-header__who" @click="scrollToTop">
          <v-avatar size="34" color="primary">
            <v-img v-if="avatarUrl" :src="avatarUrl" alt="" cover />
            <span v-else class="sticky-header__initial">{{ displayName.charAt(0).toUpperCase() }}</span>
          </v-avatar>
          <span class="sticky-header__names">
            <span class="sticky-header__name">{{ displayName }}</span>
            <span class="sticky-header__handle">@{{ username }}</span>
          </span>
        </button>
        <PmBtn
          v-if="followStatus"
          size="sm"
          :variant="followStatus === 'none' ? undefined : 'outline'"
          :icon="followStatus === 'none' ? mdiAccountPlusOutline : followStatus === 'following' ? mdiCheck : undefined"
          :text="followLabel"
          :loading="isLoading"
          class="sticky-header__follow"
          @click="$emit('toggle-follow')"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import type { FollowStatus } from '@/services/usersService'
import { mdiAccountPlusOutline, mdiCheck } from '@mdi/js'
import { computed, onBeforeUnmount, ref, watch } from 'vue'

const props = defineProps<{
  // En-tête du profil : la barre apparaît quand il est passé au-dessus de l'écran.
  target?: HTMLElement | null
  username: string
  displayName: string
  avatarUrl?: string
  // Absent sans compte : pas de bouton.
  followStatus?: FollowStatus
  isPrivate: boolean
  isLoading: boolean
}>()

defineEmits<{ 'toggle-follow': [] }>()

const visible = ref(false)

const followLabel = computed(() => {
  if (props.followStatus === 'following') return 'Abonné'
  if (props.followStatus === 'pending') return 'Demandé'
  return props.isPrivate ? 'Demander' : 'Suivre'
})

let observer: IntersectionObserver | null = null
watch(
  () => props.target,
  (el) => {
    observer?.disconnect()
    visible.value = false
    if (!el) return
    observer = new IntersectionObserver(([entry]) => {
      // Visible seulement quand l'en-tête est AU-DESSUS de l'écran (pas en dessous, au chargement).
      visible.value = !!entry && !entry.isIntersecting && entry.boundingClientRect.top < 0
    })
    observer.observe(el)
  },
  { immediate: true }
)
onBeforeUnmount(() => observer?.disconnect())

const scrollToTop = () => document.getElementById('main')?.scrollTo({ top: 0, behavior: 'smooth' })
</script>

<style scoped>
/* Collée en haut de #main (le conteneur qui défile), au-dessus des contenus de la page, sous la
   pastille des notifications (1006, mobile) et les fiches / overlays (1900+). */
.sticky-anchor {
  position: sticky;
  top: 0;
  z-index: 1002;
  height: 0;
}

.sticky-header {
  position: absolute;
  top: 0;
  right: 0;
  left: 0;
  background: rgba(var(--v-theme-mainBg), var(--pm-alpha-90));
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  box-shadow: var(--pm-shadow-sm);
  /* Cachée = hors écran ET invisible : un simple décalage laissait voir la barre (et son ombre)
     tout en haut de la page sur mobile, quand on tire la page vers le bas (rebond). La visibilité
     ne bascule qu'à la fin de la sortie, pour garder l'animation. */
  visibility: hidden;
  transform: translateY(-110%);
  transition:
    transform 0.25s ease,
    visibility 0s linear 0.25s;
}

.sticky-header--visible {
  visibility: visible;
  transform: translateY(0);
  transition:
    transform 0.25s ease,
    visibility 0s;
}

.sticky-header__inner {
  display: flex;
  align-items: center;
  gap: 12px;
  max-width: 980px;
  height: 56px;
  margin: 0 auto;
  padding: 0 24px;
}

.sticky-header__who {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 0;
  border: 0;
  background: none;
  color: rgb(var(--v-theme-on-surface));
  text-align: left;
  cursor: pointer;
}

.sticky-header__initial {
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-md);
  font-weight: 800;
}

.sticky-header__names {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.sticky-header__name {
  overflow: hidden;
  font-size: var(--pm-text-md);
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.sticky-header__handle {
  overflow: hidden;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  white-space: nowrap;
  text-overflow: ellipsis;
}

.sticky-header__follow {
  flex-shrink: 0;
  border-radius: var(--pm-radius-pill);
}

@media (prefers-reduced-motion: reduce) {
  .sticky-header {
    transition: none;
  }
}

@media (max-width: 559px) {
  /* Un peu d'air entre le haut de l'écran (et l'encoche, en appli installée) et le nom / le bouton. */
  .sticky-header {
    padding-top: calc(env(safe-area-inset-top, 0px) + 8px);
  }

  .sticky-header__inner {
    padding: 0 12px;
  }
}
</style>
