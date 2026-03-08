<template>
  <BaseDialog
    :fullscreen="false"
    :transparent="false"
    card-style="border: 3px solid rgb(var(--v-theme-primary))"
    title-class="bg-primary"
  >
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.h3" :text="displayName" class="font-weight-semiBold text-white" />
    </template>

    <template #dialog-text>
      <div style="min-width: min(1100px, 82vw); max-height: 80vh; overflow-y: auto" class="pa-2">
        <v-row class="mt-2">
          <!-- Colonne gauche : statistiques -->
          <v-col cols="12" md="4">
            <BaseTypography
              :variant="ITypographyVariant.body1"
              text="STATISTIQUES"
              class="font-weight-bold text-black800 mb-2 text-center"
            />
            <BaseTable>
              <template #body>
                <tr v-if="lieu.pays">
                  <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Pays" /></td>
                  <td><BaseTypography :variant="ITypographyVariant.body2" :text="lieu.pays" /></td>
                </tr>
                <tr v-if="lieu.stats.population">
                  <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Population" /></td>
                  <td><BaseTypography :variant="ITypographyVariant.body2" :text="lieu.stats.population" /></td>
                </tr>
                <tr v-if="lieu.stats.superficie">
                  <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Superficie" /></td>
                  <td><BaseTypography :variant="ITypographyVariant.body2" :text="lieu.stats.superficie" /></td>
                </tr>
                <tr v-if="lieu.stats.ageMedian">
                  <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Âge médian" /></td>
                  <td><BaseTypography :variant="ITypographyVariant.body2" :text="lieu.stats.ageMedian" /></td>
                </tr>
                <tr v-if="lieu.stats.plusHautSommet">
                  <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Plus haut sommet" /></td>
                  <td><BaseTypography :variant="ITypographyVariant.body2" :text="lieu.stats.plusHautSommet" /></td>
                </tr>
                <tr v-if="lieu.stats.climat">
                  <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Climat" /></td>
                  <td><BaseTypography :variant="ITypographyVariant.body2" :text="lieu.stats.climat" /></td>
                </tr>
                <tr v-if="lieu.stats.temperatureEteMax !== undefined || lieu.stats.temperatureEteMin !== undefined">
                  <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Température été" /></td>
                  <td><BaseTypography :variant="ITypographyVariant.body2" :text="`${lieu.stats.temperatureEteMin}°C / ${lieu.stats.temperatureEteMax}°C`" /></td>
                </tr>
                <tr v-if="lieu.stats.temperatureHiverMax !== undefined || lieu.stats.temperatureHiverMin !== undefined">
                  <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Température hiver" /></td>
                  <td><BaseTypography :variant="ITypographyVariant.body2" :text="`${lieu.stats.temperatureHiverMin}°C / ${lieu.stats.temperatureHiverMax}°C`" /></td>
                </tr>
                <tr v-if="lieu.stats.langue">
                  <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Langue" /></td>
                  <td><BaseTypography :variant="ITypographyVariant.body2" :text="lieu.stats.langue" /></td>
                </tr>
                <tr v-if="lieu.stats.religions?.length">
                  <td class="font-weight-medium" style="vertical-align: top"><BaseTypography :variant="ITypographyVariant.body2" text="Religion" /></td>
                  <td>
                    <div v-for="r in lieu.stats.religions" :key="r.nom">
                      <BaseTypography :variant="ITypographyVariant.body2" :text="`${r.nom} — ${r.pourcentage}%`" />
                    </div>
                  </td>
                </tr>
                <tr v-if="lieu.stats.systemePolitique">
                  <td class="font-weight-medium"><BaseTypography :variant="ITypographyVariant.body2" text="Système politique" /></td>
                  <td><BaseTypography :variant="ITypographyVariant.body2" :text="lieu.stats.systemePolitique" /></td>
                </tr>
              </template>
            </BaseTable>
            <div v-if="isAuthenticated" class="d-flex ga-2 mb-2">
              <BaseBtnPrimary text="Modifier" size="small" @click="openModify()" />
              <BaseBtnPrimary text="Supprimer" size="small" variant="outlined" @click="openDelete()" />
            </div>
          </v-col>

          <!-- Colonne centrale : carte -->
          <v-col cols="12" md="4" style="height: 60vh">
            <LieuMap :latitude="lieu.latitude" :longitude="lieu.longitude" :nom="lieu.nomNormalise" />
          </v-col>

          <!-- Colonne droite : textes -->
          <v-col cols="12" md="4" style="height: 60vh; overflow-y: auto">
            <div v-if="lieu.histoire" class="mb-4" style="white-space: pre-wrap">
              <BaseTypography
                :variant="ITypographyVariant.body1"
                text="HISTOIRE"
                class="font-weight-bold text-black800 mb-1"
              />
              <BaseTypography :variant="ITypographyVariant.body2" :text="lieu.histoire" />
            </div>
            <div v-if="lieu.culture" class="mb-4" style="white-space: pre-wrap">
              <BaseTypography
                :variant="ITypographyVariant.body1"
                text="CULTURE"
                class="font-weight-bold text-black800 mb-1"
              />
              <BaseTypography :variant="ITypographyVariant.body2" :text="lieu.culture" />
            </div>
            <div v-if="lieu.interetsAVisiter" style="white-space: pre-wrap">
              <BaseTypography
                :variant="ITypographyVariant.body1"
                text="INTÉRÊTS À VISITER"
                class="font-weight-bold text-black800 mb-1"
              />
              <BaseTypography :variant="ITypographyVariant.body2" :text="lieu.interetsAVisiter" />
            </div>
          </v-col>
        </v-row>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import type { ILieu } from '@/interfaces/ILieu'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import { computed } from 'vue'
import LieuMap from './LieuMap.vue'
import ModalDeleteInfoLieu from './ModalDeleteInfoLieu.vue'
import ModalModifyInfoLieu from './ModalModifyInfoLieu.vue'

interface IProps {
  lieu: ILieu
  onUpdated?: () => void
  onDeleted?: () => void
}

const props = defineProps<IProps>()

const NAME_OVERRIDES: Record<string, string> = {
  Funchal: 'Madère'
}

const displayName = computed(() => NAME_OVERRIDES[props.lieu.nom] || props.lieu.titreAffiche || props.lieu.nom)

const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)
const modalStore = useModalStore()

const openModify = () => {
  modalStore.open({
    component: ModalModifyInfoLieu,
    componentProps: { lieu: props.lieu, onUpdated: props.onUpdated }
  })
}

const openDelete = () => {
  modalStore.open({
    component: ModalDeleteInfoLieu,
    componentProps: { lieu: props.lieu, onDeleted: props.onDeleted }
  })
}
</script>
