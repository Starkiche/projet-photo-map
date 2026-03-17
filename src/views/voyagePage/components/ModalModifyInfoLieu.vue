<template>
  <BaseDialog :fullscreen="false" :transparent="false">
    <template #dialog-title>
      <BaseTypography
        :variant="ITypographyVariant.h3"
        :text="`Modifier les informations — ${props.lieu.nom}`"
        class="font-weight-bold"
      />
    </template>

    <template #dialog-text>
      <div style="max-height: 75vh; overflow-y: auto" class="pa-2">
        <v-form :disabled="isLoading">
          <!-- Informations générales -->
          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="INFORMATIONS GÉNÉRALES"
            class="font-weight-bold text-black800 mb-2"
          />
          <v-row>
            <v-col cols="12" sm="4">
              <BaseInputTextFields
                v-model="form.nom"
                label="Nom du lieu"
                required
                :error-messages="errors.nom"
                @update:model-value="errors.nom = ''"
              />
            </v-col>
            <v-col cols="12" sm="4">
              <BaseInputTextFields
                v-model="form.latitude"
                label="Latitude (-90 à 90)"
                :error-messages="errors.latitude"
                @update:model-value="errors.latitude = ''"
              />
            </v-col>
            <v-col cols="12" sm="4">
              <BaseInputTextFields
                v-model="form.longitude"
                label="Longitude (-180 à 180)"
                :error-messages="errors.longitude"
                @update:model-value="errors.longitude = ''"
              />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields v-model="form.pays" label="Pays" />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.titreAffiche"
                label="Titre affiché dans le modal (optionnel — si différent du nom)"
              />
            </v-col>

            <!-- Photo principale -->
            <v-col cols="12" sm="6">
              <v-label class="text-body-2 mb-2">Photo principale</v-label>
              <div v-if="form.photo && !mainPic" class="mb-2 d-flex align-center ga-2">
                <v-img :src="form.photo" width="80" height="80" class="rounded" cover />
                <v-icon
                  :icon="mdiClose"
                  size="small"
                  :style="isLoading ? 'pointer-events:none;opacity:0.4' : 'cursor:pointer'"
                  @click="!isLoading && (form.photo = '')"
                />
              </div>
              <div
                class="d-flex align-center justify-center border-2 border-dashed pa-4 rounded"
                :tabindex="isLoading ? -1 : 0"
                :style="
                  isLoading
                    ? 'cursor:not-allowed;border-color:rgba(0,0,0,0.1);opacity:0.5'
                    : mainPicDragging
                      ? 'cursor:pointer;border-color:rgb(var(--v-theme-primary));background:rgba(var(--v-theme-primary),0.05)'
                      : 'cursor:pointer;border-color:rgba(0,0,0,0.1)'
                "
                @click="!isLoading && mainPicInputRef?.click()"
                @dragover.prevent="!isLoading && (mainPicDragging = true)"
                @dragleave.prevent="mainPicDragging = false"
                @drop.prevent="!isLoading && handleMainPicDrop($event as DragEvent)"
                @paste.prevent="!isLoading && handleMainPicPaste($event as ClipboardEvent)"
              >
                <input
                  ref="mainPicInputRef"
                  type="file"
                  accept="image/*"
                  style="display: none"
                  @change="handleMainPicSelect"
                />
                <div class="text-center" style="pointer-events: none">
                  <v-icon :icon="mdiCloudUploadOutline" size="large" class="mb-2" />
                  <BaseTypography
                    :text="
                      mainPic
                        ? mainPic.name
                        : form.photo
                          ? 'Remplacer la photo'
                          : 'Cliquez, glissez ou collez la photo principale'
                    "
                    :variant="ITypographyVariant.body2"
                  />
                </div>
              </div>
              <div v-if="mainPic" class="mt-2 d-flex align-center justify-between pa-2 bg-blue50 rounded">
                <BaseTypography :text="mainPic.name" :variant="ITypographyVariant.caption" />
                <v-icon
                  :icon="mdiClose"
                  size="small"
                  :style="isLoading ? 'pointer-events:none;opacity:0.4' : 'cursor:pointer'"
                  @click="!isLoading && (mainPic = null)"
                />
              </div>
            </v-col>

            <!-- Photos supplémentaires -->
            <v-col cols="12" sm="6">
              <v-label class="text-body-2 mb-2">Photos supplémentaires</v-label>
              <div v-if="existingAdditionalPics.length" class="d-flex flex-wrap ga-2 mb-2">
                <div v-for="(src, i) in existingAdditionalPics" :key="i" style="position: relative">
                  <v-img :src="src" width="80" height="80" class="rounded" cover />
                  <v-icon
                    :icon="mdiClose"
                    size="x-small"
                    color="error"
                    :style="
                      isLoading
                        ? 'pointer-events:none;opacity:0.4'
                        : 'cursor:pointer;position:absolute;top:-4px;right:-4px;background:white;border-radius:50%'
                    "
                    @click="!isLoading && existingAdditionalPics.splice(i, 1)"
                  />
                </div>
              </div>
              <div
                class="d-flex align-center justify-center border-2 border-dashed pa-4 rounded"
                :tabindex="isLoading ? -1 : 0"
                :style="
                  isLoading
                    ? 'cursor:not-allowed;border-color:rgba(0,0,0,0.1);opacity:0.5'
                    : additionalPicsDragging
                      ? 'cursor:pointer;border-color:rgb(var(--v-theme-primary));background:rgba(var(--v-theme-primary),0.05)'
                      : 'cursor:pointer;border-color:rgba(0,0,0,0.1)'
                "
                @click="!isLoading && additionalPicsInputRef?.click()"
                @dragover.prevent="!isLoading && (additionalPicsDragging = true)"
                @dragleave.prevent="additionalPicsDragging = false"
                @drop.prevent="!isLoading && handleAdditionalPicsDrop($event as DragEvent)"
                @paste.prevent="!isLoading && handleAdditionalPicsPaste($event as ClipboardEvent)"
              >
                <input
                  ref="additionalPicsInputRef"
                  type="file"
                  multiple
                  accept="image/*"
                  style="display: none"
                  @change="handleAdditionalPicsSelect"
                />
                <div class="text-center" style="pointer-events: none">
                  <v-icon :icon="mdiCloudUploadOutline" size="large" class="mb-2" />
                  <BaseTypography text="Cliquez, glissez ou collez des photos" :variant="ITypographyVariant.body2" />
                  <BaseTypography
                    :text="`${additionalPics.length} fichier(s) sélectionné(s)`"
                    :variant="ITypographyVariant.caption"
                    textColor="grey700"
                    class="mt-1"
                  />
                </div>
              </div>
              <div v-if="additionalPics.length" class="mt-3">
                <div
                  v-for="(file, index) in additionalPics"
                  :key="index"
                  class="d-flex align-center justify-between mb-2 pa-2 bg-blue50 rounded"
                >
                  <BaseTypography :text="file.name" :variant="ITypographyVariant.caption" />
                  <v-icon
                    :icon="mdiClose"
                    size="small"
                    :style="isLoading ? 'pointer-events:none;opacity:0.4' : 'cursor:pointer'"
                    @click="!isLoading && additionalPics.splice(index, 1)"
                  />
                </div>
              </div>
            </v-col>
          </v-row>

          <BaseDivider class="my-4" />

          <!-- Statistiques -->
          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="STATISTIQUES"
            class="font-weight-bold text-black800 mb-2"
          />
          <v-row>
            <v-col cols="12" sm="6">
              <BaseInputTextFields v-model="form.stats.population" label="Population" />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields v-model="form.stats.superficie" label="Superficie" />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields v-model="form.stats.ageMedian" label="Âge médian" />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields v-model="form.stats.plusHautSommet" label="Plus haut sommet" />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields v-model="form.stats.climat" label="Climat" />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields v-model="form.stats.langue" label="Langue(s)" />
            </v-col>
            <v-col cols="12">
              <BaseTypography :variant="ITypographyVariant.body2" text="Religions" class="font-weight-medium mb-1" />
              <div v-for="(religion, i) in form.stats.religions" :key="i" class="d-flex align-center ga-2 mb-2">
                <BaseInputTextFields v-model="religion.nom" label="Religion" style="flex: 2" />
                <BaseInputTextFields v-model="religion.pourcentage" label="%" style="flex: 1" />
                <v-btn icon size="small" variant="text" @click="removeReligion(i)">
                  <v-icon :icon="mdiClose" />
                </v-btn>
              </div>
              <BaseBtnPrimary size="small" variant="outlined" text="+ Ajouter une religion" @click="addReligion()" />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields v-model="form.stats.systemePolitique" label="Système politique" />
            </v-col>
            <v-col cols="12" sm="3">
              <BaseInputNumber v-model="form.stats.temperatureEteMin" label="Temp. été min (°C)" />
            </v-col>
            <v-col cols="12" sm="3">
              <BaseInputNumber v-model="form.stats.temperatureEteMax" label="Temp. été max (°C)" />
            </v-col>
            <v-col cols="12" sm="3">
              <BaseInputNumber v-model="form.stats.temperatureHiverMin" label="Temp. hiver min (°C)" />
            </v-col>
            <v-col cols="12" sm="3">
              <BaseInputNumber v-model="form.stats.temperatureHiverMax" label="Temp. hiver max (°C)" />
            </v-col>
          </v-row>

          <BaseDivider class="my-4" />

          <!-- Textes -->
          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="HISTOIRE, CULTURE & INTÉRÊTS"
            class="font-weight-bold text-black800 mb-2"
          />
          <v-row>
            <v-col cols="12">
              <BaseInputTextarea v-model="form.histoire" label="Histoire" placeholder="Histoire du lieu..." />
            </v-col>
            <v-col cols="12">
              <BaseInputTextarea v-model="form.culture" label="Culture" placeholder="Culture du lieu..." />
            </v-col>
            <v-col cols="12">
              <BaseInputTextarea
                v-model="form.interetsAVisiter"
                label="Intérêts à visiter"
                placeholder="Lieux à voir, activités recommandées..."
              />
            </v-col>
          </v-row>
        </v-form>
      </div>
    </template>

    <template #dialog-actions>
      <BaseBtnPrimary variant="outlined" text="Annuler" @click="close()" />
      <BaseBtnPrimary text="Enregistrer" :loading="isLoading" @click="submit()" />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import type { ILieu } from '@/interfaces/ILieu'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import CloudinaryService from '@/services/cloudinaryService'
