enum EventBusName {
  TRIGGER_SEARCH_VOYAGES = 'trigger_search_voyages',
  TRIGGER_RELOAD_ADRESSES = 'trigger_reload_adresses',
  NOTIFICATION_DEEP_LINK = 'notification_deep_link',
  FOLLOWERS_CHANGED = 'followers_changed',
  PHOTO_DELETED = 'photo_deleted',
  // Photo déplacée vers un autre album depuis le visualiseur : { folder (album d'origine), photo }.
  PHOTO_MOVED = 'photo_moved',
  PHOTO_UPDATED = 'photo_updated',
  // Photo de profil / couverture changée (useProfileImageEditor.ts) : { kind: 'avatar' | 'cover', url }.
  PROFILE_MEDIA_UPDATED = 'profile_media_updated',
  // Visages analysés ou identifiés (stores/faceScanStore.ts, PhotoFaces.vue) : { photoIds, faces }.
  FACES_UPDATED = 'faces_updated'
}

export default EventBusName
