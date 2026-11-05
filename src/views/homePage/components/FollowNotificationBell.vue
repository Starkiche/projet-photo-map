<template>
  <!-- Alertes de publication d'un compte suivi (à côté du bouton « Abonné ») : carte arrondie, une
       ligne par type de publication avec son interrupteur, enregistrée à chaque changement. -->
  <v-menu location="bottom end" :close-on-content-click="false" offset="8">
    <template #activator="{ props: menuProps }">
      <button
        v-bind="menuProps"
        type="button"
        class="follow-bell"
        :class="{ 'follow-bell--on': hasAnyPref }"
        :disabled="isLoading"
        :aria-label="hasAnyPref ? 'Alertes activées : modifier' : 'Activer des alertes'"
        :title="hasAnyPref ? 'Alertes activées' : 'Activer des alertes'"
      >
        <v-progress-circular v-if="isLoading" indeterminate size="16" width="2" />
        <v-icon v-else :icon="hasAnyPref ? mdiBellRing : mdiBellOutline" size="20" />
      </button>
    </template>

    <div class="follow-alerts">
      <div class="follow-alerts__head">
        <span class="follow-alerts__head-icon"><v-icon :icon="mdiBellRingOutline" size="20" /></span>
        <div>
          <div class="follow-alerts__title">Alertes</div>
          <div class="follow-alerts__subtitle">Me prévenir quand @{{ username }} publie</div>
        </div>
      </div>

      <label v-for="item in items" :key="item.key" class="follow-alerts__row" :class="{ 'follow-alerts__row--on': prefs[item.key] }">
        <span class="follow-alerts__icon" :style="{ '--alert-color': item.color }">
          <v-icon :icon="item.icon" size="18" />
        </span>
        <span class="follow-alerts__label">{{ item.label }}</span>
        <v-switch
          :model-value="prefs[item.key]"
          :disabled="isSaving"
          color="primary"
          density="compact"
          inset
          hide-details
          class="follow-alerts__switch"
          @update:model-value="toggle(item.key)"
        />
      </label>
    </div>
  </v-menu>
</template>

<script setup lang="ts">
import { usersService, type FollowNotificationPrefs } from '@/services/usersService'
import useToast from '@/composables/utils/useToast'
import {
  mdiBellOutline,
  mdiBellRing,
  mdiBellRingOutline,
  mdiBookOpenPageVariantOutline,
  mdiFormatListBulleted,
  mdiMapMarkerOutline
} from '@mdi/js'
import { computed, onMounted, reactive, ref } from 'vue'
import { PALETTE } from '@/assets/styles/palette'

const { username } = defineProps<{ username: string }>()

const toast = useToast()
const isLoading = ref(true)
const isSaving = ref(false)
const prefs = reactive<FollowNotificationPrefs>({
  notifyNewVoyage: false,
  notifyNewAddressList: false,
  notifyNewAddress: false
})

const items: { key: keyof FollowNotificationPrefs; label: string; icon: string; color: string }[] = [
  { key: 'notifyNewVoyage', label: 'Un nouvel album', icon: mdiBookOpenPageVariantOutline, color: PALETTE.pmEmerald },
  { key: 'notifyNewAddressList', label: "Une nouvelle liste d'adresses", icon: mdiFormatListBulleted, color: PALETTE.pmMapBlue },
  { key: 'notifyNewAddress', label: 'Une nouvelle adresse', icon: mdiMapMarkerOutline, color: PALETTE.pmAmber }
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

<style scoped>
/* Bouton cloche rond, assorti aux boutons arrondis du profil ; teinté quand une alerte est active. */
.follow-bell {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
  border-radius: 50%;
  background: rgb(var(--v-theme-surface));
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  transition:
    border-color 0.2s ease,
    background 0.2s ease,
    color 0.2s ease;
}

.follow-bell:hover {
  border-color: rgba(var(--v-theme-primary), var(--pm-alpha-50));
  color: rgb(var(--v-theme-primary));
}

.follow-bell--on {
  border-color: rgba(var(--v-theme-primary), var(--pm-alpha-35));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primary));
}

.follow-alerts {
  width: 320px;
  max-width: calc(100vw - 32px);
  padding: 16px 10px 10px;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-lg);
}

.follow-alerts__head {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 8px 12px;
}

.follow-alerts__head-icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primary));
}

.follow-alerts__title {
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

.follow-alerts__subtitle {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

/* Une ligne par type de publication : toute la ligne bascule l'interrupteur. */
.follow-alerts__row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 6px 8px;
  border-radius: var(--pm-radius-lg);
  cursor: pointer;
  transition: background 0.15s ease;
}

.follow-alerts__row:hover {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.follow-alerts__icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--alert-color) 14%, transparent);
  color: var(--alert-color);
}

.follow-alerts__label {
  flex: 1 1 auto;
  font-size: var(--pm-text-md);
  font-weight: 600;
}

.follow-alerts__switch {
  flex: 0 0 auto;
}
</style>
