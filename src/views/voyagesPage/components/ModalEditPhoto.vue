<template>
  <BaseDialog :fullscreen="false" :transparent="false">
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.h3" text="Modifier la photo" class="font-weight-bold" />
    </template>

    <template #dialog-text>
      <div style="min-width: 90vh; overflow-y: auto" class="pa-2">
        <v-form>
          <v-row>
            <v-col cols="12" md="6" class="d-flex justify-end flex-md-row flex-wrap text-right">
              <BaseInputTextFields v-model="form.title" label="Titre" />
            </v-col>
          </v-row>
          <v-col cols="12" md="6" class="d-flex justify-end flex-md-row flex-wrap text-right">
            <BaseInputTextFields v-model="form.cameraModel" label="Modèle appareil" />
          </v-col>
          <v-row>
            <v-col cols="12" md="6" class="d-flex justify-end flex-md-row flex-wrap text-right">
              <BaseInputTextFields v-model="form.latitude" label="Latitude" />
            </v-col>
            <v-col cols="12" md="6" class="d-flex justify-end flex-md-row flex-wrap text-right">
              <BaseInputTextFields v-model="form.longitude" label="Longitude" />
            </v-col>
          </v-row>
          <v-row>
            <v-col cols="12" md="6" class="d-flex justify-end flex-md-row flex-wrap text-right">
              <BaseInputTextFields v-model="form.date" label="Date de la photo (format: DD/MM/YYYY)" />
            </v-col>
            <v-col cols="12" md="6" class="d-flex justify-end flex-md-row flex-wrap text-right">
              <BaseInputTextFields v-model="form.time" label="Heure et minute de la photo" />
            </v-col>
          </v-row>
          <v-row>
            <v-col cols="12" md="6" class="d-flex justify-end flex-md-row flex-wrap text-right">
              <BaseInputTextFields v-model="form.size" label="Taille (Mo)" />
            </v-col>
          </v-row>
          <v-row>
            <v-col cols="12" md="5" class="d-flex justify-end flex-md-row flex-wrap text-right">
              <BaseInputTextFields v-model="form.longueurPX" label="Longueur" />
            </v-col>
            <v-icon :icon="mdiSwapHorizontal" color="primary" class="cursor-pointer" @click="swapDimensions" />
            <v-col cols="12" md="5" class="d-flex justify-end flex-md-row flex-wrap text-right">
              <BaseInputTextFields v-model="form.largeurPX" label="Largeur" />
            </v-col>
          </v-row>
          <v-row>
            <v-col cols="12" md="6" class="d-flex flex-row flex-wrap align-center">
              <BaseTypography :variant="ITypographyVariant.body1" text="Photo principale:" class="font-weight-bold" />
              <BaseInputCheckboxes
                v-for="option in optionPhotoPrincipale"
                :key="`optionPhotoPrincipale-${option.label}`"
                v-model="form.isMain"
                :label="option.label"
                :value="option.value"
                color="primary"
                hide-details="auto"
              />
            </v-col>
          </v-row>
          <v-row>
            <v-col cols="12" md="6" class="d-flex flex-row flex-wrap align-center">
              <BaseTypography
                :variant="ITypographyVariant.body1"
                text="Photo affichée sur la page d'accueil:"
                class="font-weight-bold"
              />
              <BaseInputCheckboxes
                v-for="option in optionHomePage"
                :key="`optionHomePage-${option.label}`"
                v-model="form.isDisplayedOnHomePage"
                :label="option.label"
                :value="option.value"
                color="primary"
                hide-details="auto"
              />
            </v-col>
          </v-row>
        </v-form>
      </div>
    </template>

    <template #dialog-actions>
      <BaseBtnPrimary variant="outlined" text="Annuler" @click="close()" />
      <BaseBtnPrimary text="Confirmer" @click="confirm()" />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseInputCheckboxes from '@/components/ui-kit/form/BaseInputCheckboxes.vue'
import { useModifyPhoto } from '@/composables/photos/useModifyPhoto'
import type { IPhoto } from '@/interfaces/IPhoto'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { ref } from 'vue'
import { mdiSwapHorizontal } from '@mdi/js'
const swapDimensions = () => {
  const temp = form.value.longueurPX
  form.value.longueurPX = form.value.largeurPX
  form.value.largeurPX = temp
}

const props = defineProps<{ photo: IPhoto; folder: string }>()
const { close } = useModalStore()
const { modifyPhoto } = useModifyPhoto()

const form = ref<IPhoto>({
  title: props.photo.title,
  cameraModel: props.photo.cameraModel,
  latitude: props.photo.latitude,
  longitude: props.photo.longitude,
  date: props.photo.date,
  time: props.photo.time,
  size: props.photo.size,
  largeurPX: props.photo.largeurPX,
  longueurPX: props.photo.longueurPX,
  isDisplayedOnHomePage: props.photo.isDisplayedOnHomePage,
  isMain: props.photo.isMain,
  full: props.photo.full,
  thumb: props.photo.thumb,
  id: props.photo.id,
  type: props.photo.type
})

const optionPhotoPrincipale = [
  {
    label: 'Oui',
    value: true
  },
  {
    label: 'Non',
    value: false
  }
]

const optionHomePage = [
  {
    label: 'Oui',
    value: true
  },
  {
    label: 'Non',
    value: false
  }
]

const confirm = async () => {
  await modifyPhoto(props.photo, props.folder, form.value)
  close()
}
</script>
