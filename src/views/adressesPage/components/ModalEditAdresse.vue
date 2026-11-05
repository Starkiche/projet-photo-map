<template>
  <AdresseFormDialog :icon="mdiPencilOutline" eyebrow="Modifier l'adresse" :heading="form.title.trim() || 'Sans titre'">
    <AdresseFormFields v-model:form="form" v-model:errors="errors" :pays-options="paysOptions" :disabled="isLoading">
      <template #photos>
        <AdressePhotosField
          v-model:main-pic="newMainPic"
          v-model:main-pic-src="currentMainPicSrc"
          v-model:additional-pics="newAdditionalPics"
          v-model:additional-pics-src="currentAdditionalPicsSrc"
          :disabled="isLoading"
        />
      </template>
    </AdresseFormFields>

    <template #footer>
      <PmBtn variant="text" text="Annuler" :disabled="isLoading" @click="close()" />
      <PmBtn text="Enregistrer" :icon="mdiCheck" :loading="isLoading" @click="save()" />
    </template>
  </AdresseFormDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import AdresseFormDialog from './adresseForm/AdresseFormDialog.vue'
import AdresseFormFields from './adresseForm/AdresseFormFields.vue'
import AdressePhotosField from './adresseForm/AdressePhotosField.vue'
import {
  emptyAdresseFormErrors,
  validateAdresseForm,
  type IAdresseFormFields,
  type IPaysOption
} from './adresseForm/adresseForm'
import { useModifyAdresse } from '@/composables/adresses/useModifyAdresse'
import { getAllPays } from '@/services/paysService'
import useModalStore from '@/stores/modalStore'
import { mdiCheck, mdiPencilOutline } from '@mdi/js'
import { onMounted, ref } from 'vue'
import type { IAdresse } from '../interfaces/IAdresse'

const props = defineProps<{ adresse: IAdresse }>()

const { modifyAdresse, isLoading } = useModifyAdresse()
const { close } = useModalStore()

const form = ref<IAdresseFormFields>({
  title: props.adresse.title,
  locationName: props.adresse.locationName,
  country: props.adresse.country,
  city: props.adresse.city ?? '',
  latitude: String(props.adresse.latitude),
  longitude: String(props.adresse.longitude),
  description: props.adresse.description ?? '',
  typeOfAdress: [...props.adresse.typeOfAdress],
  pointsForts: [...props.adresse.pointsForts],
  noteConsomables: props.adresse.noteConsomables,
  noteLieu: props.adresse.noteLieu,
  webSiteLink: props.adresse.webSiteLink ?? '',
  googleMapsLink: props.adresse.googleMapsLink ?? ''
})
const errors = ref(emptyAdresseFormErrors())

// Photos déjà en ligne qu'on garde, et nouvelles photos à envoyer.
const currentMainPicSrc = ref(props.adresse.mainPicSrc ?? '')
const currentAdditionalPicsSrc = ref([...(props.adresse.additionalPicsSrc ?? [])])
const newMainPic = ref<File | null>(null)
const newAdditionalPics = ref<File[]>([])

const paysOptions = ref<IPaysOption[]>([])

onMounted(async () => {
  const pays = await getAllPays()
  paysOptions.value = pays.map((p) => ({ label: p.nom, value: p.nom, code: p.code }))
})

const save = async () => {
  if (!validateAdresseForm(form.value, errors.value)) return

  const formData = new FormData()
  formData.append(
    'adresseData',
    JSON.stringify({
      title: form.value.title,
      locationName: form.value.locationName,
      country: form.value.country,
      city: form.value.city.trim(),
      latitude: form.value.latitude,
      longitude: form.value.longitude,
      description: form.value.description,
      typeOfAdress: JSON.stringify(form.value.typeOfAdress),
      pointsForts: JSON.stringify(form.value.pointsForts),
      noteConsomables: form.value.noteConsomables,
      noteLieu: form.value.noteLieu,
      webSiteLink: form.value.webSiteLink,
      googleMapsLink: form.value.googleMapsLink,
      keepMainPicSrc: currentMainPicSrc.value,
      keepAdditionalPicsSrc: JSON.stringify(currentAdditionalPicsSrc.value)
    })
  )

  if (newMainPic.value) formData.append('newMainPic', newMainPic.value)
  for (const pic of newAdditionalPics.value) formData.append('newAdditionalPics', pic)

  await modifyAdresse(props.adresse.id, formData)
  close()
}
</script>
