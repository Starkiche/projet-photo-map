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

// Un item de nav peut cibler une page "scopée utilisateur" (ex: mes photos, mes albums) : le nom
// de route seul ne suffit pas à savoir si on y est déjà, il faut aussi comparer le username visé
// (sinon "Mes photos" s'affiche comme actif en consultant les photos de quelqu'un d'autre).
const isSamePage = computed(() => {
  if (route.name !== props.item.name) return false
  const targetUsername = props.item.params?.username
  if (targetUsername && route.params.username !== targetUsername) return false
  return true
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
