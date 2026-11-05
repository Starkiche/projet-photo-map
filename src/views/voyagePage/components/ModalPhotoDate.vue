<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="photo-date">
        <div class="photo-date__head">
          <BaseTypography
            :text="count > 1 ? `Date de ${count.toLocaleString('fr-FR')} photos` : 'Date de la photo'"
            :variant="ITypographyVariant.h3"
            class="font-weight-bold"
          />
          <button type="button" class="photo-date__close" aria-label="Fermer" :disabled="isSending" @click="close()">
            <v-icon :icon="mdiClose" size="20" />
          </button>
        </div>
        <p class="photo-date__hint">
          Pratique pour les photos reçues par Messenger ou WhatsApp, qui arrivent sans leur date de prise de vue.
          {{ count > 1 ? 'Elles gardent' : 'Elle garde' }} leur ordre dans la journée.
        </p>
        <p v-if="currentLabel" class="photo-date__current">
          <v-icon :icon="mdiCalendarBlankOutline" size="16" />
          {{ currentLabel }}
        </p>

        <!-- Même sélecteur de date que la fiche d'une photo (ModalEditPhoto.vue), pas le champ natif. -->
        <BaseInputDate v-model:selected-dates="selectedDates" :datepicker="{ max: new Date() }" label="Nouvelle date" />
        <p v-if="error" class="photo-date__error">{{ error }}</p>

        <div class="d-flex justify-end ga-2">
          <PmBtn text="Annuler" :disabled="isSending" @click="close()" />
          <PmBtn text="Enregistrer" :loading="isSending" :disabled="!isValid" @click="save" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseInputDate from '@/components/ui-kit/customs/base-input-date/BaseInputDate.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { groupPhotosByFolder } from '@/composables/photos/photoFolder'
import useToast from '@/composables/utils/useToast'
import { dateFormat, formatPhotoDate, parsePhotoDateFlexible } from '@/helpers/Date.helper'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { setPhotosDateEndpoint } from '@/services/voyageService'
import useModalStore from '@/stores/modalStore'
import { mdiCalendarBlankOutline, mdiClose } from '@mdi/js'
import { computed, ref } from 'vue'

// « Changer la date » d'une ou plusieurs photos (sélection multiple d'un album, VoyageConsultPage.vue,
// ou de « Toutes mes photos », MyPhotosPage.vue). Sans `folder` : photos de plusieurs albums
// possibles, une requête par album. `onSaved` reçoit la date enregistrée et les photos modifiées
// (en cas d'échec sur un album, celles des autres albums restent modifiées).
const props = defineProps<{
  photos: IPhoto[]
  folder?: string
  onSaved: (date: string, updated: IPhoto[]) => void
}>()

const { close } = useModalStore()
const toast = useToast()

const count = props.photos.length
const today = new Date().toISOString().slice(0, 10)
const current = new Set(props.photos.map((p) => p.date))
// Toutes à la même date : présélectionnée.
const initial = current.size === 1 ? parsePhotoDateFlexible([...current][0]!) : null
const selectedDates = ref<Date[]>(initial ? [initial] : [])
const date = computed(() => (selectedDates.value[0] ? dateFormat(selectedDates.value[0], 'yyyy-MM-dd') : ''))
const isSending = ref(false)
const error = ref('')

const currentLabel = computed(() => {
  if (current.size !== 1) return 'Les photos sélectionnées ont des dates différentes.'
  const only = [...current][0]
  return only ? `Date actuelle : ${formatPhotoDate(only)}` : ''
})

const isValid = computed(
  () => /^\d{4}-\d{2}-\d{2}$/.test(date.value) && date.value <= today && date.value >= '1900-01-01'
)

const save = async () => {
  if (!isValid.value || isSending.value) return
  error.value = ''
  isSending.value = true
  const updated: IPhoto[] = []
  let failure: unknown = null
  try {
    for (const [folder, group] of groupPhotosByFolder(props.photos, props.folder)) {
      await setPhotosDateEndpoint(
        folder,
        group.map((p) => p.id),
        date.value
      )
      updated.push(...group)
    }
  } catch (err) {
    failure = err
  } finally {
    isSending.value = false
  }
  if (failure && !updated.length) {
    error.value = failure instanceof Error ? failure.message : String(failure)
    return
  }
  if (failure) toast.displayError({ message: failure instanceof Error ? failure.message : String(failure) })
  else {
    toast.displaySuccess({
      message: `Date enregistrée pour ${updated.length.toLocaleString('fr-FR')} photo${updated.length > 1 ? 's' : ''}.`,
      hideCloseButton: true
    })
  }
  close()
  props.onSaved(date.value, updated)
}
</script>

<style scoped>
/* BaseDialog ne met aucune marge autour de son contenu : marges et largeur portées ici (comme ModalPhotoVisibility). */
.photo-date {
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-sizing: border-box;
  width: min(440px, calc(100vw - 48px));
  padding: 24px 24px 22px;
}

.photo-date__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.photo-date__close {
  display: inline-flex;
  padding: 4px;
  border-radius: 50%;
  color: inherit;
  background: transparent;
  cursor: pointer;
}

.photo-date__hint,
.photo-date__current {
  margin: 0;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.photo-date__error {
  margin: 0;
  font-size: var(--pm-text-sm);
  color: rgb(var(--v-theme-error));
}

.photo-date__current {
  display: flex;
  align-items: center;
  gap: 6px;
}
</style>
