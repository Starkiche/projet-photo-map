<template>
  <div
    class="notification-row d-flex align-start ga-3 pa-3 cursor-pointer"
    :class="{ 'notification-row--unread': !notif.read }"
    role="button"
    tabindex="0"
    @click="onClick"
    @keydown.enter.self.prevent="onClick"
    @keydown.space.self.prevent="onClick"
  >
    <v-avatar size="36" color="primary" class="flex-shrink-0">
      <v-icon v-if="isPremiumNotif" :icon="mdiCrownOutline" size="20" color="pmWhite" />
      <!-- Nouveau badge / succès : médaille aux couleurs du palier -->
      <v-icon
        v-else-if="notif.type === 'award_unlocked'"
        :icon="notif.meta?.kind === 'achievement' ? mdiTrophyOutline : mdiMedalOutline"
        size="20"
        :color="AWARD_COLORS[notif.meta?.tier ?? ''] ?? 'pmWhite'"
      />
      <v-icon v-else-if="notif.type === 'registration_request'" :icon="mdiAccountPlusOutline" size="20" color="pmWhite" />
      <v-icon v-else-if="notif.type === 'photo_removed_by_admin'" :icon="mdiShieldAlertOutline" size="20" color="pmWhite" />
      <v-icon v-else-if="notif.type === 'admin_message'" :icon="mdiBellRingOutline" size="20" color="pmWhite" />
      <v-img alt="" v-else-if="notif.actor?.avatarUrl" :src="notif.actor.avatarUrl" cover />
      <span v-else class="pm-text-xs font-weight-bold text-white">{{ actorInitial }}</span>
    </v-avatar>
    <div class="flex-grow-1" style="min-width: 0">
      <BaseTypography :text="notificationText" :variant="ITypographyVariant.body2" />
      <!-- Même taille que le texte de la notif (la variante caption s'affichait plus grande). -->
      <BaseTypography :text="relativeTime" :variant="ITypographyVariant.body2" class="text-medium-emphasis" />
      <div v-if="notif.type === 'follow_request'" class="d-flex ga-2 mt-2" @click.stop>
        <PmBtn size="sm" text="Accepter" :loading="isResponding" @click="respond('accepted')" />
        <PmBtn variant="outline" size="sm" text="Refuser" :loading="isResponding" @click="respond('declined')" />
      </div>
      <!-- Invitation à un album partagé : réponse sur place (la notification disparaît ensuite). -->
      <div v-if="notif.type === 'album_invite'" class="d-flex ga-2 mt-2" @click.stop>
        <PmBtn size="sm" text="Accepter" :loading="isResponding" @click="respondAlbumInvite(true)" />
        <PmBtn variant="outline" size="sm" text="Refuser" :loading="isResponding" @click="respondAlbumInvite(false)" />
      </div>
    </div>
    <div class="d-flex align-center ga-1 flex-shrink-0" @click.stop>
      <div v-if="!notif.read" class="notification-dot" />
      <!-- « … » : supprimer la notification, ne plus recevoir ce type ou plus rien de cette personne
           (ni dans la cloche ni sur le téléphone ; réactivable dans Paramètres › Notifications). -->
      <v-menu location="bottom end" :offset="4">
        <template #activator="{ props: menuProps }">
          <PmIconBtn v-bind="menuProps" :icon="mdiDotsHorizontal" label="Options de la notification" size="sm" />
        </template>
        <v-list density="compact" min-width="240">
          <v-list-item :prepend-icon="mdiTrashCanOutline" title="Supprimer cette notification" @click="onDelete" />
          <v-list-item
            v-if="canMuteCategory"
            :prepend-icon="mdiBellOffOutline"
            :title="`Ne plus recevoir ${NOTIFICATION_CATEGORY_MUTE_LABELS[category]}`"
            @click="onMuteCategory"
          />
          <v-list-item
            v-if="canMuteActor"
            :prepend-icon="mdiAccountOffOutline"
            :title="`Ne plus recevoir les notifications de ${actorName}`"
            @click="onMuteActor"
          />
        </v-list>
      </v-menu>
    </div>
  </div>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { navigateToNotification } from '@/composables/notifications/notificationNavigation'
import {
  NOTIFICATION_CATEGORY_MUTE_LABELS,
  isAdminNotification,
  notificationCategoryOf
} from '@/composables/notifications/notificationCategories'
import { notificationsService, type Notification } from '@/services/notificationsService'
import { pushService } from '@/services/pushService'
import { usersService } from '@/services/usersService'
import { sharedAlbumErrorOf, sharedAlbumService } from '@/services/sharedAlbumService'
import { useNotificationsStore } from '@/stores/notificationsStore'
import useToast from '@/composables/utils/useToast'
import { formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'
import {
  mdiAccountOffOutline,
  mdiAccountPlusOutline,
  mdiBellOffOutline,
  mdiBellRingOutline,
  mdiDotsHorizontal,
  mdiCrownOutline,
  mdiMedalOutline,
  mdiShieldAlertOutline,
  mdiTrashCanOutline,
  mdiTrophyOutline
} from '@mdi/js'
import { computed, ref } from 'vue'
import { PALETTE } from '@/assets/styles/palette'

const props = defineProps<{ notif: Notification }>()
const emit = defineEmits<{ close: [] }>()

const store = useNotificationsStore()
const toast = useToast()
const isResponding = ref(false)

const actorName = computed(() => props.notif.actor?.displayName || props.notif.actor?.username || "Quelqu'un")
const actorInitial = computed(() => actorName.value.charAt(0).toUpperCase())
const relativeTime = computed(() =>
  formatDistanceToNow(new Date(props.notif.createdAt), { addSuffix: true, locale: fr })
)

// Notifications de fin de premium (sans auteur) : icône de couronne, et lien vers la page Premium.
const isPremiumNotif = computed(() => props.notif.type.startsWith('premium_'))
// Médaille d'un badge : couleur de son palier (succès du Défi : blanc)
const AWARD_COLORS: Record<string, string> = { bronze: PALETTE.pmGold, silver: PALETTE.pmMist, gold: PALETTE.pmYellow }
const AWARD_TIERS: Record<string, string> = { bronze: 'bronze', silver: 'argent', gold: 'or' }

const formatDay = (iso: string) =>
  iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : ''

const albumTitle = computed(() => (props.notif.targetTitle ? ` « ${props.notif.targetTitle} »` : ''))

// Mêmes textes sur le téléphone (backend/src/lib/pushText.ts) : à modifier aux deux endroits.
const notificationText = computed(() => {
  const name = actorName.value
  switch (props.notif.type) {
    case 'follow':
      return `${name} vous suit désormais.`
    case 'follow_request':
      return `${name} souhaite vous suivre.`
    case 'like':
      return props.notif.targetType === 'photo'
        ? `${name} a aimé votre photo.`
        : `${name} a aimé votre album${props.notif.targetTitle ? ` « ${props.notif.targetTitle} »` : ''}.`
    case 'comment':
      return props.notif.targetType === 'photo'
        ? `${name} a commenté votre photo.`
        : `${name} a commenté votre album${props.notif.targetTitle ? ` « ${props.notif.targetTitle} »` : ''}.`
    case 'trip_invite':
      return `${name} vous invite au voyage${albumTitle.value}. Ouvrez-le pour accepter ou refuser.`
    case 'trip_invite_accepted':
      return `${name} a rejoint votre voyage${albumTitle.value}.`
    case 'trip_invite_declined':
      return `${name} a refusé votre invitation au voyage${albumTitle.value}.`
    case 'trip_member_left':
      return `${name} a quitté votre voyage${albumTitle.value}.`
    case 'album_invite':
      return `${name} vous invite à ajouter vos photos à l'album${albumTitle.value}.`
    case 'album_invite_joined':
      return `Vous avez rejoint l'album${albumTitle.value} de ${name}.`
    case 'album_invite_declined':
      return `Vous avez refusé l'invitation de ${name} à l'album${albumTitle.value}.`
    case 'album_invite_accepted':
      return `${name} a rejoint votre album${albumTitle.value}.`
    case 'album_member_left':
      return `${name} a quitté votre album${albumTitle.value}.`
    case 'album_member_removed':
      return `${name} vous a retiré de l'album${albumTitle.value} : vos photos de cet album ont été supprimées.`
    case 'shared_album_deleted':
      return `L'album partagé${albumTitle.value} a été supprimé par son créateur, avec toutes ses photos.`
    case 'premium_ended':
      return props.notif.meta?.deletionAt
        ? `Votre offre Premium est terminée. Vous dépassez les 10 Go gratuits : vos photos les plus récentes seront supprimées le ${formatDay(String(props.notif.meta.deletionAt))}.`
        : 'Votre offre Premium est terminée. Vos photos sont conservées.'
    case 'premium_reminder':
      return `Rappel : vos photos les plus récentes seront supprimées le ${formatDay(String(props.notif.meta?.deletionAt ?? ''))} si vous dépassez toujours les 10 Go gratuits.`
    case 'premium_cleanup': {
      const count = Number(props.notif.meta?.deletedCount ?? 0)
      return `${count} photo${count > 1 ? 's ont été supprimées' : ' a été supprimée'} de vos albums les plus récents pour repasser sous les 10 Go gratuits.`
    }
    case 'award_unlocked': {
      const label = props.notif.meta?.label ?? ''
      const tier = props.notif.meta?.tier ? ` (${AWARD_TIERS[props.notif.meta.tier]})` : ''
      return props.notif.meta?.kind === 'achievement'
        ? `Nouveau succès débloqué : « ${label} » 🏆`
        : `Nouveau badge débloqué : « ${label} »${tier} 🎉`
    }
    case 'address_list_item_removed':
      return `${name} a retiré votre adresse${props.notif.meta?.addressTitle ? ` « ${props.notif.meta.addressTitle} »` : ''} de la liste${albumTitle.value}.`
    case 'registration_request': {
      const who = props.notif.meta?.title ? `${props.notif.meta.title} (${props.notif.meta.email})` : props.notif.meta?.email
      return `Demande d'inscription : ${who} souhaite créer un compte${props.notif.meta?.username ? ` (@${props.notif.meta.username})` : ''}. À valider dans le board admin.`
    }
    case 'photo_report':
      return `${name} a signalé une photo. À traiter dans le board admin.`
    case 'photo_removed_by_admin':
      return `Un administrateur a supprimé une de vos photos de l'album${albumTitle.value}, suite à un signalement.`
    case 'admin_message':
      return props.notif.meta?.message ?? ''
    default:
      return name
  }
})

// Destination commune avec les notifications du téléphone (notificationNavigation.ts). Demande de
// suivi : réponse par les boutons de la ligne, le clic ne fait rien.
const onClick = async () => {
  if (props.notif.type === 'follow_request') return
  await store.markRead(props.notif.id)
  if (await navigateToNotification(props.notif)) emit('close')
}

const onDelete = async () => {
  try {
    await store.deleteNotification(props.notif.id)
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err)
    toast.displayError({ message: `Erreur : ${errorMessage}` })
  }
}

// Menu « … ». Les demandes de suivi passent toujours (elles ne se traitent qu'ici) : ni type ni
// personne à couper. Notifications d'administration : on ne masque pas leur auteur.
const category = computed(() => notificationCategoryOf(props.notif.type))
const canMuteCategory = computed(() => props.notif.type !== 'follow_request')
const canMuteActor = computed(
  () => !!props.notif.actor && props.notif.type !== 'follow_request' && !isAdminNotification(props.notif.type)
)

// Après un réglage : la liste et le compteur suivent (les notifications concernées disparaissent).
const refreshAfterMute = async (message: string) => {
  await Promise.all([store.fetchList(), store.refreshUnreadCount()])
  toast.displaySuccess({ message, hideCloseButton: true })
}

const onMuteCategory = async () => {
  try {
    await pushService.updatePrefs({ [category.value]: false })
    await refreshAfterMute(
      `Vous ne recevrez plus ${NOTIFICATION_CATEGORY_MUTE_LABELS[category.value]}. Réactivable dans Paramètres › Notifications.`
    )
  } catch {
    toast.displayError({ message: 'Impossible d’enregistrer, réessayez.' })
  }
}

const onMuteActor = async () => {
  if (!props.notif.actor) return
  try {
    await notificationsService.mute(props.notif.actor.username)
    await refreshAfterMute(
      `Vous ne recevrez plus de notifications de ${actorName.value}. Réactivable dans Paramètres › Notifications.`
    )
  } catch {
    toast.displayError({ message: 'Impossible d’enregistrer, réessayez.' })
  }
}

// Invitation à un album partagé : la notification est supprimée côté serveur après la réponse.
const respondAlbumInvite = async (accept: boolean) => {
  if (!props.notif.targetId) return
  isResponding.value = true
  try {
    const result = await sharedAlbumService.respond(props.notif.targetId, accept)
    // La notification devient « Vous avez rejoint / refusé… » côté serveur.
    await store.fetchList()
    if (accept) {
      toast.displaySuccess({ message: "Vous avez rejoint l'album : ajoutez-y vos photos !", hideCloseButton: true })
      emit('close')
      router.push({ name: RouteName.VOYAGE_CONSULT, params: { folder: result.folder } })
    }
  } catch (err) {
    toast.displayError({ message: sharedAlbumErrorOf(err) })
  } finally {
    isResponding.value = false
  }
}

const respond = async (status: 'accepted' | 'declined') => {
  if (!props.notif.actor) return
  isResponding.value = true
  try {
    await usersService.respondFollowRequest(props.notif.actor.username, status)
    await store.markRead(props.notif.id)
    store.notifications = store.notifications.filter((n) => n.id !== props.notif.id)
    // Si on accepte, le nombre d'abonnés de MON profil change — signalé via l'event bus pour que
    // la page de profil (si actuellement affichée) se mette à jour sans rechargement manuel.
    if (status === 'accepted') {
      bus.emit(EventBusName.FOLLOWERS_CHANGED)
    }
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err)
    toast.displayError({ message: `Erreur : ${errorMessage}` })
  } finally {
    isResponding.value = false
  }
}
</script>

<style scoped>
.notification-row {
  transition: background-color 0.15s ease;
  border-bottom: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
}

.notification-row:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.notification-row--unread {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-4));
}

.notification-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
}
</style>
