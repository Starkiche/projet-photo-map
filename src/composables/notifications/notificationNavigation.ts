import bus from '@/bus/EventBus'
import EventBusName from '@/bus/EventBusName'
import router from '@/router'
import RouteName from '@/router/RouteName'
import type { Notification } from '@/services/notificationsService'
import type { RouteLocationRaw } from 'vue-router'

// Page ouverte par une notification : au clic dans la cloche (NotificationRow.vue) et au toucher
// d'une notification sur le téléphone (NotificationOpenPage.vue). Renvoie false quand il n'y a rien
// à ouvrir (demande de suivi, invitation refusée…).
export async function navigateToNotification(notif: Notification, options: { replace?: boolean } = {}): Promise<boolean> {
  const go = (to: RouteLocationRaw) => (options.replace ? router.replace(to) : router.push(to))

  if (notif.type === 'follow_request') return false
  // Invitation refusée : l'album n'est peut-être plus visible, pas de navigation.
  if (notif.type === 'album_invite_declined') return false
  if (notif.type.startsWith('premium_')) {
    await go({ name: RouteName.PREMIUM })
    return true
  }
  // Voyage : sa page (invitation → bandeau Accepter / Refuser). Refus : plus rien à ouvrir côté invité,
  // mais le créateur garde l'accès.
  if (notif.type.startsWith('trip_')) {
    const key = notif.meta?.slug ?? notif.targetId
    if (!key) return false
    await go({ name: RouteName.TRIP_PLAN_DETAIL, params: { id: key } })
    return true
  }
  // Badge / succès : page Badges des paramètres
  if (notif.type === 'award_unlocked') {
    await go({ name: RouteName.SETTINGS, query: { section: 'badges' } })
    return true
  }
  // Demande d'inscription / photo signalée : board admin › Gestion, où les traiter.
  if (notif.type === 'registration_request' || notif.type === 'photo_report') {
    await go({ name: RouteName.ADMIN_MANAGE })
    return true
  }
  if (notif.type === 'challenge_photo') {
    await go({ name: RouteName.CHALLENGES })
    return true
  }
  if (notif.type === 'follow') {
    if (!notif.actor) return false
    await go({ name: RouteName.USER_PROFILE, params: { username: notif.actor.username } })
    return true
  }
  // Pas de "folder" pour une liste d'adresses ou une adresse (pas de notion d'album) — le CASE
  // backend (notificationQuery.ts) ne résout donc jamais targetFolder pour ces deux types, il faut
  // naviguer directement plutôt que de passer par la branche générique ci-dessous.
  if ((notif.type === 'new_address_list' || notif.type === 'address_list_item_removed') && notif.targetId) {
    await go({ name: RouteName.ADDRESS_LIST_DETAIL, params: { id: notif.targetId } })
    return true
  }
  if (notif.type === 'new_address') {
    if (!notif.actor) return false
    await go({ name: RouteName.ADRESSES, params: { username: notif.actor.username } })
    return true
  }
  if (!notif.targetFolder) return false

  // Notif sur une photo précise (like/commentaire) : ouvre directement cette photo dans l'album
  // (son panneau latéral affiche déjà les commentaires). Notif sur l'album lui-même : déplie
  // directement le fil de commentaires de l'album.
  const openPhotoDbId = notif.targetType === 'photo' ? notif.targetId : undefined
  const showComments = notif.targetType !== 'photo' && notif.type === 'comment'
  const current = router.currentRoute.value
  if (current.name === RouteName.VOYAGE_CONSULT && current.params.folder === notif.targetFolder) {
    // Déjà sur l'album : la page s'en charge sans navigation (navigation vers la route courante =
    // sans effet). Passé par l'event bus plutôt que par l'URL : recliquer la même notif deux fois de
    // suite ne changerait pas l'URL, et la page ne réagirait pas.
    bus.emit(EventBusName.NOTIFICATION_DEEP_LINK, { folder: notif.targetFolder, openPhotoDbId, showComments })
    return true
  }
  // Autre page : l'album lit ces paramètres à son ouverture (VoyageConsultPage.vue), puis les retire.
  const query: Record<string, string> = {}
  if (openPhotoDbId !== undefined) query.photo = String(openPhotoDbId)
  if (showComments) query.commentaires = '1'
  await go({ name: RouteName.VOYAGE_CONSULT, params: { folder: notif.targetFolder }, query })
  return true
}
