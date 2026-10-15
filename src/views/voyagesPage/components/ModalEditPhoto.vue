<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: min(90vh, 900px); max-width: 95vw;">
    <template #dialog-text>
      <div class="pa-6">
        <div class="d-flex align-center justify-space-between mb-4">
          <BaseTypography :variant="ITypographyVariant.h3" text="Modifier la photo" class="font-weight-bold" />
          <v-btn :icon="mdiClose" variant="text" size="small" @click="close()" />
        </div>
        <div style="max-height: 65vh; overflow-y: auto" class="pr-1">
        <BaseTypography
          text="Plus vous renseignez d'informations sur cette photo — adresse, coordonnées — plus vous profiterez des fonctionnalités de l'application : localisation sur la carte, fiches d'adresses enrichies, et une recherche facilitée dans vos souvenirs."
          :variant="ITypographyVariant.body2"
          class="mb-5 font-italic"
        />

        <v-form>
          <v-row>
            <v-col cols="12" md="6">
              <BaseInputTextFields v-model="form.title" label="Titre" />
            </v-col>
            <v-col cols="12" md="6">
              <BaseInputTextFields v-model="form.cameraModel" label="Modèle appareil" />
            </v-col>
          </v-row>
          <v-row v-if="form.largeurPX || form.longueurPX || form.size" class="mb-3">
            <v-col cols="12">
              <BaseTypography
                :text="`Dimensions : ${form.largeurPX} × ${form.longueurPX} px`"
                :variant="ITypographyVariant.body2"
                class="text-medium-emphasis"
              />
              <BaseTypography
                :text="`Taille : ${form.size ? form.size + ' Mo' : '—'}`"
                :variant="ITypographyVariant.body2"
                class="text-medium-emphasis"
              />
            </v-col>
          </v-row>

          <v-row>
            <v-col cols="12" md="6">
              <BaseInputTextFields
                v-model="form.latitude"
                label="Latitude"
                class="coord-input"
                placeholder="Exemple : 48.8566"
                persistent-placeholder
                :error-messages="errors.latitude"
                @update:model-value="errors.latitude = ''"
              />
            </v-col>
            <v-col cols="12" md="6">
              <BaseInputTextFields
                v-model="form.longitude"
                label="Longitude"
                class="coord-input"
                placeholder="Exemple : 2.3522"
                persistent-placeholder
                :error-messages="errors.longitude"
                @update:model-value="errors.longitude = ''"
              />
            </v-col>
          </v-row>
          <v-row>
            <v-col cols="12" md="6">
              <BaseInputDate
                v-model:selected-dates="selectedPhotoDate"
                :datepicker="{ max: new Date() }"
                label="Date de la photo"
              />
            </v-col>
          </v-row>

          <!-- Couverture de l'album (déplacée ici depuis la barre d'actions du visualiseur). Seulement
               activable : décocher laisserait l'album sans couverture — on en choisit une autre
               depuis une autre photo. -->
          <div class="d-flex align-center justify-space-between ga-4 mt-2">
            <div class="flex-grow-1" style="min-width: 0">
              <BaseTypography text="Photo de couverture de l'album" :variant="ITypographyVariant.body1" class="font-weight-semiBold" />
              <BaseTypography
                :text="
                  props.photo.isMain
                    ? 'C\'est la couverture actuelle. Pour en changer, activez cette option sur une autre photo.'
                    : 'Cette photo remplacera la couverture actuelle de l\'album.'
                "
                :variant="ITypographyVariant.caption"
                class="font-italic text-medium-emphasis"
              />
            </div>
            <!-- Taille compacte et largeur limitée à l'interrupteur (un v-switch s'étire sinon sur
                 toute la largeur disponible et déborde du cadre). -->
            <v-switch
              v-model="form.isMain"
              color="primary"
              density="compact"
              hide-details
              :disabled="props.photo.isMain"
              class="flex-grow-0 flex-shrink-0"
            />
          </div>

          <v-divider class="my-5" />

          <BaseTypography :variant="ITypographyVariant.body1" text="Associer à une adresse" class="font-weight-bold mb-2" />
          <v-autocomplete
            v-model="linkedAddressId"
            :items="addresses"
            item-title="title"
            item-value="id"
            label="Adresse liée"
            clearable
            :loading="loadingLinks"
            density="compact"
            variant="outlined"
          />
          <BaseTypography
            text="Si vous avez pris votre photo dans une adresse en particulier, vous pouvez l'indiquer ici à partir de vos adresses existantes pour rattacher la photo à cette adresse. Elle apparaîtra alors sur la fiche de l'adresse."
            :variant="ITypographyVariant.caption"
            text-color="grey700"
            class="font-italic mt-n2"
            style="font-size: 0.7rem"
          />
        </v-form>
        </div>
        <div class="d-flex justify-end ga-3 mt-6">
          <BaseBtnPrimary variant="outlined" text="Annuler" @click="close()" />
          <BaseBtnPrimary text="Confirmer" @click="confirm()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import { useModifyPhoto } from '@/composables/photos/useModifyPhoto'
