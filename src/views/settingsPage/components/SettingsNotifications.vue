<template>
  <!-- Paramètres › Notifications : notifications sur le téléphone (services/pushService.ts), activées
       appareil par appareil. Les catégories et les personnes masquées valent partout à la fois : cloche
       de PhotoMap et tous les appareils du compte (jamais une notification sur l'un et pas sur l'autre). Styles :
       settingsSections.scss. -->
  <section class="settings-section">
    <header class="settings-section__header">
      <span class="settings-section__icon"><v-icon :icon="mdiBellOutline" size="24" /></span>
      <div>
        <h2 class="settings-section__title">Notifications</h2>
        <p class="settings-section__subtitle">Recevez vos notifications sur votre téléphone, comme une application.</p>
      </div>
    </header>

    <div class="settings-card-label">Sur cet appareil</div>
    <div class="settings-card">
      <!-- iPhone hors de l'app installée : Safari ne permet pas les notifications. -->
      <div v-if="needsHomeScreen" class="settings-item">
        <span class="settings-item__icon"><v-icon :icon="mdiCellphoneArrowDown" size="20" /></span>
        <span class="settings-item__text">
          <span class="settings-item__label">Ajoutez d'abord PhotoMap à l'écran d'accueil</span>
          <span class="settings-item__hint">
            Sur iPhone, les notifications ne marchent que depuis l'app installée : dans Safari, touchez
            <v-icon :icon="mdiExportVariant" size="14" /> Partager, puis « Sur l'écran d'accueil ». Ouvrez ensuite
            PhotoMap depuis son icône et revenez ici.
          </span>
        </span>
      </div>
      <div v-else-if="!supported" class="settings-item">
        <span class="settings-item__icon"><v-icon :icon="mdiBellOffOutline" size="20" /></span>
        <span class="settings-item__text">
          <span class="settings-item__label">Non disponible sur ce navigateur</span>
          <span class="settings-item__hint">Essayez avec Chrome, Edge, Firefox ou Safari à jour.</span>
        </span>
      </div>
      <div v-else-if="config && !config.publicKey" class="settings-item">
        <span class="settings-item__icon"><v-icon :icon="mdiBellOffOutline" size="20" /></span>
        <span class="settings-item__text">
          <span class="settings-item__label">Bientôt disponible</span>
          <span class="settings-item__hint">Les notifications sur le téléphone ne sont pas encore activées sur PhotoMap.</span>
        </span>
      </div>
      <div v-else-if="loadError" class="settings-item">
        <span class="settings-item__icon"><v-icon :icon="mdiBellOffOutline" size="20" /></span>
        <span class="settings-item__text">
          <span class="settings-item__label">Réglages indisponibles</span>
          <span class="settings-item__hint">Le serveur n’a pas répondu.</span>
        </span>
        <PmBtn variant="outline" size="sm" text="Réessayer" :loading="loading" @click="load" />
      </div>
      <template v-else>
        <label class="settings-item settings-item--switch">
          <span class="settings-item__icon"><v-icon :icon="mdiCellphoneMessage" size="20" /></span>
          <span class="settings-item__text">
            <span class="settings-item__label">Recevoir les notifications</span>
            <span class="settings-item__hint">{{ permission === 'denied' ? blockedHint : 'Même quand PhotoMap est fermé.' }}</span>
          </span>
          <v-switch
            v-model="deviceEnabled"
            color="primary"
            density="compact"
            hide-details
            inset
            class="settings-switch"
            :disabled="!config || deviceSaving || (permission === 'denied' && !deviceEnabled)"
            @update:model-value="onToggleDevice"
          />
        </label>
      </template>
    </div>

    <div class="settings-card-label">Me prévenir pour</div>
    <div class="settings-card">
      <label v-for="item in visibleCategories" :key="item.key" class="settings-item settings-item--switch">
        <span class="settings-item__icon"><v-icon :icon="item.icon" size="20" /></span>
        <span class="settings-item__text">
          <span class="settings-item__label">{{ item.label }}</span>
          <span class="settings-item__hint">{{ item.hint }}</span>
        </span>
        <v-switch
          :model-value="config?.prefs[item.key] ?? true"
          color="primary"
          density="compact"
          hide-details
          inset
          class="settings-switch"
          :disabled="!config"
          @update:model-value="(value) => onTogglePref(item.key, !!value)"
        />
      </label>
    </div>
    <p class="pm-text-xs text-medium-emphasis px-1 mb-5">
      Ces choix valent partout : dans PhotoMap comme sur tous vos appareils. Les demandes de suivi arrivent toujours.
    </p>

    <!-- Personnes masquées depuis le « … » d'une notification. -->
    <template v-if="mutes.length">
      <div class="settings-card-label">Personnes masquées</div>
      <div class="settings-card">
        <div v-for="person in mutes" :key="person.username" class="settings-item">
          <v-avatar size="32" color="primary" class="flex-shrink-0">
            <v-img alt="" v-if="person.avatarUrl" :src="person.avatarUrl" cover />
            <span v-else class="pm-text-xs font-weight-bold text-white">{{ (person.displayName || person.username).charAt(0).toUpperCase() }}</span>
          </v-avatar>
          <span class="settings-item__text">
            <span class="settings-item__label">{{ person.displayName || person.username }}</span>
            <span class="settings-item__hint">Aucune notification de sa part.</span>
          </span>
          <PmBtn variant="outline" size="sm" text="Réactiver" :loading="unmuting === person.username" @click="onUnmute(person.username)" />
        </div>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import useToast from '@/composables/utils/useToast'
