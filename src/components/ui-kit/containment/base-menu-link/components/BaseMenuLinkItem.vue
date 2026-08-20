<template>
  <v-list-item
    class="cursor-pointer"
    @click="handleClick(item)"
    :active="isSamePage"
    :disabled="isSamePage"
    active-color="primary"
    :id="item.id"
    :prepend-icon="item.icon"
  >
    <v-list-item-title>{{ item.title }} </v-list-item-title>
  </v-list-item>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { IItemBaseMenuLink } from '../BaseMenuLink.vue'

const router = useRouter()
const route = useRoute()

interface IItem {
  item: IItemBaseMenuLink
}

const props = defineProps<IItem>()

const isSamePage = computed(() => {
  return route.name === props.item.name
})

const handleClick = (item: IItemBaseMenuLink) => {
  if (item.href) {
    window.open(item.href, '_blank')
  } else if (item.onClick) {
    item.onClick()
  } else if (item.name) {
    router.push({ name: item.name, params: item.params })
  }
}
</script>
