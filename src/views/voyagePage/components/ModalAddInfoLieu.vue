<template>
  <BaseDialog :fullscreen="false" :transparent="false">
    <template #dialog-title>
      <BaseTypography
        :variant="ITypographyVariant.h3"
        :text="`Ajouter les informations pour ${nomLieu}`"
        class="font-weight-bold"
      />
    </template>

    <template #dialog-text>
      <div style="max-height: 75vh; overflow-y: auto" class="pa-2">
        <v-form>
          <!-- Informations générales -->
          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="INFORMATIONS GÉNÉRALES"
            class="font-weight-bold text-black800 mb-2"
          />
          <v-row>
            <v-col cols="12" sm="4">
              <BaseInputTextFields v-model="form.nom" label="Nom du lieu" required :error-messages="errors.nom" @update:model-value="errors.nom = ''" />
            </v-col>
            <v-col cols="12" sm="4">
              <BaseInputNumber v-model="form.latitude" label="Latitude" :error-messages="errors.latitude" @update:model-value="errors.latitude = ''" />
            </v-col>
            <v-col cols="12" sm="4">
              <BaseInputNumber v-model="form.longitude" label="Longitude" :error-messages="errors.longitude" @update:model-value="errors.longitude = ''" />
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
            <v-col cols="12" sm="6">
              <BaseInputTextFields v-model="form.stats.religion" label="Religion(s)" />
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
              <BaseInputTextarea v-model="form.interetsAVisiter" label="Intérêts à visiter" placeholder="Lieux à voir, activités recommandées..." />
            </v-col>
          </v-row>
        </v-form>
      </div>
    </template>

    <template #dialog-actions>
      <BaseBtnPrimary variant="outlined" text="Annuler" @click="close()" />
      <BaseBtnPrimary text="Ajouter" :loading="isLoading" @click="submit()" />
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import type { ILieu, ILieuStats } from '@/interfaces/ILieu'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import { useAddLieu } from '@/composables/lieux/useAddLieu'
import { ref } from 'vue'

interface IProps {
  nomLieu: string
  onAdded?: () => void
}

const props = defineProps<IProps>()

const { close } = useModalStore()
const { addLieu, isLoading } = useAddLieu()

const emptyStats = (): ILieuStats => ({
  population: '',
  superficie: '',
  ageMedian: '',
  plusHautSommet: '',
  climat: '',
  temperatureEteMax: undefined,
  temperatureEteMin: undefined,
  temperatureHiverMax: undefined,
  temperatureHiverMin: undefined,
  langue: '',
  religion: '',
  systemePolitique: ''
})

const form = ref<Omit<ILieu, 'id' | 'nomNormalise'>>({
  nom: props.nomLieu,
  latitude: 0,
  longitude: 0,
  stats: emptyStats(),
  histoire: '',
  culture: '',
  interetsAVisiter: ''
})

const errors = ref({ nom: '', latitude: '', longitude: '' })

const validate = (): boolean => {
  let valid = true
  if (!form.value.nom.trim()) {
    errors.value.nom = 'Le nom est requis'
    valid = false
  }
  if (!form.value.latitude) {
    errors.value.latitude = 'La latitude est requise'
    valid = false
  }
  if (!form.value.longitude) {
    errors.value.longitude = 'La longitude est requise'
    valid = false
  }
  return valid
}

const submit = async () => {
  if (!validate()) {
    return
  }
  await addLieu(form.value)
  props.onAdded?.()
  close()
}
</script>