import useModalStore from '@/stores/modalStore'
import { useModifyLieu } from '@/composables/lieux/useModifyLieu'
import { mdiClose, mdiCloudUploadOutline } from '@mdi/js'
import { ref } from 'vue'

interface IProps {
  lieu: ILieu
  onUpdated?: () => void
}

const props = defineProps<IProps>()

const { close } = useModalStore()
const { updateLieu, isLoading } = useModifyLieu()

const mainPicInputRef = ref<HTMLInputElement>()
const additionalPicsInputRef = ref<HTMLInputElement>()
const mainPicDragging = ref(false)
const additionalPicsDragging = ref(false)
const mainPic = ref<File | null>(null)
const additionalPics = ref<File[]>([])
const existingAdditionalPics = ref<string[]>([...(props.lieu.additionalPics ?? [])])

const handleMainPicSelect = (event: Event) => {
  const target = event.target as HTMLInputElement
  if (target.files?.[0]) {
    mainPic.value = target.files[0]
  }
}

const handleAdditionalPicsSelect = (event: Event) => {
  const target = event.target as HTMLInputElement
  if (target.files) {
    additionalPics.value = [...additionalPics.value, ...Array.from(target.files)]
    target.value = ''
  }
}

const handleMainPicDrop = (event: DragEvent) => {
  mainPicDragging.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file) {
    mainPic.value = file
  }
}

