<template>
  <!-- Commentaires d'un album, ouverts depuis la barre de commande (AlbumCommandBar.vue) : panneau
       latéral à droite sur PC, panneau du bas sur mobile — au lieu de s'insérer dans la page et de
       repousser la grille de photos. -->
  <template v-if="!mobile">
    <Teleport to="body">
      <Transition name="comments-backdrop">
        <!-- Fond : clic = fermer le panneau ; au clavier, Échap. -->
        <!-- eslint-disable-next-line vuejs-accessibility/click-events-have-key-events, vuejs-accessibility/no-static-element-interactions -->
        <div v-if="modelValue" class="comments-backdrop" aria-hidden="true" @click="close()" />
      </Transition>
      <Transition name="comments-panel">
        <aside v-if="modelValue" class="comments-panel" role="dialog" aria-label="Commentaires de l'album">
          <header class="comments-panel__head">
            <span class="comments-panel__title">Commentaires</span>
            <span class="comments-panel__count">{{ count }}</span>
            <span class="flex-grow-1" />
            <PmIconBtn :icon="mdiClose" label="Fermer les commentaires" @click="close()" />
          </header>
          <div class="comments-panel__body">
            <CommentThread
              target-type="voyage"
              :target-id="voyageId"
              :is-target-owner="isTargetOwner"
              @count-change="emit('count-change', $event)"
            />
          </div>
        </aside>
      </Transition>
    </Teleport>
  </template>

  <v-bottom-sheet v-else :model-value="modelValue" max-width="560" @update:model-value="emit('update:modelValue', $event)">
    <v-card class="comments-sheet">
      <div class="comments-sheet__handle" />
      <header class="comments-panel__head comments-panel__head--sheet">
        <span class="comments-panel__title">Commentaires</span>
        <span class="comments-panel__count">{{ count }}</span>
        <span class="flex-grow-1" />
        <PmIconBtn :icon="mdiClose" label="Fermer les commentaires" size="sm" @click="close()" />
      </header>
      <div class="comments-sheet__body">
        <CommentThread
          target-type="voyage"
          :target-id="voyageId"
          :is-target-owner="isTargetOwner"
          @count-change="emit('count-change', $event)"
        />
      </div>
    </v-card>
  </v-bottom-sheet>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import CommentThread from '@/components/app/social/CommentThread.vue'
import { useBackToClose } from '@/composables/utils/modalHistory'
import { mdiClose } from '@mdi/js'
import { onBeforeUnmount, onMounted } from 'vue'
import { useDisplay } from 'vuetify'

const props = defineProps<{ modelValue: boolean; voyageId: number; isTargetOwner: boolean; count: number }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean]; 'count-change': [count: number] }>()

const { mobile } = useDisplay()

const close = () => emit('update:modelValue', false)

// Bouton retour du téléphone / navigateur : ferme le panneau plutôt que de quitter l'album.
useBackToClose(() => props.modelValue, close)

// PC : Échap ferme le panneau.
const onKeydown = (event: KeyboardEvent) => {
  if (event.key === 'Escape' && props.modelValue && !mobile.value) close()
}
onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<style scoped>
.comments-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-25));
}

.comments-panel {
  position: fixed;
  top: 0;
  right: 0;
  bottom: 0;
  z-index: 2001;
  display: flex;
  flex-direction: column;
  width: min(440px, 100vw);
  background: rgb(var(--v-theme-surface));
  box-shadow: var(--pm-shadow-lg);
}

.comments-panel__head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 12px 14px 20px;
  border-bottom: 1px solid rgba(var(--v-border-color), var(--pm-alpha-12));
}

.comments-panel__head--sheet {
  padding: 4px 12px 10px 20px;
}

.comments-panel__title {
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

.comments-panel__count {
  padding: 1px 8px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
  font-size: var(--pm-text-xs);
  font-weight: 700;
}

.comments-panel__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 16px 20px;
}

.comments-sheet {
  padding-top: 8px;
  border-radius: var(--pm-radius-xl) var(--pm-radius-xl) 0 0 !important;
}

.comments-sheet__handle {
  width: 36px;
  height: 4px;
  margin: 0 auto 8px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-18));
}

.comments-sheet__body {
  max-height: 75vh;
  overflow-y: auto;
  padding: 12px 16px calc(16px + env(safe-area-inset-bottom));
}

.comments-panel-enter-active,
.comments-panel-leave-active {
  transition: transform 0.25s ease;
}

.comments-panel-enter-from,
.comments-panel-leave-to {
  transform: translateX(100%);
}

.comments-backdrop-enter-active,
.comments-backdrop-leave-active {
  transition: opacity 0.25s ease;
}

.comments-backdrop-enter-from,
.comments-backdrop-leave-to {
  opacity: 0;
}
</style>
