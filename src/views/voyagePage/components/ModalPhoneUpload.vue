<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="phone-upload">
        <div class="d-flex align-center justify-space-between mb-1">
          <div class="pm-text-xl font-weight-medium font-weight-bold">Depuis mon téléphone</div>
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="onClose()" />
        </div>
        <p class="phone-upload__intro">
          Scannez ce QR code avec l'appareil photo de votre téléphone : vous pourrez y choisir vos photos et vidéos et
          les ajouter à
          <strong>{{ title }}</strong
          >, sans vous connecter.
        </p>

        <div class="phone-upload__qr-wrap">
          <v-progress-circular v-if="isCreating" indeterminate color="primary" size="40" />
          <template v-else-if="qrDataUrl && !isExpired">
            <img :src="qrDataUrl" alt="QR code d'envoi de photos et vidéos" class="phone-upload__qr" />
          </template>
          <div v-else class="phone-upload__expired">
            <v-icon :icon="mdiTimerOffOutline" size="32" class="mb-2" />
            <div class="font-weight-bold mb-3">{{ errorMessage || 'Ce QR code a expiré' }}</div>
            <PmBtn size="sm" text="Nouveau QR code" :icon="mdiRefresh" @click="createLink()" />
          </div>
        </div>

        <div v-if="qrDataUrl && !isExpired" class="phone-upload__meta">
          <span><v-icon :icon="mdiTimerOutline" size="16" /> Valable encore {{ remainingLabel }}</span>
          <button type="button" class="phone-upload__copy" @click="copyLink()">
            <v-icon :icon="linkCopied ? mdiCheck : mdiLinkVariant" size="16" />
            {{ linkCopied ? 'Lien copié' : 'Copier le lien' }}
          </button>
        </div>

        <!-- Photos arrivées depuis le téléphone pendant que la fenêtre est ouverte. -->
        <div class="phone-upload__received" :class="{ 'phone-upload__received--active': receivedCount > 0 }">
          <v-icon :icon="receivedCount > 0 ? mdiCheckCircleOutline : mdiCellphoneArrowDown" size="20" />
          <span v-if="receivedCount > 0"
            >{{ receivedCount }} {{ receivedCount > 1 ? 'fichiers reçus' : 'fichier reçu' }}</span
          >
          <span v-else>En attente des photos et vidéos de votre téléphone…</span>
        </div>

        <div class="d-flex justify-end mt-4">
          <PmBtn :text="receivedCount > 0 ? 'Terminer' : 'Fermer'" @click="onClose()" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import { loadPhotosFromFolder } from '@/services/photosService'
import { uploadLinkService } from '@/services/uploadLinkService'
import useModalStore from '@/stores/modalStore'
import { usePlanStore } from '@/stores/planStore'
import {
  mdiCellphoneArrowDown,
  mdiCheck,
  mdiCheckCircleOutline,
  mdiClose,
  mdiLinkVariant,
  mdiRefresh,
  mdiTimerOffOutline,
  mdiTimerOutline
} from '@mdi/js'
import QRCode from 'qrcode'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

// Envoi de photos depuis un téléphone (QR code, sans connexion sur le téléphone) : le lien est créé
// à l'ouverture (30 min de validité), les photos reçues sont comptées en direct ; `onPhotosReceived`
// prévient la page à chaque arrivée pour qu'elle recharge les photos de l'album.
const props = defineProps<{ voyageId: number; folder: string; title: string; onPhotosReceived?: () => void }>()

const { close } = useModalStore()
const planStore = usePlanStore()

const POLL_MS = 4000
const isCreating = ref(false)
const qrDataUrl = ref('')
const pageUrl = ref('')
const expiresAt = ref<number | null>(null)
const now = ref(Date.now())
const errorMessage = ref('')
const linkCopied = ref(false)
const initialCount = ref<number | null>(null)
const currentCount = ref(0)
let pollTimer: ReturnType<typeof setInterval> | null = null
let clockTimer: ReturnType<typeof setInterval> | null = null

const isExpired = computed(() => expiresAt.value !== null && now.value >= expiresAt.value)
const remainingLabel = computed(() => {
  if (!expiresAt.value) return ''
  const minutes = Math.max(0, Math.ceil((expiresAt.value - now.value) / 60000))
  return minutes > 1 ? `${minutes} min` : '1 min'
})
const receivedCount = computed(() =>
  initialCount.value === null ? 0 : Math.max(0, currentCount.value - initialCount.value)
)

const countPhotos = async () => (await loadPhotosFromFolder(props.folder)).length

const createLink = async () => {
  isCreating.value = true
  errorMessage.value = ''
  try {
    const { token, expiresAt: expiry } = await uploadLinkService.create(props.voyageId)
    pageUrl.value = uploadLinkService.pageUrl(token)
    expiresAt.value = expiry ? new Date(expiry).getTime() : Date.now() + 30 * 60000
    qrDataUrl.value = await QRCode.toDataURL(pageUrl.value, { width: 260, margin: 1 })
  } catch (err) {
    errorMessage.value = err instanceof Error ? err.message : "Impossible de créer le lien d'envoi"
    qrDataUrl.value = ''
  } finally {
    isCreating.value = false
  }
}

// Nouvelles photos dans l'album : la page est prévenue (rechargement des photos).
const poll = async () => {
  try {
    const count = await countPhotos()
    if (initialCount.value === null) initialCount.value = count
    if (count > currentCount.value && initialCount.value !== null && count > initialCount.value) {
      props.onPhotosReceived?.()
      planStore.markStorageChanged()
    }
    currentCount.value = count
  } catch {
    // Réessai au prochain tour.
  }
}

const copyLink = async () => {
  try {
    await navigator.clipboard.writeText(pageUrl.value)
    linkCopied.value = true
    setTimeout(() => (linkCopied.value = false), 2000)
  } catch {
    // Copie impossible (navigateur) : le QR code reste utilisable.
  }
}

const onClose = () => close()

onMounted(async () => {
  await Promise.all([createLink(), poll()])
  pollTimer = setInterval(poll, POLL_MS)
  clockTimer = setInterval(() => (now.value = Date.now()), 15000)
})

onBeforeUnmount(() => {
  if (pollTimer) clearInterval(pollTimer)
  if (clockTimer) clearInterval(clockTimer)
})
</script>

<style scoped>
.phone-upload {
  width: 420px;
  max-width: 100%;
  padding: 20px 22px 22px;
}

.phone-upload__intro {
  margin: 0 0 16px;
  font-size: var(--pm-text-md);
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.phone-upload__qr-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 280px;
  padding: 10px;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-pmWhite));
  border: 1px solid rgba(var(--v-border-color), 0.15);
}

.phone-upload__qr {
  width: 260px;
  height: 260px;
  image-rendering: pixelated;
}

.phone-upload__expired {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  color: rgb(var(--v-theme-pmGraphite));
}

.phone-upload__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 10px;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.phone-upload__meta span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.phone-upload__copy {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
  font-size: var(--pm-text-sm);
  font-weight: 700;
  cursor: pointer;
}

.phone-upload__received {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 16px;
  padding: 12px 14px;
  border-radius: var(--pm-radius-lg);
  font-size: var(--pm-text-md);
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.phone-upload__received--active {
  color: rgb(var(--v-theme-pmGreen));
  background: rgba(var(--v-theme-pmGreen), var(--pm-alpha-12));
}
</style>
