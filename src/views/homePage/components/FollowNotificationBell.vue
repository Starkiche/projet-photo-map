<template>
  <v-menu location="bottom" :close-on-content-click="false">
    <template #activator="{ props: menuProps }">
      <v-btn
        v-bind="menuProps"
        :icon="hasAnyPref ? mdiBell : mdiBellOutline"
        variant="outlined"
        size="small"
        :loading="isLoading"
        aria-label="Préférences de notification"
      />
    </template>
    <v-list min-width="260" density="compact" class="py-1">
      <v-list-subheader>Me notifier quand cette personne publie</v-list-subheader>
      <v-list-item
        v-for="item in items"
        :key="item.key"
        :disabled="isSaving"
        density="compact"
        @click="toggle(item.key)"
      >
        <template #prepend>
          <v-icon
            :icon="prefs[item.key] ? mdiCheckBold : mdiCloseThick"
            :color="prefs[item.key] ? 'success' : 'error'"
            size="18"
          />
        </template>
        <v-list-item-title class="text-caption">{{ item.label }}</v-list-item-title>
      </v-list-item>
    </v-list>
  </v-menu>
</template>

<script setup lang="ts">
import { usersService, type FollowNotificationPrefs } from '@/services/usersService'
import useToast from '@/composables/utils/useToast'
import { mdiBell, mdiBellOutline, mdiCheckBold, mdiCloseThick } from '@mdi/js'
import { computed, onMounted, reactive, ref } from 'vue'

const { username } = defineProps<{ username: string }>()

const toast = useToast()
const isLoading = ref(true)
const isSaving = ref(false)
const prefs = reactive<FollowNotificationPrefs>({
  notifyNewVoyage: false,
  notifyNewAddressList: false,
  notifyNewAddress: false
})

const items: { key: keyof FollowNotificationPrefs; label: string }[] = [
  { key: 'notifyNewVoyage', label: 'Un nouvel album' },
  { key: 'notifyNewAddressList', label: "Une nouvelle liste d'adresses" },
  { key: 'notifyNewAddress', label: 'Une nouvelle adresse' }
]

const hasAnyPref = computed(() => prefs.notifyNewVoyage || prefs.notifyNewAddressList || prefs.notifyNewAddress)

const save = async () => {
  isSaving.value = true
  try {
    const updated = await usersService.updateFollowNotificationPrefs(username, { ...prefs })
    Object.assign(prefs, updated)
  } catch (err) {
    toast.displayError({ message: err instanceof Error ? err.message : "Erreur lors de l'enregistrement des préférences" })
  } finally {
    isSaving.value = false
  }
}

const toggle = (key: keyof FollowNotificationPrefs) => {
  prefs[key] = !prefs[key]
  save()
}

onMounted(async () => {
  try {
    Object.assign(prefs, await usersService.getFollowNotificationPrefs(username))
  } catch {
    // Rien à faire de particulier : les préférences restent à leur valeur par défaut (tout décoché).
  } finally {
    isLoading.value = false
  }
})
</script>
