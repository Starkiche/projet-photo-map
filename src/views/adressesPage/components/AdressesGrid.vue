<template>
  <v-row class="py-3">
    <v-col v-for="adresse in pagedAdresses" :key="adresse.id" cols="12" :class="mobile ? 'd-flex justify-center' : ''">
      <AdresseCardMobile v-if="mobile" :adresse="adresse" class="mx-3 w-100" />
      <AdresseCard v-else :adresse="adresse" class="ml-5" />
    </v-col>
  </v-row>
  <v-row v-if="totalPages > 1" class="mt-8 mb-4">
    <v-col class="d-flex flex-column justify-center align-center ga-2">
      <v-pagination
        v-model="currentPage"
        :length="totalPages"
        :total-visible="mdAndDown ? 5 : 6"
        :size="mdAndDown ? 'small' : 'large'"
        variant="outlined"
      />
      <BaseTypography
        :text="`${adresses.length} résultat${adresses.length > 1 ? 's' : ''}`"
        :variant="ITypographyVariant.body1"
        class="text-black300"
      />
    </v-col>
  </v-row>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import type { IAdresse } from '../interfaces/IAdresse'
import AdresseCard from './AdresseCard.vue'
import AdresseCardMobile from './AdresseCardMobile.vue'
import { computed, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'

const ITEMS_PER_PAGE = 20

interface Props {
  adresses: IAdresse[]
}

const props = defineProps<Props>()
const { mdAndDown, mobile } = useDisplay()

const currentPage = ref(1)

const totalPages = computed(() => Math.ceil(props.adresses.length / ITEMS_PER_PAGE) || 1)

const pagedAdresses = computed(() => {
  const start = (currentPage.value - 1) * ITEMS_PER_PAGE
  return props.adresses.slice(start, start + ITEMS_PER_PAGE)
})

watch(
  () => props.adresses,
  () => {
    currentPage.value = 1
  }
)
</script>
