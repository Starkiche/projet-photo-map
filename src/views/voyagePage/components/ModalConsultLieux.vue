<template>
  <BaseDialog :fullscreen="true" :transparent="false">
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.h3" text="Informations sur les lieux" class="font-weight-bold" />
    </template>

    <template #dialog-text>
      <div
        v-for="(lieu, index) in lieuxTrouves"
        :key="lieu.id"
      >
        <!-- En-tête du lieu -->
        <div class="d-flex align-center justify-space-between flex-wrap ga-2 mb-4">
          <BaseTypography :variant="ITypographyVariant.h4" :text="lieu.nom" class="font-weight-bold" />
          <div v-if="isAuthenticated" class="d-flex ga-2">
            <BaseBtnPrimary text="Modifier" size="small" @click="openModify(lieu)" />
            <BaseBtnPrimary text="Supprimer" size="small" variant="outlined" @click="openDelete(lieu)" />
          </div>
        </div>

        <!-- 3 colonnes -->
        <v-row>
          <!-- Colonne gauche : statistiques -->
          <v-col cols="12" md="4">
            <BaseTypography
              :variant="ITypographyVariant.body1"
              text="STATISTIQUES"
              class="font-weight-bold text-black800 mb-2"
            />
            <v-table density="compact">
              <tbody>
                <tr v-if="lieu.stats.population">
                  <td class="font-weight-medium">Population</td>
                  <td>{{ lieu.stats.population }}</td>
                </tr>
                <tr v-if="lieu.stats.superficie">
                  <td class="font-weight-medium">Superficie</td>
                  <td>{{ lieu.stats.superficie }}</td>
                </tr>
                <tr v-if="lieu.stats.ageMedian">
                  <td class="font-weight-medium">Âge médian</td>
                  <td>{{ lieu.stats.ageMedian }}</td>
                </tr>
                <tr v-if="lieu.stats.plusHautSommet">
                  <td class="font-weight-medium">Plus haut sommet</td>
                  <td>{{ lieu.stats.plusHautSommet }}</td>
                </tr>
                <tr v-if="lieu.stats.climat">
                  <td class="font-weight-medium">Climat</td>
                  <td>{{ lieu.stats.climat }}</td>
                </tr>
                <tr v-if="lieu.stats.temperatureEteMax !== undefined || lieu.stats.temperatureEteMin !== undefined">
                  <td class="font-weight-medium">Température été</td>
                  <td>{{ lieu.stats.temperatureEteMin }}°C / {{ lieu.stats.temperatureEteMax }}°C</td>
                </tr>
                <tr v-if="lieu.stats.temperatureHiverMax !== undefined || lieu.stats.temperatureHiverMin !== undefined">
                  <td class="font-weight-medium">Température hiver</td>
                  <td>{{ lieu.stats.temperatureHiverMin }}°C / {{ lieu.stats.temperatureHiverMax }}°C</td>
                </tr>
                <tr v-if="lieu.stats.langue">
                  <td class="font-weight-medium">Langue</td>
                  <td>{{ lieu.stats.langue }}</td>
                </tr>
                <tr v-if="lieu.stats.religion">
                  <td class="font-weight-medium">Religion</td>
                  <td>{{ lieu.stats.religion }}</td>
                </tr>
                <tr v-if="lieu.stats.systemePolitique">
                  <td class="font-weight-medium">Système politique</td>
                  <td>{{ lieu.stats.systemePolitique }}</td>
                </tr>
              </tbody>
            </v-table>
          </v-col>

          <!-- Colonne centrale : carte -->
          <v-col cols="12" md="4" style="min-height: 400px">
            <LieuMap :latitude="lieu.latitude" :longitude="lieu.longitude" :nom="lieu.nomNormalise" />
          </v-col>

          <!-- Colonne droite : textes -->
          <v-col cols="12" md="4">
            <div v-if="lieu.histoire" class="mb-4">
              <BaseTypography
                :variant="ITypographyVariant.body1"
                text="HISTOIRE"
                class="font-weight-bold text-black800 mb-1"
              />
              <BaseTypography :variant="ITypographyVariant.body2" :text="lieu.histoire" />
            </div>
            <div v-if="lieu.culture" class="mb-4">
              <BaseTypography
                :variant="ITypographyVariant.body1"
                text="CULTURE"
                class="font-weight-bold text-black800 mb-1"
              />
              <BaseTypography :variant="ITypographyVariant.body2" :text="lieu.culture" />
            </div>
            <div v-if="lieu.interetsAVisiter">
              <BaseTypography
                :variant="ITypographyVariant.body1"
                text="INTÉRÊTS À VISITER"
                class="font-weight-bold text-black800 mb-1"
              />
              <BaseTypography :variant="ITypographyVariant.body2" :text="lieu.interetsAVisiter" />
            </div>
          </v-col>
        </v-row>

        <BaseDivider v-if="index < lieuxTrouves.length - 1" class="my-6" />
      </div>
    </template>

    <template #dialog-actions>
      <BaseBtnPrimary text="Fermer" variant="outlined" @click="close()" />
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
  lieuxTrouves: ILieu[]
}

const props = defineProps<IProps>()

const authStore = useAuthStore()
const isAuthenticated = computed(() => authStore.isAuthenticated)
const modalStore = useModalStore()
const { close } = modalStore

const openModify = (lieu: ILieu) => {
  modalStore.open({
    component: ModalModifyInfoLieu,
    componentProps: { lieu }
  })
}

const openDelete = (lieu: ILieu) => {
  modalStore.open({
    component: ModalDeleteInfoLieu,
    componentProps: { lieu }
  })
}
</script>
