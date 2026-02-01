<template>
  <v-app class="pa-0 ma-0" fluid>
    <v-row class="ma-0">
      <v-col id="login" cols="12" md="6" class="h-screen pa-0 d-flex flex-column">
        <v-main class="d-flex justify-center align-center h-100">
          <v-row class="d-flex justify-center align-center h-100">
            <v-col class="d-flex justify-center" cols="12" lg="6" md="10">
              <slot></slot>
            </v-col>
          </v-row>
        </v-main>
      </v-col>

      <v-col cols="6" class="pa-4 ps-0 d-flex align-center justify-center">
        <BaseSkeletonLoader v-if="isLoadingWallpaper" type="avatar" />
        <v-img v-else id="aside" class="w-100 h-100 rounded-4" :src="wallpaperUrl" cover />
        <BaseTypography
          :variant="ITypographyVariant.body3"
          :text="$t('AppLayoutLogin.versionNumber', { number: version })"
          class="opacity-70 position-fixed bottom-0 left-0 pb-1 ps-3"
        />
      </v-col>
    </v-row>
  </v-app>
</template>

<script lang="ts" setup>
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { useConfigStore } from '@/stores/configStore'
import { storeToRefs } from 'pinia'
import { useGetWallpaper } from './composables/useGetWallpaper'
import { computed, onMounted } from 'vue'

const { version } = storeToRefs(useConfigStore())

const { data: wallpaper, doRequest: getWallpaper, isLoading: isLoadingWallpaper } = useGetWallpaper()

const wallpaperUrl = computed(() => {
  return wallpaper.value?.[0]?.source_url ? wallpaper.value[0].source_url : ''
})

onMounted(async () => {
  await getWallpaper()
})
</script>
