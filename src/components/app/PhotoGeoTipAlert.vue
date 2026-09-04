<template>
  <BaseAlert v-if="mobileOS" type="warning" :icon="mdiMapMarkerAlert" rounded="lg" class="mb-3 w-100">
    <template #alertText>
      <BaseTypography
        text="Comment ajouter ses photos sans perdre leur géolocalisation"
        :variant="ITypographyVariant.h3"
        class="font-weight-bold mb-2 d-block"
      />
      <BaseTypography
        text="Pour ne pas perdre la géolocalisation de chaque photo lors de son transfert, il faut importer le fichier brut de la photo et ne pas l'importer depuis une application du téléphone (galerie, mes fichiers, drive...)."
        :variant="ITypographyVariant.body2"
        class="d-block mb-2"
      />

      <template v-if="mobileOS === 'android'">
        <BaseTypography
          text="Pour cela il faut importer vos photos depuis vos Images :"
          :variant="ITypographyVariant.body2"
          class="font-weight-bold d-block mb-2"
        />
        <v-img :src="addPicProperlyAndroidImage" max-width="260" class="rounded-lg" alt="Choisir « Images » plutôt que « Galerie » ou « Mes fichiers »" />
      </template>

      <!-- iOS n'a pas encore de capture équivalente (à ajouter plus tard) — juste la consigne textuelle. -->
      <BaseTypography
        v-else-if="mobileOS === 'ios'"
        text="Sur iPhone : dans le sélecteur, choisissez « Choisir un fichier » — pas « Photothèque »."
        :variant="ITypographyVariant.body2"
        class="font-weight-bold d-block"
      />
    </template>
  </BaseAlert>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import addPicProperlyAndroidImage from '@/assets/images/add_pic_properly_android.png'
import { useMobileOS } from '@/composables/utils/useMobileOS'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { mdiMapMarkerAlert } from '@mdi/js'

const mobileOS = useMobileOS()
</script>
