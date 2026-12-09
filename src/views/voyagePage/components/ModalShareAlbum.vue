<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="share-album">
        <div class="d-flex align-center justify-space-between mb-3">
          <div class="pm-text-xl font-weight-medium font-weight-bold">Partager l'album</div>
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="close()" />
        </div>

        <div class="share-album__list">
          <button v-if="canShare" type="button" class="share-album__row" @click="sendLink()">
            <span class="share-album__icon"><v-icon :icon="mdiSendOutline" size="20" /></span>
            <span class="share-album__text">
              <span class="share-album__title">Envoyer le lien</span>
              <span class="share-album__hint">Messagerie, mail, réseaux…</span>
            </span>
          </button>

          <button type="button" class="share-album__row" @click="copyLink()">
            <span class="share-album__icon"><v-icon :icon="linkCopied ? mdiCheck : mdiLinkVariant" size="20" /></span>
            <span class="share-album__text">
              <span class="share-album__title">{{ linkCopied ? 'Lien copié !' : 'Copier le lien' }}</span>
              <span class="share-album__hint">À coller dans un message ou un mail</span>
            </span>
          </button>
        </div>

        <!-- Qui pourra ouvrir le lien : un album public s'ouvre sans compte (photos publiques seulement). -->
        <div v-if="!voyage.visibility || voyage.visibility === 'public'" class="pm-text-xs text-medium-emphasis mt-3 font-italic">
          Album public : toute personne qui a le lien pourra l'ouvrir, même sans compte. Elle ne verra que les
          photos publiques ; celles réservées à vos abonnés ou privées resteront masquées.
        </div>
        <div v-else class="pm-text-xs text-medium-emphasis mt-3 font-italic">
          Album {{ voyage.visibility === 'private' ? 'privé' : 'réservé aux abonnés' }} : seules les personnes
          autorisées pourront ouvrir le lien.
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import useToast from '@/composables/utils/useToast'
import useModalStore from '@/stores/modalStore'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { mdiCheck, mdiClose, mdiLinkVariant, mdiSendOutline } from '@mdi/js'
import { computed, ref } from 'vue'

// Partage du lien d'un album (icône "Partager" de l'en-tête, VoyageConsultActionBar.vue), pour
// tout utilisateur connecté. Le ZIP de toutes les photos a sa propre icône dans l'en-tête.
const props = defineProps<{ voyage: IVoyage }>()

const { close } = useModalStore()
const toast = useToast()

const shareUrl = computed(() => `${window.location.origin}/album/${encodeURIComponent(props.voyage.folder)}`)
const canShare = typeof navigator.share === 'function'
const linkCopied = ref(false)

const sendLink = async () => {
  try {
    await navigator.share({ title: props.voyage.title, text: props.voyage.title, url: shareUrl.value })
    close()
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return
    toast.displayError({ message: "Le partage n'a pas pu s'ouvrir sur cet appareil." })
  }
}

const copyLink = async () => {
  try {
    await navigator.clipboard.writeText(shareUrl.value)
    linkCopied.value = true
    setTimeout(() => (linkCopied.value = false), 2000)
  } catch {
    toast.displayError({ message: 'Impossible de copier le lien.' })
  }
}
</script>

<style scoped>
.share-album {
  width: 420px;
  max-width: 100%;
  padding: 20px 20px 24px;
}

.share-album__list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.share-album__row {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 10px 8px;
  border: none;
  border-radius: var(--pm-radius-md);
  background: none;
  appearance: none;
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: background 0.15s ease;
}

.share-album__row:hover,
.share-album__row:focus-visible {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  outline: none;
}

.share-album__row:disabled {
  cursor: default;
  opacity: var(--pm-alpha-60);
}

.share-album__icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 50%;
  color: rgb(var(--v-theme-primaryText));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.share-album__text {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.share-album__title {
  font-weight: 600;
  font-size: var(--pm-text-lg);
}

.share-album__hint {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
