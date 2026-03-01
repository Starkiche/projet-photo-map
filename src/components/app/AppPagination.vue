<template>
  <div class="d-flex align-center ga-4">
    <BaseTypography
      :variant="ITypographyVariant.body1"
      class="text-black300"
      :text="
        $t('base.AppPagination.result', {
          count: pagination.totalResults
        })
      "
    />
    <v-pagination
      v-model="pagination.currentPage"
      :length="pagination.nbPage"
      :total-visible="mdAndDown ? 5 : 6"
      :size="mdAndDown ? 'small' : 'large'"
      variant="outlined"
    />
  </div>
</template>

<script setup lang="ts">
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useGlobalStore } from '@/stores/globalStore'
import { storeToRefs } from 'pinia'
import { ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useDisplay } from 'vuetify'

const { mdAndDown } = useDisplay()

const { pagination_max_page, pagination_totalResults } = storeToRefs(useGlobalStore())

const route = useRoute()
const router = useRouter()

const pagination = ref({
  currentPage: Number(route.query.page) || 1,
  nbPage: pagination_max_page.value || 1,
  totalResults: pagination_totalResults.value || 0
})

const validatePage = (page: number) => {
  return !isNaN(page) && page >= 1 && page <= pagination.value.nbPage ? page : 1
}

const updateUrl = (page: number) => {
  router.push({
    query: {
      ...route.query,
      page
    }
  })
}

watch(pagination_max_page, (newVal) => {
  pagination.value.nbPage = newVal || 1
})

watch(pagination_totalResults, (newVal) => {
  pagination.value.totalResults = newVal ?? 0
})

watch(
  () => pagination.value.currentPage,
  (newPage) => {
    const validPage = validatePage(Number(newPage))
    if (pagination.value.currentPage !== validPage) {
      pagination.value.currentPage = validPage
    }

    updateUrl(Number(validPage))
  }
)

watch(
  () => route.query.page,
  () => {
    pagination.value.currentPage = route.query.page ? Number(route.query.page) : 1
  }
)
</script>
