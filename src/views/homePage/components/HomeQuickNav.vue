<template>
  <v-card variant="tonal" color="primary" rounded="lg" class="d-flex flex-wrap justify-center ga-2 pa-3 mx-5">
    <BaseBtnPrimary
      v-for="link in links"
      :key="link.name"
      :text="link.label"
      :prepend-icon="link.icon"
      variant="flat"
      color="primary"
      size="small"
      @click="goTo(link.name)"
    />
  </v-card>
</template>

<script setup lang="ts">
import router from '@/router'
import RouteName from '@/router/RouteName'
import { mdiCamera, mdiEarth, mdiPanoramaVariantOutline, mdiSilverwareForkKnife } from '@mdi/js'

const props = defineProps<{ username: string }>()

const links = [
  { name: RouteName.VOYAGES, label: 'Albums', icon: mdiPanoramaVariantOutline },
  { name: RouteName.MAIN_PICTURES, label: 'Photos', icon: mdiCamera },
  { name: RouteName.ALL_PICTURES, label: 'Globe', icon: mdiEarth },
  { name: RouteName.ADRESSES, label: 'Adresses', icon: mdiSilverwareForkKnife }
]

const goTo = (name: string) => {
  router.push({ name, params: { username: props.username } })
}
</script>
