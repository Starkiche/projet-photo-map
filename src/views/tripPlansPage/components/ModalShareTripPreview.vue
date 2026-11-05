<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="share-trip">
        <div class="d-flex align-center justify-space-between mb-1">
          <div class="pm-text-xl font-weight-medium font-weight-bold">Partager l'aperçu</div>
          <PmIconBtn :icon="mdiClose" label="Fermer" @click="close()" />
        </div>
        <p class="share-trip__intro">Toute personne qui a le lien voit l'itinéraire, sans compte et sans pouvoir le modifier.</p>

        <div v-if="!url" class="d-flex justify-center py-6">
          <v-progress-circular indeterminate color="primary" />
        </div>

        <template v-else>
          <div class="share-trip__link">
            <span class="share-trip__url">{{ url }}</span>
            <PmBtn size="sm" :icon="linkCopied ? mdiCheck : mdiContentCopy" @click="copyLink">
              {{ linkCopied ? 'Copié !' : 'Copier' }}
            </PmBtn>
          </div>

          <!-- Réseaux et messageries -->
          <div class="share-trip__networks">
            <button v-if="canShare" type="button" class="share-trip__network" @click="sendLink">
              <span class="share-trip__network-icon" style="background: rgb(var(--v-theme-primary))"><v-icon :icon="mdiSendOutline" size="20" color="pmWhite" /></span>
              Envoyer
            </button>
            <a v-for="network in networks" :key="network.label" :href="network.href" target="_blank" rel="noopener" class="share-trip__network">
              <span class="share-trip__network-icon" :style="{ background: network.color }"><v-icon :icon="network.icon" size="20" color="pmWhite" /></span>
              {{ network.label }}
            </a>
          </div>

          <button v-if="canEdit" type="button" class="share-trip__disable" @click="disableLink">
            <v-icon :icon="mdiLinkOff" size="16" />
            Désactiver le lien
          </button>
        </template>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import useToast from '@/composables/utils/useToast'
import RouteName from '@/router/RouteName'
import { tripPlansService } from '@/services/tripPlansService'
import useModalStore from '@/stores/modalStore'
import { mdiCheck, mdiClose, mdiContentCopy, mdiEmailOutline, mdiFacebook, mdiLinkOff, mdiSendOutline, mdiTwitter, mdiWhatsapp } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { PALETTE } from '@/assets/styles/palette'

// Lien public de l'aperçu d'un voyage (barre de TripPlanPreviewPage.vue) : créé à l'ouverture
// (ou repris s'il existe), à copier ou envoyer ; désactivable.
const props = defineProps<{ planId: number; title: string; canEdit: boolean }>()

const { close } = useModalStore()
const toast = useToast()
const router = useRouter()

const url = ref('')
const linkCopied = ref(false)
const canShare = typeof navigator.share === 'function'
const text = computed(() => `Notre itinéraire « ${props.title} »`)

onMounted(async () => {
  try {
    const token = await tripPlansService.createPublicLink(props.planId)
    url.value = window.location.origin + router.resolve({ name: RouteName.TRIP_PLAN_PUBLIC, params: { token } }).href
  } catch {
    toast.displayError({ message: 'Impossible de créer le lien de partage.' })
    close()
  }
})

const networks = computed(() => {
  const u = encodeURIComponent(url.value)
  const t = encodeURIComponent(text.value)
  return [
    { label: 'WhatsApp', icon: mdiWhatsapp, color: PALETTE.pmEmerald, href: `https://wa.me/?text=${t}%20${u}` },
    { label: 'Facebook', icon: mdiFacebook, color: PALETTE.pmMapBlue, href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { label: 'X', icon: mdiTwitter, color: PALETTE.pmBlack, href: `https://twitter.com/intent/tweet?text=${t}&url=${u}` },
    { label: 'E-mail', icon: mdiEmailOutline, color: PALETTE.pmGray, href: `mailto:?subject=${t}&body=${t}%0A${u}` }
  ]
})

const copyLink = async () => {
  try {
    await navigator.clipboard.writeText(url.value)
    linkCopied.value = true
    setTimeout(() => (linkCopied.value = false), 2000)
  } catch {
    toast.displayError({ message: 'Impossible de copier le lien.' })
  }
}

const sendLink = async () => {
  try {
    await navigator.share({ title: props.title, text: text.value, url: url.value })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return
    toast.displayError({ message: "Le partage n'a pas pu s'ouvrir sur cet appareil." })
  }
}

// L'ancien lien ne marche plus ; un nouveau sera créé au prochain partage.
const disableLink = async () => {
  try {
    await tripPlansService.removePublicLink(props.planId)
    toast.displaySuccess({ message: 'Lien désactivé : il ne permet plus de voir l’itinéraire.', hideCloseButton: true })
    close()
  } catch {
    toast.displayError({ message: 'Impossible de désactiver le lien.' })
  }
}
</script>

<style scoped>
.share-trip {
  width: 460px;
  max-width: 100%;
  padding: 20px 20px 22px;
}

.share-trip__intro {
  margin: 0 0 14px;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.share-trip__link {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 6px 6px 12px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.share-trip__url {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  font-size: var(--pm-text-sm);
}

.share-trip__networks {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 12px 14px;
  margin-top: 18px;
}

.share-trip__network {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  width: 64px;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font-size: var(--pm-text-xs);
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
}

.share-trip__network-icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  border-radius: 50%;
}

.share-trip__network:hover .share-trip__network-icon {
  filter: brightness(1.1);
}

.share-trip__disable {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 18px auto 0;
  padding: 0;
  border: none;
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  font-size: var(--pm-text-xs);
  cursor: pointer;
}

.share-trip__disable:hover {
  color: rgb(var(--v-theme-error));
}
</style>