import { isStandalone, useInstallPrompt } from '@/composables/utils/useInstallPrompt'
import { notificationsService, type NotificationActor } from '@/services/notificationsService'
import { isPushSupported, pushPermission, pushService, type PushCategory, type PushPrefs } from '@/services/pushService'
import { useAuthStore } from '@/stores/authStore'
import {
  mdiAccountPlusOutline,
  mdiBellOffOutline,
  mdiBellOutline,
  mdiCellphoneArrowDown,
  mdiCellphoneMessage,
  mdiCommentOutline,
  mdiCrownOutline,
  mdiExportVariant,
  mdiHeartOutline,
  mdiImageMultipleOutline,
  mdiMapMarkerQuestionOutline,
  mdiShieldAccountOutline
} from '@mdi/js'
import { computed, onMounted, onUnmounted, ref } from 'vue'

const toast = useToast()
const authStore = useAuthStore()
const { isIosDevice } = useInstallPrompt()

const supported = isPushSupported()
const needsHomeScreen = !supported && isIosDevice && !isStandalone()
const permission = ref<NotificationPermission>(pushPermission())

const config = ref<{ publicKey: string | null; prefs: PushPrefs } | null>(null)
const deviceEnabled = ref(false)
const deviceSaving = ref(false)

const CATEGORIES: { key: PushCategory; label: string; hint: string; icon: string; adminOnly?: boolean }[] = [
  { key: 'follows', label: 'Abonnés', hint: 'Nouvel abonné, demande de suivi.', icon: mdiAccountPlusOutline },
  { key: 'likes', label: 'J’aime', hint: 'Sur vos albums et vos photos.', icon: mdiHeartOutline },
  { key: 'comments', label: 'Commentaires', hint: 'Sur vos albums et vos photos.', icon: mdiCommentOutline },
  {
    key: 'shared',
    label: 'Albums partagés et voyages',
    hint: 'Invitations, membres qui rejoignent ou quittent.',
    icon: mdiImageMultipleOutline
  },
  { key: 'challenge', label: 'Défi et badges', hint: 'Rappel du défi du jour à 10h, badges débloqués.', icon: mdiMapMarkerQuestionOutline },
  { key: 'account', label: 'Mon compte', hint: 'Offre Premium, photo retirée après un signalement.', icon: mdiCrownOutline },
  {
    key: 'admin',
    label: 'Administration',
    hint: 'Demandes d’inscription, photos signalées.',
    icon: mdiShieldAccountOutline,
    adminOnly: true
  }
]
const visibleCategories = computed(() => CATEGORIES.filter((c) => !c.adminOnly || authStore.isAdmin))

