<template>
  <!-- Coque des fenêtres « Ajouter une adresse » / « Modifier l'adresse », sur le modèle des
       « Informations de la photo » : en-tête et boutons toujours visibles, seul le contenu défile.
       Plein écran sur mobile. -->
  <BaseDialog
    :fullscreen="mobile"
    card-class="adresse-form-card"
    :card-style="mobile ? '' : 'width: min(760px, 95vw);'"
  >
    <template #dialog-text>
      <div class="adresse-form" :class="{ 'adresse-form--mobile': mobile }">
        <header class="adresse-form__header">
          <span class="adresse-form__header-icon"><v-icon :icon="icon" size="22" /></span>
          <div class="adresse-form__header-text">
            <div class="adresse-form__eyebrow">{{ eyebrow }}</div>
            <div class="adresse-form__heading">{{ heading }}</div>
          </div>
          <button type="button" class="adresse-form__close" aria-label="Fermer" @click="close()">
            <v-icon :icon="mdiClose" size="20" />
          </button>
        </header>

        <div class="adresse-form__body">
          <slot />
        </div>

        <footer class="adresse-form__footer">
          <slot name="footer" />
        </footer>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import useModalStore from '@/stores/modalStore'
import { mdiClose } from '@mdi/js'
import { useDisplay } from 'vuetify'

defineProps<{ icon: string; eyebrow: string; heading: string }>()

const { close } = useModalStore()
const { mobile } = useDisplay()
</script>

<style scoped>
.adresse-form {
  display: flex;
  flex-direction: column;
  max-height: min(88vh, 900px);
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
}

.adresse-form--mobile {
  height: 100dvh;
  max-height: none;
}

/* ---------- En-tête ---------- */
.adresse-form__header {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 20px 14px;
  border-bottom: 1px solid rgba(var(--v-border-color), 0.12);
}

.adresse-form--mobile .adresse-form__header {
  padding-top: calc(14px + env(safe-area-inset-top));
}

.adresse-form__header-icon {
  flex-shrink: 0;
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primary));
}

.adresse-form__header-text {
  flex: 1;
  min-width: 0;
}

.adresse-form__eyebrow {
  font-size: var(--pm-text-xs);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primary));
}

.adresse-form__heading {
  margin-top: 1px;
  font-size: var(--pm-text-xl);
  font-weight: 800;
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.adresse-form__close {
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border: none;
  border-radius: 50%;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: inherit;
  cursor: pointer;
}

.adresse-form__close:hover {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
}

/* ---------- Corps ---------- */
.adresse-form__body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: 20px 24px 24px;
}

.adresse-form--mobile .adresse-form__body {
  padding: 14px 16px 24px;
}

/* ---------- Pied ---------- */
.adresse-form__footer {
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 12px 20px;
  border-top: 1px solid rgba(var(--v-border-color), 0.12);
  background: rgb(var(--v-theme-surface));
}

.adresse-form--mobile .adresse-form__footer {
  padding-bottom: calc(12px + env(safe-area-inset-bottom));
}

.adresse-form--mobile .adresse-form__footer > * {
  flex: 1;
}
</style>

<!-- Carte de la fenêtre (téléportée par v-dialog) : coins arrondis sur PC. -->
<style>
.adresse-form-card {
  border-radius: var(--pm-radius-xl) !important;
}

.v-dialog--fullscreen .adresse-form-card {
  border-radius: 0 !important;
}
</style>
