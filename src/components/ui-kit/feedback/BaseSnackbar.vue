<template>
  <!-- Toast sobre : carte aux couleurs du thème (clair/sombre), la couleur du type (succès, info,
       avertissement, erreur) n'apparaît que sur la pastille d'icône et un fin liseré — au lieu de
       l'ancien fond plein vert/rouge/orange, jugé trop criard. En bas de l'écran, juste au-dessus
       des barres fixes du bas (même hauteur que le 1er bouton flottant, --fab-bottom). -->
  <v-snackbar
    v-model="showToast"
    :timeout="snackBarTimeout"
    location="bottom"
    color="transparent"
    class="app-toast-snackbar"
    :style="{ '--toast-bottom': bottomOffset ?? '24px' }"
    elevation="0"
    content-class="app-toast-wrapper"
  >
    <div class="app-toast" :style="{ '--toast-accent': `var(--v-theme-${style.color})` }">
      <span class="app-toast__icon">
        <v-icon :icon="style.icon" size="18" />
      </span>
      <span class="app-toast__message">
        {{ message }}
        <!-- Limite de l'offre gratuite atteinte : invitation à passer Premium. -->
        <span v-if="toast.premiumHint" class="app-toast__premium">
          {{ toast.premiumHint }}
          <v-chip size="small" color="primary" variant="flat" :prepend-icon="mdiCrownOutline" class="app-toast__premium-chip" @click="goPremium">
            Premium
          </v-chip>
        </span>
      </span>
      <button v-if="!toast.hideCloseButton" type="button" class="app-toast__close" aria-label="Fermer" @click="hideToast()">
        <v-icon :icon="mdiClose" size="18" />
      </button>
    </div>
  </v-snackbar>
</template>

<script lang="ts" setup>
import { defaultToast } from '@/composables/utils/useToast'
import { TOAST_TYPE } from '@/interfaces/IToast'
import { toastStore } from '@/stores/toastStore'
import RouteName from '@/router/RouteName'
import { mdiAlertCircleOutline, mdiAlertOutline, mdiCheckCircleOutline, mdiClose, mdiCrownOutline, mdiInformationOutline } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

const { toast } = storeToRefs(toastStore())
const { hideToast } = toastStore()
const router = useRouter()

const goPremium = () => {
  hideToast()
  router.push({ name: RouteName.PREMIUM })
}
// Décalage depuis le bas de l'écran (AppLayoutDefault.vue : au-dessus de la bottom nav, des
// onglets du profil ou d'un album sur mobile).
defineProps<{ bottomOffset?: string }>()

const defaultErrorToast = defaultToast[TOAST_TYPE.ERROR]
const showToast = ref<boolean>(false)
const message = ref<string>('Une erreur est survenue, veuillez réessayer ultérieurement.')
const type = computed(() => toast.value.type ?? TOAST_TYPE.ERROR)

const TOAST_STYLES: Record<TOAST_TYPE, { icon: string; color: string }> = {
  [TOAST_TYPE.SUCCESS]: { icon: mdiCheckCircleOutline, color: 'success' },
  [TOAST_TYPE.INFO]: { icon: mdiInformationOutline, color: 'primary' },
  [TOAST_TYPE.WARNING]: { icon: mdiAlertOutline, color: 'warning' },
  [TOAST_TYPE.ERROR]: { icon: mdiAlertCircleOutline, color: 'error' }
}
const style = computed(() => TOAST_STYLES[type.value])

// Les erreurs restent un peu plus longtemps (le temps de les lire), sans plus bloquer l'écran
// pendant 3 minutes ; un avertissement attend d'être fermé.
const TIMEOUTS: Record<TOAST_TYPE, number> = {
  [TOAST_TYPE.SUCCESS]: 3500,
  [TOAST_TYPE.INFO]: 5000,
  [TOAST_TYPE.WARNING]: -1,
  [TOAST_TYPE.ERROR]: 8000
}
const snackBarTimeout = computed(() => TIMEOUTS[type.value])

watch(
  () => [toast.value.showToast, toast.value.message],
  () => {
    message.value = toast.value.message || defaultErrorToast.message
    showToast.value = toast.value.showToast || false
  },
  { immediate: true }
)

// Fermeture par le timeout de v-snackbar : on resynchronise le store, sinon un même message
// réaffiché ensuite ne déclencherait plus le watcher ci-dessus.
watch(showToast, (visible) => {
  if (!visible && toast.value.showToast) hideToast()
})
</script>

<style>
/* Position gérée ici plutôt que par le layout Vuetify : marge basse = --toast-bottom. */
.v-snackbar.app-toast-snackbar {
  padding: 0 !important;
}

.app-toast-snackbar .v-snackbar__wrapper {
  margin: 0 0 var(--toast-bottom) !important;
}

.app-toast-wrapper {
  padding: 0 !important;
  box-shadow: none !important;
  min-width: 0 !important;
  background: transparent !important;
}

.app-toast {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 280px;
  max-width: min(480px, calc(100vw - 32px));
  padding: 10px 10px 10px 12px;
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  border: 1px solid rgba(var(--v-border-color), 0.12);
  border-left: 4px solid rgb(var(--toast-accent));
  box-shadow:
    var(--pm-shadow-lg);
}

.app-toast__icon {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  color: rgb(var(--toast-accent));
  background: rgba(var(--toast-accent), 0.14);
}

.app-toast__message {
  flex: 1 1 auto;
  min-width: 0;
  font-size: var(--pm-text-md);
  line-height: 1.35;
  font-weight: 500;
}

.app-toast__premium {
  display: block;
  margin-top: 6px;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.app-toast__premium-chip {
  margin-left: 4px;
  font-weight: 800;
  vertical-align: middle;
}

.app-toast__close {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border: none;
  border-radius: 50%;
  background: none;
  appearance: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  cursor: pointer;
  transition: background 0.15s ease;
}

.app-toast__close:hover {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}
</style>