const loading = ref(false)
const loadError = ref(false)

// Notifications bloquées : les débloquer se fait dans le navigateur (le site ne peut pas redemander).
const blockedHint = isIosDevice
  ? 'Notifications bloquées pour PhotoMap : Réglages de l’iPhone › Notifications › PhotoMap, puis revenez ici.'
  : /android/i.test(navigator.userAgent)
    ? 'Notifications bloquées pour PhotoMap : touchez le cadenas à gauche de l’adresse › Autorisations › Notifications.'
    : 'Notifications bloquées pour ce site : cliquez sur le cadenas à gauche de l’adresse › Notifications › Autoriser. (En navigation privée, elles sont toujours bloquées.)'

const load = async () => {
  loading.value = true
  loadError.value = false
  try {
    config.value = await pushService.config()
    if (supported) deviceEnabled.value = await pushService.isEnabledOnThisDevice()
  } catch {
    loadError.value = true
  } finally {
    loading.value = false
  }
}

// Autorisation changée dans le navigateur (cadenas de la barre d'adresse) : l'interrupteur suit.
const watchPermission = async () => {
  try {
    const status = await navigator.permissions?.query({ name: 'notifications' })
    if (status) status.onchange = () => (permission.value = pushPermission())
  } catch {
    // API absente (anciens Safari) : l'état est relu au retour sur la page
  }
}
const onVisible = () => {
  if (document.visibilityState === 'visible') permission.value = pushPermission()
}

// Personnes masquées (« … » d'une notification).
const mutes = ref<NotificationActor[]>([])
const unmuting = ref<string | null>(null)
const loadMutes = async () => {
  try {
    mutes.value = await notificationsService.listMutes()
  } catch {
    // sans gravité : la liste reste vide
  }
}
const onUnmute = async (username: string) => {
  unmuting.value = username
  try {
    await notificationsService.unmute(username)
    mutes.value = mutes.value.filter((m) => m.username !== username)
  } catch {
    toast.displayError({ message: 'Impossible d’enregistrer, réessayez.' })
  } finally {
    unmuting.value = null
  }
}

// Réglages par catégorie et personnes masquées : chargés partout (ils valent aussi pour la cloche) ;
// la partie « cet appareil » seulement là où le téléphone peut recevoir des notifications.
onMounted(() => {
  void load()
  void loadMutes()
  if (!supported) return
  void watchPermission()
  document.addEventListener('visibilitychange', onVisible)
})
onUnmounted(() => document.removeEventListener('visibilitychange', onVisible))

const onToggleDevice = async (value: boolean | null) => {
  if (!config.value?.publicKey) return
  deviceSaving.value = true
  try {
    if (value) {
      permission.value = await pushService.enableOnThisDevice(config.value.publicKey)
      deviceEnabled.value = permission.value === 'granted'
      if (deviceEnabled.value) toast.displaySuccess({ message: 'Notifications activées sur cet appareil.', hideCloseButton: true })
    } else {
      await pushService.disableOnThisDevice()
      deviceEnabled.value = false
      toast.displaySuccess({ message: 'Cet appareil ne recevra plus de notifications.', hideCloseButton: true })
    }
  } catch {
    deviceEnabled.value = await pushService.isEnabledOnThisDevice().catch(() => false)
    toast.displayError({ message: 'Impossible d’activer les notifications sur cet appareil, réessayez.' })
  } finally {
    deviceSaving.value = false
  }
}

const onTogglePref = async (key: PushCategory, value: boolean) => {
  if (!config.value) return
  const previous = config.value.prefs[key]
  config.value.prefs[key] = value
  try {
    config.value.prefs = await pushService.updatePrefs({ [key]: value })
  } catch {
    config.value.prefs[key] = previous
    toast.displayError({ message: 'Impossible d’enregistrer, réessayez.' })
  }
}
</script>

<style scoped>
.settings-item--switch {
  cursor: pointer;
}

.settings-switch {
  flex: 0 0 auto;
  margin-left: auto;
}
</style>
