<template>
  <div
    class="notification-row d-flex align-start ga-3 pa-3 cursor-pointer"
    :class="{ 'notification-row--unread': !notif.read }"
    @click="onClick"
  >
    <v-avatar size="36" color="primary" class="flex-shrink-0">
      <!-- Notification sans auteur (photo tirée pour le défi) : icône du Défi. -->
      <v-icon v-if="notif.type === 'challenge_photo'" :icon="mdiMapMarkerQuestionOutline" size="20" color="pmWhite" />
      <v-icon v-else-if="isPremiumNotif" :icon="mdiCrownOutline" size="20" color="pmWhite" />
      <!-- Nouveau badge / succès : médaille aux couleurs du palier -->
      <v-icon
        v-else-if="notif.type === 'award_unlocked'"
        :icon="notif.meta?.kind === 'achievement' ? mdiTrophyOutline : mdiMedalOutline"
        size="20"
        :color="AWARD_COLORS[notif.meta?.tier ?? ''] ?? 'pmWhite'"
      />
      <v-icon v-else-if="notif.type === 'registration_request'" :icon="mdiAccountPlusOutline" size="20" color="pmWhite" />
      <v-icon v-else-if="notif.type === 'photo_removed_by_admin'" :icon="mdiShieldAlertOutline" size="20" color="pmWhite" />
      <v-img v-else-if="notif.actor?.avatarUrl" :src="notif.actor.avatarUrl" cover />
      <span v-else class="pm-text-xs font-weight-bold text-white">{{ actorInitial }}</span>
    </v-avatar>
    <div class="flex-grow-1" style="min-width: 0">
      <BaseTypography :text="notificationText" :variant="ITypographyVariant.body2" />
      <!-- Même taille que le texte de la notif (la variante caption s'affichait plus grande). -->
      <BaseTypography :text="relativeTime" :variant="ITypographyVariant.body2" class="text-medium-emphasis" />
      <div v-if="notif.type === 'follow_request'" class="d-flex ga-2 mt-2" @click.stop>
        <BaseBtnPrimary text="Accepter" size="small" :loading="isResponding" @click="respond('accepted')" />
        <BaseBtnPrimary
          text="Refuser"
          size="small"
          variant="outlined"
          :loading="isResponding"
          @click="respond('declined')"
        />
      </div>
      <!-- Invitation à un album partagé : réponse sur place (la notification disparaît ensuite). -->
      <div v-if="notif.type === 'album_invite'" class="d-flex ga-2 mt-2" @click.stop>
        <BaseBtnPrimary text="Accepter" size="small" :loading="isResponding" @click="respondAlbumInvite(true)" />
        <BaseBtnPrimary
          text="Refuser"
          size="small"
          variant="outlined"
          :loading="isResponding"
          @click="respondAlbumInvite(false)"
        />
      </div>
    </div>
    <div class="d-flex flex-column align-center ga-2 flex-shrink-0">
      <div v-if="!notif.read" class="notification-dot" />
      <v-icon :icon="mdiTrashCanOutline" size="16" class="notification-delete cursor-pointer" @click.stop="onDelete" />
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import router from '@/router'
import RouteName from '@/router/RouteName'
import type { Notification } from '@/services/notificationsService'
import { usersService } from '@/services/usersService'
import { sharedAlbumErrorOf, sharedAlbumService } from '@/services/sharedAlbumService'
import { useNotificationsStore } from '@/stores/notificationsStore'
import useToast from '@/composables/utils/useToast'
import { formatDistanceToNow } from 'date-fns'
import { fr } from 'date-fns/locale'
import {
  mdiAccountPlusOutline,
  mdiCrownOutline,
  mdiMapMarkerQuestionOutline,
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
    case 'new_voyage':
      return `${name} a publié un nouvel album${props.notif.targetTitle ? ` « ${props.notif.targetTitle} »` : ''}.`
    case 'new_address_list':
      return `${name} a créé une nouvelle liste d'adresses${props.notif.targetTitle ? ` « ${props.notif.targetTitle} »` : ''}.`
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
    case 'shared_photos_added': {
      const count = props.notif.meta?.count ?? 0
      return `${name} a ajouté ${count} photo${count > 1 ? 's' : ''} à l'album${albumTitle.value}.`
    }
    case 'shared_album_deleted':
      return `L'album partagé${albumTitle.value} a été supprimé par son créateur, avec toutes ses photos.`
    case 'challenge_photo':
      return 'Une de vos photos est dans le défi du jour ! Saurez-vous la retrouver ?'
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
    case 'new_address':
      return `${name} a ajouté une nouvelle adresse${props.notif.targetTitle ? ` « ${props.notif.targetTitle} »` : ''}.`
    case 'photo_report':
      return `${name} a signalé une photo. À traiter dans le board admin.`
    case 'photo_removed_by_admin':
      return `Un administrateur a supprimé une de vos photos de l'album${albumTitle.value}, suite à un signalement.`
    default:
      return name
  }
})