import BaseInputDate from '@/components/ui-kit/customs/base-input-date/BaseInputDate.vue'
import { dateFormat, parsePhotoDateFlexible } from '@/helpers/Date.helper'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { loadAddresses } from '@/services/adressesService'
import { updatePhotoLinks } from '@/services/photosService'
import { useAuthStore } from '@/stores/authStore'
import { mdiClose } from '@mdi/js'
import { onMounted, ref, watch } from 'vue'

const props = defineProps<{
  photo: IPhoto
  folder: string
  onPhotoUpdated?: (photo: IPhoto) => void
}>()
const { close } = useModalStore()
const { modifyPhoto } = useModifyPhoto()
const authStore = useAuthStore()

const addresses = ref<{ id: number; title: string }[]>([])
const loadingLinks = ref(false)
const linkedAddressId = ref<number | null>(props.photo.linked_address_id ?? null)

onMounted(async () => {
  loadingLinks.value = true
  // On ne doit pouvoir lier que ses propres adresses, pas celles de tout le monde.
  const ads = await loadAddresses(authStore.currentUsername ?? undefined)
  addresses.value = ads.map(a => ({ id: a.id, title: a.title })).sort((a, b) => a.title.localeCompare(b.title, 'fr'))
  loadingLinks.value = false
})

const form = ref<IPhoto>({
  title: props.photo.title,
  cameraModel: props.photo.cameraModel,
  latitude: props.photo.latitude,
  longitude: props.photo.longitude,
  date: props.photo.date,
  size: props.photo.size,
  largeurPX: props.photo.largeurPX,
  longueurPX: props.photo.longueurPX,
  isDisplayedOnHomePage: props.photo.isDisplayedOnHomePage,
  isMain: props.photo.isMain,
  full: props.photo.full,
  url: props.photo.url,
  thumb: props.photo.thumb,
  id: props.photo.id,
  type: props.photo.type
})

const errors = ref({
  latitude: '',
  longitude: ''
})

// Format imposé pour toute nouvelle saisie : YYYY-MM-DD (ISO), produit uniquement par le
// datepicker — plus de champ texte libre ni de regex à valider côté formulaire.
const selectedPhotoDate = ref<Date[]>(
  (() => {
    const parsed = parsePhotoDateFlexible(props.photo.date)
    return parsed ? [parsed] : []
  })()
)

watch(selectedPhotoDate, (dates) => {
  form.value.date = dates[0] ? dateFormat(dates[0], 'yyyy-MM-dd') : ''
})

const validate = (): boolean => {
  let valid = true

  const lat = Number(form.value.latitude)
  if (form.value.latitude !== 0 && (isNaN(lat) || lat < -90 || lat > 90)) {
    errors.value.latitude = 'Doit être un nombre entre -90 et 90'
    valid = false
  }

  const lng = Number(form.value.longitude)
  if (form.value.longitude !== 0 && (isNaN(lng) || lng < -180 || lng > 180)) {
    errors.value.longitude = 'Doit être un nombre entre -180 et 180'
    valid = false
  }

  return valid
}

const confirm = async () => {
  if (!validate()) {
    return
  }
  await modifyPhoto(props.photo, props.folder, form.value)
  await updatePhotoLinks(props.photo.id, props.folder, linkedAddressId.value)
  props.onPhotoUpdated?.({ ...form.value, linked_address_id: linkedAddressId.value ?? undefined })
  close()
}
</script>

<style scoped>
.coord-input :deep(input::placeholder) {
  font-style: italic;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  opacity: 1;
}
</style>
