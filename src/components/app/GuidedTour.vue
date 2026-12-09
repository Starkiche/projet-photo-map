<template>
  <Teleport to="body">
    <!-- Élément visé pas encore affiché (page en cours de chargement) : tout l'écran assombri. -->
    <!-- Clic sur le fond = conseil suivant (souris) ; au clavier, les boutons du conseil et Échap. -->
    <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
    <div class="guided-tour-backdrop" :class="{ 'guided-tour-backdrop--dim': !rect }" aria-hidden="true" @click="next" />
    <div class="guided-tour-spotlight" :style="spotlightStyle" />
    <div class="guided-tour-tooltip" :style="tooltipStyle">
      <BaseTypography :text="currentStep.title" :variant="ITypographyVariant.h4" class="font-weight-bold mb-2" />
      <BaseTypography :text="currentStep.text" :variant="ITypographyVariant.body2" class="mb-4" />
      <div class="d-flex align-center justify-space-between">
        <BaseTypography :text="`${currentIndex + 1} sur ${steps.length}`" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
        <div class="d-flex align-center ga-3">
          <!-- Conseil suivant : bouton plein, bien visible ; « Passer » discret à côté. -->
          <PmBtn class="text-none font-weight-bold" @click.stop="next">
            {{ isLast ? 'Terminé' : 'Conseil suivant' }}
          </PmBtn>
          <PmBtn v-if="!isLast" variant="text" text="Passer" class="text-medium-emphasis" @click.stop="finish" />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'

export interface GuidedTourStep {
  selector: string
  title: string
  text: string
}

const props = defineProps<{ steps: GuidedTourStep[] }>()
const emit = defineEmits<{ done: [] }>()

const currentIndex = ref(0)
const currentStep = computed(() => props.steps[currentIndex.value]!)
const isLast = computed(() => currentIndex.value === props.steps.length - 1)

const rect = ref<DOMRect | null>(null)
const SPOTLIGHT_PADDING = 8

const updateRect = async () => {
  await nextTick()
  const el = document.querySelector(currentStep.value.selector)
  rect.value = el ? el.getBoundingClientRect() : null
}

// Élément du conseil : attendu jusqu'à WAIT_MS (page encore en chargement), amené au centre de l'écran ;
// introuvable (ex : bouton absent pour ce voyage) : conseil suivant.
const WAIT_MS = 4000
let locateToken = 0
const locate = async () => {
  const token = ++locateToken
  rect.value = null
  const started = Date.now()
  while (token === locateToken) {
    await nextTick()
    const el = document.querySelector(currentStep.value.selector)
    if (el && el.getBoundingClientRect().width > 0) {
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      rect.value = el.getBoundingClientRect()
      return
    }
    if (Date.now() - started > WAIT_MS) {
      if (isLast.value) finish()
      else {
        currentIndex.value++
        void locate()
      }
      return
    }
    await new Promise((resolve) => setTimeout(resolve, 120))
  }
}

const spotlightStyle = computed(() => {
  if (!rect.value) return { display: 'none' }
  return {
    top: `${rect.value.top - SPOTLIGHT_PADDING}px`,
    left: `${rect.value.left - SPOTLIGHT_PADDING}px`,
    width: `${rect.value.width + SPOTLIGHT_PADDING * 2}px`,
    height: `${rect.value.height + SPOTLIGHT_PADDING * 2}px`
  }
})

// Positionné sous l'élément surligné s'il y a la place, sinon au-dessus — jamais hors écran
// (clamp horizontal) : les éléments visés (barre de recherche, boutons d'action) sont proches des
// bords sur mobile.
const tooltipStyle = computed(() => {
  if (!rect.value) return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }
  const TOOLTIP_WIDTH = 340
  const spaceBelow = window.innerHeight - rect.value.bottom
  const top = spaceBelow > 220 ? rect.value.bottom + 16 : Math.max(16, rect.value.top - 16 - 200)
  const left = Math.min(Math.max(16, rect.value.left), window.innerWidth - TOOLTIP_WIDTH - 16)
  return { top: `${top}px`, left: `${left}px`, width: `${TOOLTIP_WIDTH}px` }
})

const next = () => {
  if (isLast.value) {
    finish()
    return
  }
  currentIndex.value++
  void locate()
}

const finish = () => emit('done')

const onWindowChange = () => updateRect()
// Échap = passer la visite (clavier).
const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') finish()
}

onMounted(() => {
  void locate()
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('resize', onWindowChange)
  window.addEventListener('scroll', onWindowChange, true)
})
onUnmounted(() => {
  locateToken++
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('resize', onWindowChange)
  window.removeEventListener('scroll', onWindowChange, true)
})
</script>

<style scoped>
.guided-tour-backdrop {
  position: fixed;
  inset: 0;
  z-index: 3000;
  background: transparent;
  transition: background 0.25s ease;
}

.guided-tour-backdrop--dim {
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
}

/* Technique du "spotlight" : une box-shadow qui s'étend à l'infini (9999px) assombrit tout l'écran
   SAUF le rectangle de cet élément lui-même, qui reste transparent — pas besoin de découper un
   masque SVG. `pointer-events: none` : ce n'est qu'un habillage visuel, les clics doivent traverser
   jusqu'au vrai élément surligné en dessous (ex: taper dans la barre de recherche pendant le tuto).
   */
.guided-tour-spotlight {
  position: fixed;
  z-index: 3001;
  border-radius: var(--pm-radius-md);
  box-shadow: 0 0 0 9999px rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
  transition:
    top 0.25s ease,
    left 0.25s ease,
    width 0.25s ease,
    height 0.25s ease;
  pointer-events: none;
}

.guided-tour-tooltip {
  position: fixed;
  z-index: 3002;
  background: rgb(var(--v-theme-surface));
  border-radius: var(--pm-radius-lg);
  box-shadow: var(--pm-shadow-lg);
  padding: 20px;
  transition:
    top 0.25s ease,
    left 0.25s ease;
}
</style>
