<template>
  <!-- Panneau des notifications (mobile, AppNavMobile.vue) : tant que ce téléphone ne reçoit pas les
       notifications, on le propose ici, à chaque ouverture (même après un refus). Autorisation
       refusée dans le navigateur : le site ne peut plus la redemander, on mène à l'explication
       (Paramètres › Notifications). iPhone hors de l'app installée : on mène à l'installation. -->
  <div v-if="state !== 'hidden'" class="push-card">
    <v-icon :icon="state === 'install' ? mdiCellphoneArrowDown : mdiBellRingOutline" size="20" class="push-card__icon" />
    <div class="push-card__text">
      <template v-if="state === 'install'">
        <strong>Recevez vos notifications sur l’iPhone</strong> : installez d’abord PhotoMap sur l’écran d’accueil.
      </template>
      <template v-else-if="state === 'blocked'">
        <strong>Notifications bloquées sur ce téléphone.</strong> Débloquez-les pour être prévenu même app fermée.
      </template>
      <template v-else><strong>Recevez vos notifications sur ce téléphone</strong>, même quand PhotoMap est fermé.</template>
    </div>
    <PmBtn v-if="state === 'install'" size="sm" text="Installer" class="flex-shrink-0" @click="goTo('install')" />
    <PmBtn v-else-if="state === 'blocked'" size="sm" variant="outline" text="Comment ?" class="flex-shrink-0" @click="goTo('notifications')" />
    <PmBtn v-else size="sm" text="Activer" :loading="enabling" class="flex-shrink-0" @click="enable" />
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import useToast from '@/composables/utils/useToast'
import { isStandalone, useInstallPrompt } from '@/composables/utils/useInstallPrompt'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { isPushSupported, pushPermission, pushService } from '@/services/pushService'
import { mdiBellRingOutline, mdiCellphoneArrowDown } from '@mdi/js'
import { onMounted, ref } from 'vue'

const emit = defineEmits<{ navigate: [] }>()

const toast = useToast()
const { isIosDevice } = useInstallPrompt()

// hidden : déjà activées, ou impossible ici (navigateur sans notifications, serveur sans clés).
const state = ref<'hidden' | 'offer' | 'blocked' | 'install'>('hidden')
const publicKey = ref<string | null>(null)
const enabling = ref(false)

const refresh = async () => {
  if (!isPushSupported()) {
    state.value = isIosDevice && !isStandalone() ? 'install' : 'hidden'
    return
  }
  try {
    if (await pushService.isEnabledOnThisDevice()) {
      state.value = 'hidden'
      return
    }
    publicKey.value = (await pushService.config()).publicKey
    if (!publicKey.value) state.value = 'hidden'
    else state.value = pushPermission() === 'denied' ? 'blocked' : 'offer'
  } catch {
    state.value = 'hidden'
  }
}

const enable = async () => {
  if (!publicKey.value) return
  enabling.value = true
  try {
    const permission = await pushService.enableOnThisDevice(publicKey.value)
    if (permission === 'granted') {
      state.value = 'hidden'
      toast.displaySuccess({ message: 'Notifications activées sur ce téléphone.', hideCloseButton: true })
    } else if (permission === 'denied') {
      state.value = 'blocked'
    }
  } catch {
    toast.displayError({ message: 'Impossible d’activer les notifications sur ce téléphone, réessayez.' })
  } finally {
    enabling.value = false
  }
}

const goTo = (section: 'install' | 'notifications') => {
  emit('navigate')
  void router.push({ name: RouteName.SETTINGS, query: { section } })
}

onMounted(() => void refresh())
</script>

<style scoped>
.push-card {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 12px 12px 4px;
  padding: 10px 10px 10px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  border: 1px solid rgba(var(--v-theme-primary), var(--pm-alpha-35));
  color: rgb(var(--v-theme-on-surface));
  font-size: var(--pm-text-sm);
  line-height: 1.4;
}

.push-card__icon {
  color: rgb(var(--v-theme-primaryText));
  flex-shrink: 0;
}

.push-card__text {
  flex: 1;
  min-width: 0;
}
</style>