const handleMainPicPaste = (event: ClipboardEvent) => {
  const file = event.clipboardData?.files?.[0]
  if (file) {
    mainPic.value = file
  }
}

const handleAdditionalPicsDrop = (event: DragEvent) => {
  additionalPicsDragging.value = false
  const files = event.dataTransfer?.files
  if (files?.length) {
    additionalPics.value = [...additionalPics.value, ...Array.from(files)]
  }
}

const handleAdditionalPicsPaste = (event: ClipboardEvent) => {
  const files = event.clipboardData?.files
  if (files?.length) {
    additionalPics.value = [...additionalPics.value, ...Array.from(files)]
  }
}

const form = ref<Omit<ILieu, 'id' | 'nomNormalise'>>({
  nom: props.lieu.nom,
  latitude: props.lieu.latitude,
  longitude: props.lieu.longitude,
  pays: props.lieu.pays ?? '',
  titreAffiche: props.lieu.titreAffiche ?? '',
  photo: props.lieu.photo ?? '',
  additionalPics: [...(props.lieu.additionalPics ?? [])],
  stats: { ...props.lieu.stats, religions: props.lieu.stats.religions ? [...props.lieu.stats.religions] : [] },
  histoire: props.lieu.histoire ?? '',
  culture: props.lieu.culture ?? '',
  interetsAVisiter: props.lieu.interetsAVisiter ?? ''
})

const addReligion = () => {
  form.value.stats.religions = [...(form.value.stats.religions ?? []), { nom: '', pourcentage: 0 }]
}

const removeReligion = (index: number) => {
  form.value.stats.religions?.splice(index, 1)
}

const errors = ref({ nom: '', latitude: '', longitude: '' })

const validate = (): boolean => {
  let valid = true
  if (!form.value.nom.trim()) {
    errors.value.nom = 'Le nom est requis'
    valid = false
  }
  const lat = Number(form.value.latitude)
  if (isNaN(lat) || lat < -90 || lat > 90 || lat === 0) {
    errors.value.latitude = 'Doit être un nombre entre -90 et 90'
    valid = false
  }
  const lng = Number(form.value.longitude)
  if (isNaN(lng) || lng < -180 || lng > 180 || lng === 0) {
    errors.value.longitude = 'Doit être un nombre entre -180 et 180'
    valid = false
  }
  return valid
}

const submit = async () => {
  if (!validate()) {
    return
  }

  if (mainPic.value) {
    const result = await CloudinaryService.uploadImage(mainPic.value, { folder: 'lieux' })
    form.value.photo = result.secureUrl
  }

  const newUploads = additionalPics.value.length
    ? await Promise.all(additionalPics.value.map((f) => CloudinaryService.uploadImage(f, { folder: 'lieux' })))
    : []

  form.value.additionalPics = [...existingAdditionalPics.value, ...newUploads.map((r) => r.secureUrl)]

  await updateLieu(props.lieu.id, form.value)
  props.onUpdated?.()
  close()
}
</script>
