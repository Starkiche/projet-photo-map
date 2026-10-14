<template>
  <div
    class="scroll-to-top-wrapper"
    :style="{
      '--mobile-profile-tabs-offset': `${mobileProfileTabsOffset}px`,
      '--mobile-extra-offset': `${props.mobileExtraOffset}px`
    }"
  >
    <svg class="scroll-progress-ring" width="56" height="56" viewBox="0 0 56 56">
      <circle class="scroll-progress-ring__track" cx="28" cy="28" :r="radius" fill="none" stroke-width="3" />
      <circle
        class="scroll-progress-ring__bar"
        cx="28"
        cy="28"
        :r="radius"
        fill="none"
        stroke-width="3"
        stroke-linecap="round"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="dashOffset"
      />
    </svg>
    <v-btn :icon="mdiChevronUp" class="scroll-to-top-btn" size="44" variant="elevated" color="primary" @click="scrollToTop" />
  </div>
</template>

<script setup lang="ts">
import { useMobileProfileTabsButtonOffset } from '@/composables/utils/useProfileNavItems'
import { mdiChevronUp } from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

// `mobileExtraOffset` (px, mobile uniquement) : hauteur d'une barre fixe supplémentaire propre à la
// page, au-dessus du bottom nav (ex : onglets Photos / Notes de VoyageConsultPage.vue).
const props = withDefaults(defineProps<{ mobileExtraOffset?: number }>(), { mobileExtraOffset: 0 })

const mobileProfileTabsOffset = useMobileProfileTabsButtonOffset()
const radius = 26
const circumference = 2 * Math.PI * radius
const progress = ref(0)

const dashOffset = computed(() => circumference * (1 - progress.value))

let mainEl: HTMLElement | null = null

const onScroll = () => {
  if (!mainEl) return
  const maxScroll = mainEl.scrollHeight - mainEl.clientHeight
  progress.value = maxScroll > 0 ? Math.min(Math.max(mainEl.scrollTop / maxScroll, 0), 1) : 0
}

const scrollToTop = () => {
  mainEl?.scrollTo({ top: 0, behavior: 'smooth' })
}

onMounted(() => {
  mainEl = document.getElementById('main')
  mainEl?.addEventListener('scroll', onScroll, { passive: true })
  onScroll()
})

onBeforeUnmount(() => {
  mainEl?.removeEventListener('scroll', onScroll)
})
</script>

<style scoped>
.scroll-to-top-wrapper {
  position: fixed !important;
  /* `--mobile-profile-tabs-offset` (posée en inline style) : remonte ce bouton au-dessus de
     AppProfileMobileTabs.vue quand elle est affichée (pages profil, mobile) — sinon il se
     retrouverait caché derrière (cf. useMobileProfileTabsOffset). Nulle partout ailleurs. */
  bottom: calc(30px + var(--mobile-profile-tabs-offset, 0px));
  right: 16px;
  width: 56px;
  height: 56px;
  z-index: 1000;
}

.scroll-progress-ring {
  position: absolute;
  inset: 0;
  transform: rotate(-90deg);
  pointer-events: none;
}

.scroll-progress-ring__track {
  stroke: rgba(128, 128, 128, 0.25);
}

.scroll-progress-ring__bar {
  stroke: rgb(var(--v-theme-primary));
  transition: stroke-dashoffset 0.1s linear;
}

.scroll-to-top-btn {
  position: absolute;
  top: 6px;
  left: 6px;
}

@media (max-width: 1023px) {
  .scroll-to-top-wrapper {
    bottom: calc(86px + var(--mobile-profile-tabs-offset, 0px) + var(--mobile-extra-offset, 0px));
  }
}
</style>
