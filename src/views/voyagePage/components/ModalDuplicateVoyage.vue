<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="duplicate-content">
        <div class="duplicate-icon">
          <v-icon :icon="mdiContentDuplicate" size="28" color="primary" />
        </div>
        <BaseTypography
          text="Dupliquer l'album"
          :variant="ITypographyVariant.h3"
          class="font-weight-bold text-center mb-2"
        />
        <BaseTypography
          :text="`Une copie de « ${voyage.title} » sera créée avec ses photos, ses notes et ses infos.`"
          :variant="ITypographyVariant.body2"
          class="text-medium-emphasis text-center mb-5"
        />

        <v-text-field
          v-model="title"
          label="Nom du nouvel album"
          variant="outlined"
          rounded="lg"
          density="comfortable"
          :counter="MAX_TITLE_LENGTH"
          :maxlength="MAX_TITLE_LENGTH"
          :disabled="isSending"
          autofocus
          class="w-100"
          @keydown.enter="confirm()"
        />

        <ul class="duplicate-info">
          <li>Les likes et commentaires ne sont pas copiés.</li>
          <li v-if="photoCount">
            {{ photoCount }} photo{{ photoCount > 1 ? 's' : '' }} copiée{{ photoCount > 1 ? 's' : '' }} : elles comptent
            dans votre espace de stockage.
          </li>
        </ul>

        <div class="d-flex ga-3 w-100 mt-5">
          <BaseBtnPrimary
            class="flex-grow-1"
            variant="outlined"
            text="Annuler"
            :disabled="isSending"
            @click="close()"
          />
          <BaseBtnPrimary
            class="flex-grow-1"
            :text="isSending ? 'Duplication…' : 'Dupliquer'"
            :prepend-icon="mdiContentDuplicate"
            :loading="isSending"
            @click="confirm()"
          />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import useToast from '@/composables/utils/useToast'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { duplicateVoyageEndpoint } from '@/services/voyageService'
import useModalStore from '@/stores/modalStore'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { mdiContentDuplicate } from '@mdi/js'
import { ref } from 'vue'

// Duplication d'un de ses albums (menu réglages de l'album, VoyageConsultPage.vue) : seul le nom est
// demandé, prérempli « <titre> - copie » (laissé vide : même nom par défaut côté serveur).
const props = defineProps<{ voyage: IVoyage; photoCount: number; onDuplicated: (voyage: IVoyage) => void }>()

const MAX_TITLE_LENGTH = 120

const { close } = useModalStore()
const toast = useToast()

const defaultTitle = `${props.voyage.title} - copie`.slice(0, MAX_TITLE_LENGTH)
const title = ref(defaultTitle)
const isSending = ref(false)

const confirm = async () => {
  if (isSending.value) return
  isSending.value = true
  try {
    const { voyage } = await duplicateVoyageEndpoint(props.voyage.id, title.value.trim() || defaultTitle)
    toast.displaySuccess({ message: `Album « ${voyage.title} » créé.`, hideCloseButton: true })
    close()
    props.onDuplicated(voyage)
  } catch (err) {
    toast.displayError({ message: err instanceof Error ? err.message : String(err) })
  } finally {
    isSending.value = false
  }
}
</script>

<style scoped>
.duplicate-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 32px 28px 28px;
  width: 420px;
  max-width: 100%;
}

.duplicate-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 64px;
  height: 64px;
  margin-bottom: 16px;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.duplicate-info {
  width: 100%;
  margin: 4px 0 0;
  padding-left: 18px;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.duplicate-info li + li {
  margin-top: 2px;
}
</style>
