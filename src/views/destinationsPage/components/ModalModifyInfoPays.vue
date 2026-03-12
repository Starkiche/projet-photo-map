<template>
  <BaseDialog :fullscreen="false" :transparent="false">
    <template #dialog-title>
      <BaseTypography
        :variant="ITypographyVariant.h3"
        :text="`Modifier les infos — ${pays.nom}`"
        class="font-weight-bold"
      />
    </template>

    <template #dialog-text>
      <div style="max-height: 75vh; overflow-y: auto" class="pa-2">
        <v-form :disabled="isLoading">
          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="COORDONNÉES"
            class="font-weight-bold text-black800 mb-2"
          />
          <v-row>
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.latitude"
                label="Latitude (centre du pays)"
                required
                :error-messages="errors.latitude"
                @update:model-value="errors.latitude = ''"
              />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields
                v-model="form.longitude"
                label="Longitude (centre du pays)"
                required
                :error-messages="errors.longitude"
                @update:model-value="errors.longitude = ''"
              />
            </v-col>
          </v-row>

          <BaseDivider class="my-4" />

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
              <BaseInputTextFields v-model="form.stats.langue" label="Langue(s)" />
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
            <v-col cols="12" sm="6">
              <BaseInputTextFields v-model="form.stats.salaireMedian" label="Salaire médian" />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields v-model="form.stats.smic" label="SMIC" />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields v-model="form.stats.securiteSociale" label="Sécurité sociale" />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields v-model="form.stats.retraite" label="Retraite" />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields v-model="form.stats.droitsHumains" label="Droits humains" />
            </v-col>
            <v-col cols="12" sm="6">
              <BaseInputTextFields v-model="form.stats.droitsDeLaPresse" label="Droits de la presse" />
            </v-col>
          </v-row>

          <BaseDivider class="my-4" />

          <BaseTypography
            :variant="ITypographyVariant.body1"
            text="HISTOIRE, CULTURE & INTÉRÊTS"
            class="font-weight-bold text-black800 mb-2"
          />
          <v-row>
            <v-col cols="12">
              <BaseInputTextarea v-model="form.histoire" label="Histoire" placeholder="Histoire du pays..." />
            </v-col>
            <v-col cols="12">
              <BaseInputTextarea v-model="form.culture" label="Culture" placeholder="Culture du pays..." />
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
import type { IPays, IPaysStats } from '@/interfaces/IPays'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { modifyPays } from '@/services/paysService'
import useModalStore from '@/stores/modalStore'
import { ref } from 'vue'

interface IProps {
  pays: IPays
  onUpdated?: (pays: IPays) => void
}

const props = defineProps<IProps>()
const { close } = useModalStore()
const isLoading = ref(false)

const form = ref<{ latitude: string | number; longitude: string | number; stats: IPaysStats; histoire: string; culture: string; interetsAVisiter: string }>({
  latitude: props.pays.latitude,
  longitude: props.pays.longitude,
  stats: { ...props.pays.stats },
  histoire: props.pays.histoire ?? '',
  culture: props.pays.culture ?? '',
  interetsAVisiter: props.pays.interetsAVisiter ?? ''
})

const errors = ref({ latitude: '', longitude: '' })

const validate = (): boolean => {
  let valid = true
  const lat = Number(form.value.latitude)
  if (isNaN(lat) || lat < -90 || lat > 90) {
    errors.value.latitude = 'Doit être un nombre entre -90 et 90'
    valid = false
  }
  const lng = Number(form.value.longitude)
  if (isNaN(lng) || lng < -180 || lng > 180) {
    errors.value.longitude = 'Doit être un nombre entre -180 et 180'
    valid = false
  }
  return valid
}

const submit = async () => {
  if (!validate()) {
    return
  }
  isLoading.value = true
  try {
    const updated = await modifyPays(props.pays.id, {
      nom: props.pays.nom,
      latitude: Number(form.value.latitude),
      longitude: Number(form.value.longitude),
      stats: form.value.stats,
      histoire: form.value.histoire || undefined,
      culture: form.value.culture || undefined,
      interetsAVisiter: form.value.interetsAVisiter || undefined
    })
    props.onUpdated?.(updated)
    close()
  } finally {
    isLoading.value = false
  }
}
</script>