const onClick = async () => {
  if (props.notif.type === 'follow_request') return
  // Invitation refusée : l'album n'est peut-être plus visible, pas de navigation.
  if (props.notif.type === 'album_invite_declined') {
    await store.markRead(props.notif.id)
    return
  }
  await store.markRead(props.notif.id)
  if (isPremiumNotif.value) {
    emit('close')
    router.push({ name: RouteName.PREMIUM })
    return
  }
  // Voyage : sa page (invitation → bandeau Accepter / Refuser). Refus : plus rien à ouvrir côté invité,
  // mais le créateur garde l'accès.
  if (props.notif.type.startsWith('trip_')) {
    const key = props.notif.meta?.slug ?? props.notif.targetId
    if (key) {
      emit('close')
      router.push({ name: RouteName.TRIP_PLAN_DETAIL, params: { id: key } })
    }
    return
  }
  // Badge / succès : page Badges des paramètres
  if (props.notif.type === 'award_unlocked') {
    emit('close')
    router.push({ name: RouteName.SETTINGS, query: { section: 'badges' } })
    return
  }
  // Demande d'inscription / photo signalée : board admin › Gestion, où les traiter.
  if (props.notif.type === 'registration_request' || props.notif.type === 'photo_report') {
    emit('close')
    router.push({ name: RouteName.ADMIN_MANAGE })
    return
  }
  if (props.notif.type === 'challenge_photo') {
    emit('close')
    router.push({ name: RouteName.CHALLENGES })
    return
  }
  if (props.notif.type === 'follow') {
    if (props.notif.actor) {
      emit('close')
      router.push({ name: RouteName.USER_PROFILE, params: { username: props.notif.actor.username } })
    }
    return
  }
  // Pas de "folder" pour une liste d'adresses ou une adresse (pas de notion d'album) — le CASE
  // backend (notifications.ts) ne résout donc jamais targetFolder pour ces deux types, il faut
  // naviguer directement plutôt que de passer par la branche générique ci-dessous.
  if (
    (props.notif.type === 'new_address_list' || props.notif.type === 'address_list_item_removed') &&
    props.notif.targetId
  ) {
    emit('close')
    router.push({ name: RouteName.ADDRESS_LIST_DETAIL, params: { id: props.notif.targetId } })
    return
  }
  if (props.notif.type === 'new_address') {
    if (props.notif.actor) {
      emit('close')
      router.push({ name: RouteName.ADRESSES, params: { username: props.notif.actor.username } })
    }
    return
  }
  if (props.notif.targetFolder) {
    emit('close')
    // Notif sur une photo précise (like/commentaire) : ouvre directement cette photo dans l'album
    // (son panneau latéral affiche déjà les commentaires) plutôt que juste l'album en vrac.
    // Notif sur l'album lui-même : déplie directement le fil de commentaires de l'album.
    // Passé par l'event bus plutôt que par un query param d'URL : un query param ne "change" pas
    // aux yeux de Vue si on reclique la même notif deux fois de suite (même valeur), et le
    // nettoyer après coup en touchant le routeur redéclenchait le loader global (cf. bug corrigé
    // juste avant) — l'event bus n'a ni l'un ni l'autre problème, et permet aussi de ne pas
    // naviguer du tout quand on est déjà sur cet album (navigation vers la route courante = no-op).
    router.push({ name: RouteName.VOYAGE_CONSULT, params: { folder: props.notif.targetFolder } })
    bus.emit(EventBusName.NOTIFICATION_DEEP_LINK, {
      folder: props.notif.targetFolder,
      openPhotoDbId: props.notif.targetType === 'photo' ? props.notif.targetId : undefined,
      showComments: props.notif.targetType !== 'photo' && props.notif.type === 'comment'
    })
  }
}

const onDelete = async () => {
  try {
    await store.deleteNotification(props.notif.id)
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err)
    toast.displayError({ message: `Erreur : ${errorMessage}` })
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

.notification-delete {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-35));
  transition: color 0.15s ease;
}

.notification-delete:hover {
  color: rgb(var(--v-theme-error));
}
</style>
