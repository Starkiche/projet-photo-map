<template>
  <!-- Voile : un tap n'importe où referme l'arc. `teleportScrim` : rendu dans <body>, pour un menu
       placé dans un conteneur qui empêcherait un voile plein écran (filtre / transformation CSS,
       ex : carte d'album, VoyageCard.vue). -->
  <Teleport to="body" :disabled="!teleportScrim">
    <transition name="arc-menu-scrim">
      <!-- Fond : clic = refermer le menu ; au clavier, Échap. -->
      <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
      <div v-if="open" class="arc-menu-scrim" aria-hidden="true" @click="open = false" />
    </transition>
  </Teleport>

  <!-- Ancre : le bouton déclencheur (slot) ; les actions sont centrées dessus puis projetées le long
       d'un arc (une action par ligne, courbe incurvée vers la gauche), vers le haut ou le bas selon
       `direction`, chacune avec son libellé à gauche — libellé cliquable lui aussi (il fait partie
       du bouton de l'action). -->
  <div class="arc-menu" :class="{ 'arc-menu--open': open }" :style="{ width: `${anchorSize}px`, height: `${anchorSize}px` }">
    <button
      v-for="(action, index) in positionedActions"
      :key="action.key"
      type="button"
      class="arc-menu-action"
      :class="{
        'arc-menu-action--danger': action.danger,
        'arc-menu-action--disabled': action.disabled,
        'arc-menu-action--open': open
      }"
      :style="{
        top: `${anchorSize / 2 - ACTION_SIZE / 2}px`,
        left: `${anchorSize / 2 - ACTION_SIZE / 2}px`,
        '--dx': `${action.x}px`,
        '--dy': `${action.y}px`,
        transitionDelay: open ? `${index * 35}ms` : '0ms'
      }"
      :aria-label="action.label"
      :aria-disabled="action.disabled"
      :tabindex="open ? 0 : -1"
      @click="onAction(action)"
    >
      <v-icon :icon="action.icon" size="20" />
      <span class="arc-menu-action__label">{{ action.label }}</span>
    </button>

    <slot name="activator" :open="open" :toggle="toggle" />
  </div>
</template>

<script setup lang="ts">
// Menu d'actions "en arc de cercle" partagé : bouton modifier d'une photo (PhotoInfo.vue,
// arc vers le bas), réglages d'une carte d'album (VoyageCard.vue, arc vers le bas), actions d'une
// adresse (AdresseCardSidebar.vue).
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

export interface IArcAction {
  key: string
  label: string
  icon: string
  danger?: boolean
  // Affichée grisée, sans effet au clic (ex : "Définir comme couverture" sur la couverture actuelle).
  disabled?: boolean
  onClick: () => void
}

const props = withDefaults(
  defineProps<{ actions: IArcAction[]; direction?: 'up' | 'down'; anchorSize?: number; teleportScrim?: boolean }>(),
  { direction: 'up', anchorSize: 56, teleportScrim: false }
)

const ACTION_SIZE = 44
// Une action par ligne : chaque libellé, à gauche de son rond, a sa propre ligne et ne peut
// chevaucher aucun autre rond (ce qu'un vrai quart de cercle ne permettait pas).
const ROW_HEIGHT = 54
// Creux maximal de l'arc vers la gauche, atteint au milieu.
const ARC_BOW = 34

const emit = defineEmits<{ 'update:open': [value: boolean] }>()

const open = ref(false)
const toggle = () => (open.value = !open.value)
// Permet au parent de réserver la place de l'arc (ex : PhotoInfo.vue, dans une zone qui défile).
watch(open, (value) => emit('update:open', value))

const positionedActions = computed(() => {
  const count = props.actions.length
  const sign = props.direction === 'up' ? -1 : 1
  // Distance (centre à centre) entre l'ancre et le premier rond : 10px d'écart entre leurs bords,
  // quelle que soit la taille de l'ancre.
  const firstOffset = props.anchorSize / 2 + 10 + ACTION_SIZE / 2
  return props.actions.map((action, index) => {
    // Arc de cercle approché : 0 aux deux extrémités, ARC_BOW au milieu.
    const t = (index + 1) / (count + 1)
    return {
      ...action,
      x: -Math.round(ARC_BOW * Math.sin(t * Math.PI)),
      y: sign * (firstOffset + index * ROW_HEIGHT)
    }
  })
})

const onAction = (action: IArcAction) => {
  if (action.disabled) return
  open.value = false
  action.onClick()
}

const onKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape') open.value = false
}

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<style scoped>
.arc-menu-scrim {
  position: fixed;
  inset: 0;
  z-index: 1001;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-35));
  backdrop-filter: blur(2px);
}

.arc-menu {
  position: relative;
}

/* Au-dessus du voile une fois ouvert. */
.arc-menu--open {
  z-index: 1002;
}

/* Actions : centrées sur l'ancre, repliées dedans (invisibles) tant que l'arc est fermé, puis
   projetées à leur place (--dx/--dy) avec un léger rebond. */
.arc-menu-action {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  color: rgb(var(--v-theme-primaryText));
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-strong);
  opacity: 0;
  pointer-events: none;
  transform: translate(0, 0) scale(0.4);
  -webkit-tap-highlight-color: transparent;
  transition:
    transform 0.35s cubic-bezier(0.34, 1.4, 0.64, 1),
    opacity 0.2s ease;
}

.arc-menu-action--open {
  opacity: 1;
  pointer-events: auto;
  transform: translate(var(--dx), var(--dy)) scale(1);
}

.arc-menu-action--open:active:not(.arc-menu-action--disabled) {
  transform: translate(var(--dx), var(--dy)) scale(0.9);
}

.arc-menu-action--danger {
  color: rgb(var(--v-theme-error));
}

.arc-menu-action--disabled {
  cursor: default;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-35));
}

/* Libellé à gauche du rond, centré verticalement sur lui. */
.arc-menu-action__label {
  position: absolute;
  top: 50%;
  right: calc(100% + 10px);
  transform: translateY(-50%);
  padding: 6px 12px;
  border-radius: var(--pm-radius-pill);
  color: rgb(var(--v-theme-on-surface));
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-strong);
  font-size: var(--pm-text-sm);
  font-weight: 600;
  white-space: nowrap;
  pointer-events: none;
}

/* Arc ouvert : le libellé déclenche l'action, comme le rond. */
.arc-menu-action--open .arc-menu-action__label {
  pointer-events: auto;
  cursor: pointer;
}

.arc-menu-action--open.arc-menu-action--disabled .arc-menu-action__label {
  cursor: default;
}

.arc-menu-action--danger .arc-menu-action__label {
  color: rgb(var(--v-theme-error));
}

.arc-menu-action--disabled .arc-menu-action__label {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-50));
}

.arc-menu-scrim-enter-active,
.arc-menu-scrim-leave-active {
  transition: opacity 0.2s ease;
}

.arc-menu-scrim-enter-from,
.arc-menu-scrim-leave-to {
  opacity: 0;
}
</style>
