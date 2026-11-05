<template>
  <!-- « Informations de la photo ». PC : la photo et sa fiche technique à gauche, le formulaire à
       droite. Mobile : plein écran, photo en bandeau puis formulaire. Sections : Général, Date et
       lieu (mini-carte : on place la photo d'un appui, ou on déplace le repère), Album (couverture),
       Adresse liée. En-tête et boutons toujours visibles, seul le contenu défile. -->
  <BaseDialog :fullscreen="mobile" card-class="edit-photo-card" :card-style="mobile ? '' : 'width: min(1000px, 95vw);'">
    <template #dialog-text>
      <div class="edit-photo" :class="{ 'edit-photo--mobile': mobile }">
        <header class="edit-photo__header">
          <div class="edit-photo__header-text">
            <div class="edit-photo__eyebrow">
              <v-icon :icon="mdiInformationOutline" size="14" />
              Informations de la {{ isVideo ? 'vidéo' : 'photo' }}
            </div>
            <div class="edit-photo__heading">{{ form.title || 'Sans titre' }}</div>
          </div>
          <button type="button" class="edit-photo__close" aria-label="Fermer" @click="close()">
            <v-icon :icon="mdiClose" size="20" />
          </button>
        </header>

        <div class="edit-photo__body">
          <!-- Photo + fiche technique -->
          <aside class="edit-photo__aside">
            <div class="edit-photo__preview">
              <img :src="props.photo.url || props.photo.full" alt="" />
            </div>
            <ul v-if="facts.length" class="edit-photo__facts">
              <li v-for="fact in facts" :key="fact.label" class="edit-photo__fact">
                <v-icon :icon="fact.icon" size="16" />
                <span class="edit-photo__fact-label">{{ fact.label }}</span>
                <span class="edit-photo__fact-value">{{ fact.value }}</span>
              </li>
            </ul>
          </aside>

          <div class="edit-photo__form">
            <div class="edit-photo__tip">
              <v-icon :icon="mdiLightbulbOnOutline" size="18" />
              <span>Plus la photo est renseignée (lieu, adresse), mieux elle ressort sur la carte, dans vos fiches d'adresses et dans la recherche.</span>
            </div>

            <!-- Général -->
            <section class="edit-photo__section">
              <div class="edit-photo__section-title">
                <span class="edit-photo__section-icon"><v-icon :icon="mdiTextBoxOutline" size="18" /></span>
                Général
              </div>
              <div class="edit-photo__grid">
                <BaseInputTextFields v-model="form.title" label="Titre" hide-details="auto" />
                <BaseInputTextFields v-model="form.cameraModel" label="Appareil" hide-details="auto" />
              </div>
            </section>

            <!-- Date et lieu -->
            <section class="edit-photo__section">
              <div class="edit-photo__section-title">
                <span class="edit-photo__section-icon"><v-icon :icon="mdiMapMarkerOutline" size="18" /></span>
                Date et lieu
              </div>
              <BaseInputDate v-model:selected-dates="selectedPhotoDate" :datepicker="{ max: new Date() }" label="Date de la photo" />

              <div class="edit-photo__map-wrap">
                <div ref="mapRef" class="edit-photo__map" />
                <div v-if="!hasPosition" class="edit-photo__map-hint">
                  <v-icon :icon="mdiGestureTap" size="18" />
                  Touchez la carte pour placer la photo
                </div>
              </div>
              <div class="edit-photo__coords">
                <BaseInputTextFields
                  v-model="form.latitude"
                  label="Latitude"
                  class="coord-input"
                  placeholder="48.8566"
                  persistent-placeholder
                  density="compact"
                  :error-messages="errors.latitude"
                  hide-details="auto"
                  @update:model-value="onCoordInput('latitude')"
                />
                <BaseInputTextFields
                  v-model="form.longitude"
                  label="Longitude"
                  class="coord-input"
                  placeholder="2.3522"
                  persistent-placeholder
                  density="compact"
                  :error-messages="errors.longitude"
                  hide-details="auto"
                  @update:model-value="onCoordInput('longitude')"
                />
              </div>
              <button v-if="hasPosition" type="button" class="edit-photo__link" @click="clearPosition">
                <v-icon :icon="mdiMapMarkerOff" size="16" />
                Retirer la position
              </button>
            </section>

            <!-- Album (pas de couverture pour une vidéo) -->
            <section v-if="!isVideo" class="edit-photo__section">
              <div class="edit-photo__section-title">
                <span class="edit-photo__section-icon"><v-icon :icon="mdiBookOpenPageVariantOutline" size="18" /></span>
                Album
              </div>
              <!-- Seulement activable : décocher laisserait l'album sans couverture — on en choisit
                   une autre depuis une autre photo. -->
              <label class="edit-photo__toggle" :class="{ 'edit-photo__toggle--on': form.isMain }">
                <span class="edit-photo__toggle-icon"><v-icon :icon="mdiImageFilterHdr" size="20" /></span>
                <span class="edit-photo__toggle-text">
                  <span class="edit-photo__toggle-title">Photo de couverture</span>
                  <span class="edit-photo__toggle-hint">
                    {{
                      props.photo.isMain
                        ? 'C’est la couverture actuelle. Pour en changer, activez cette option sur une autre photo.'
                        : 'Elle remplacera la couverture actuelle de l’album.'
                    }}
                  </span>
                </span>
                <v-switch
                  v-model="form.isMain"
                  color="primary"
                  density="compact"
                  hide-details
                  inset
                  :disabled="props.photo.isMain"
                  class="flex-grow-0 flex-shrink-0"
                />
              </label>
            </section>

            <!-- Adresse liée -->
            <section class="edit-photo__section">
              <div class="edit-photo__section-title">
                <span class="edit-photo__section-icon"><v-icon :icon="mdiSilverwareForkKnife" size="18" /></span>
                Adresse liée
              </div>
              <v-autocomplete
                v-model="linkedAddressId"
                :items="addresses"
                item-title="title"
                item-value="id"
                label="Choisir une de vos adresses"
                clearable
                :loading="loadingLinks"
                density="comfortable"
                variant="outlined"
                hide-details
                :prepend-inner-icon="mdiStorefrontOutline"
              />
              <p class="edit-photo__help">Photo prise dans un restaurant, un musée, un hôtel… de vos adresses ? Elle apparaîtra aussi sur sa fiche.</p>
            </section>
          </div>
        </div>

        <footer class="edit-photo__footer">
          <BaseBtnPrimary variant="text" text="Annuler" @click="close()" />
          <BaseBtnPrimary text="Enregistrer" :prepend-icon="mdiCheck" :loading="saving" @click="confirm()" />
        </footer>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import { useModifyPhoto } from '@/composables/photos/useModifyPhoto'
import BaseInputDate from '@/components/ui-kit/customs/base-input-date/BaseInputDate.vue'
import { dateFormat, formatPhotoDate, parsePhotoDateFlexible } from '@/helpers/Date.helper'
import type { IPhoto } from '@/interfaces/IPhoto'
import useModalStore from '@/stores/modalStore'
import { loadAddresses } from '@/services/adressesService'
import { updatePhotoLinks } from '@/services/photosService'
import { useAuthStore } from '@/stores/authStore'
import {
  mdiCameraIris,
  mdiTimerOutline,
  mdiBookOpenPageVariantOutline,
  mdiCalendarOutline,
  mdiCameraOutline,
  mdiCheck,
  mdiClose,
  mdiFileOutline,
  mdiGestureTap,
  mdiImageFilterHdr,
  mdiImageSizeSelectLarge,
  mdiInformationOutline,
  mdiLightbulbOnOutline,
  mdiMapMarker,
  mdiMapMarkerOff,
  mdiMapMarkerOutline,
  mdiSilverwareForkKnife,
  mdiStorefrontOutline,
  mdiTextBoxOutline
} from '@mdi/js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'

const props = defineProps<{
  photo: IPhoto
  folder: string
  onPhotoUpdated?: (photo: IPhoto) => void
}>()
const { close } = useModalStore()
const { modifyPhoto } = useModifyPhoto()
const authStore = useAuthStore()
const { mobile } = useDisplay()

const addresses = ref<{ id: number; title: string }[]>([])
const loadingLinks = ref(false)
const linkedAddressId = ref<number | null>(props.photo.linked_address_id ?? null)
const saving = ref(false)

const form = ref<IPhoto>({
  title: props.photo.title,
  cameraModel: props.photo.cameraModel,
  latitude: props.photo.latitude,
  longitude: props.photo.longitude,
  date: props.photo.date,
  size: props.photo.size,
  largeurPX: props.photo.largeurPX,
  longueurPX: props.photo.longueurPX,
  isDisplayedOnHomePage: props.photo.isDisplayedOnHomePage,
  isMain: props.photo.isMain,
  full: props.photo.full,
  url: props.photo.url,
  thumb: props.photo.thumb,
  id: props.photo.id,
  type: props.photo.type
})

const errors = ref({
  latitude: '',
  longitude: ''
})

// Format imposé pour toute nouvelle saisie : YYYY-MM-DD (ISO), produit uniquement par le
// datepicker — plus de champ texte libre ni de regex à valider côté formulaire.
const selectedPhotoDate = ref<Date[]>(
  (() => {
    const parsed = parsePhotoDateFlexible(props.photo.date)
    return parsed ? [parsed] : []
  })()
)

watch(selectedPhotoDate, (dates) => {
  form.value.date = dates[0] ? dateFormat(dates[0], 'yyyy-MM-dd') : ''
})

const isVideo = computed(() => props.photo.type === 'video')

// --- Fiche technique (lecture seule) ---
const formatShutter = (s: number) => (s >= 1 ? `${s} s` : `1/${Math.round(1 / s)} s`)
const facts = computed(() => {
  const p = props.photo
  const list: { icon: string; label: string; value: string }[] = []
  if (p.date) list.push({ icon: mdiCalendarOutline, label: isVideo.value ? 'Filmée le' : 'Prise le', value: formatPhotoDate(p.date) })
  if (isVideo.value && p.duration) list.push({ icon: mdiTimerOutline, label: 'Durée', value: `${Math.round(p.duration)} s` })
  if (p.cameraModel) list.push({ icon: mdiCameraOutline, label: 'Appareil', value: p.cameraModel })
  const exposure = [
    p.aperture ? `f/${p.aperture}` : '',
    p.shutterSpeed ? formatShutter(p.shutterSpeed) : '',
    p.iso ? `ISO ${p.iso}` : '',
    p.focalLength ? `${Math.round(p.focalLength)} mm` : ''
  ].filter(Boolean)
  if (exposure.length) list.push({ icon: mdiCameraIris, label: 'Réglages', value: exposure.join(' · ') })
  if (p.largeurPX && p.longueurPX) list.push({ icon: mdiImageSizeSelectLarge, label: 'Dimensions', value: `${p.largeurPX} × ${p.longueurPX} px` })
  if (p.size) list.push({ icon: mdiFileOutline, label: 'Fichier envoyé', value: `${p.size.toLocaleString('fr-FR')} Mo` })
  return list
})

// --- Position : champs + mini-carte synchronisés ---
const parseCoord = (v: unknown) => (v === '' || v === null || v === undefined ? NaN : Number(String(v).replace(',', '.')))
const validLatLng = (): [number, number] | null => {
  const lat = parseCoord(form.value.latitude)
  const lng = parseCoord(form.value.longitude)
  if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null
  // 0,0 = « pas de position » dans l'appli.
  if (lat === 0 && lng === 0) return null
  return [lat, lng]
}
const hasPosition = computed(() => validLatLng() !== null)

const mapRef = ref<HTMLElement>()
let map: L.Map | null = null
let marker: L.Marker | null = null
let resizeObserver: ResizeObserver | undefined

const markerIcon = L.divIcon({
  html: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" style="width:36px;height:36px;fill:rgb(var(--v-theme-pmForest));filter:drop-shadow(0 2px 4px rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)));"><path d="${mdiMapMarker}"></path></svg>`,
  iconSize: [36, 36],
  iconAnchor: [18, 36],
  className: ''
})

const round6 = (v: number) => Math.round(v * 1e6) / 1e6

const placeMarker = (lat: number, lng: number, pan: boolean) => {
  if (!map) return
  if (marker) marker.setLatLng([lat, lng])
  else {
    marker = L.marker([lat, lng], { icon: markerIcon, draggable: true }).addTo(map)
    marker.on('dragend', () => {
      const pos = marker!.getLatLng()
      setPosition(pos.lat, pos.lng, false)
    })
  }
  if (pan) map.setView([lat, lng], Math.max(map.getZoom(), 12))
}

const setPosition = (lat: number, lng: number, pan: boolean) => {
  form.value.latitude = round6(lat)
  form.value.longitude = round6(L.Util.wrapNum(lng, [-180, 180], true))
  errors.value.latitude = ''
  errors.value.longitude = ''
  placeMarker(form.value.latitude, form.value.longitude, pan)
}

const clearPosition = () => {
  form.value.latitude = 0
  form.value.longitude = 0
  marker?.remove()
  marker = null
  map?.setView([30, 10], 1)
}

// Saisie à la main : le repère suit dès que les deux valeurs sont valides.
let coordTimer: ReturnType<typeof setTimeout> | undefined
const onCoordInput = (field: 'latitude' | 'longitude') => {
  errors.value[field] = ''
  clearTimeout(coordTimer)
  coordTimer = setTimeout(() => {
    const pos = validLatLng()
    if (pos) placeMarker(pos[0], pos[1], true)
  }, 400)
}

const initMap = async () => {
  await nextTick()
  if (!mapRef.value) return
  const start = validLatLng()
  map = L.map(mapRef.value, { zoomControl: true, attributionControl: false, worldCopyJump: true }).setView(start ?? [30, 10], start ? 12 : 1)
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map)
  if (start) placeMarker(start[0], start[1], false)
  map.on('click', (e: L.LeafletMouseEvent) => setPosition(e.latlng.lat, e.latlng.lng, false))
  // Mobile : un doigt fait défiler le formulaire, deux doigts déplacent la carte (comme ailleurs).
  if (mobile.value) {
    map.dragging.disable()
    const container = map.getContainer()
    container.addEventListener('touchstart', (e) => e.touches.length >= 2 && map?.dragging.enable(), { passive: true })
    container.addEventListener('touchend', (e) => e.touches.length < 2 && map?.dragging.disable(), { passive: true })
  }
  // La fenêtre s'ouvre avec une animation : la carte se recale sur sa taille réelle.
  resizeObserver = new ResizeObserver(() => map?.invalidateSize())
  resizeObserver.observe(mapRef.value)
}

onMounted(async () => {
  initMap()
  loadingLinks.value = true
  // On ne doit pouvoir lier que ses propres adresses, pas celles de tout le monde.
  const ads = await loadAddresses(authStore.currentUsername ?? undefined)
  addresses.value = ads.map((a) => ({ id: a.id, title: a.title })).sort((a, b) => a.title.localeCompare(b.title, 'fr'))
  loadingLinks.value = false
})

onBeforeUnmount(() => {
  clearTimeout(coordTimer)
  resizeObserver?.disconnect()
  map?.remove()
})

// --- Enregistrement ---
const validate = (): boolean => {
  let valid = true

  const lat = parseCoord(form.value.latitude)
  if (form.value.latitude !== 0 && (isNaN(lat) || lat < -90 || lat > 90)) {
    errors.value.latitude = 'Entre -90 et 90'
    valid = false
  }

  const lng = parseCoord(form.value.longitude)
  if (form.value.longitude !== 0 && (isNaN(lng) || lng < -180 || lng > 180)) {
    errors.value.longitude = 'Entre -180 et 180'
    valid = false
  }

  return valid
}

const confirm = async () => {
  if (!validate() || saving.value) return
  saving.value = true
  try {
    const data = { ...form.value, latitude: parseCoord(form.value.latitude) || 0, longitude: parseCoord(form.value.longitude) || 0 }
    await modifyPhoto(props.photo, props.folder, data)
    await updatePhotoLinks(props.photo.id, props.folder, linkedAddressId.value)
    props.onPhotoUpdated?.({ ...data, linked_address_id: linkedAddressId.value ?? undefined })
    close()
  } catch {
    // Erreur déjà affichée par useModifyPhoto.
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.edit-photo {
  display: flex;
  flex-direction: column;
  max-height: min(88vh, 860px);
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
}

.edit-photo--mobile {
  height: 100dvh;
  max-height: none;
}

/* ---------- En-tête ---------- */
.edit-photo__header {
  flex-shrink: 0;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 18px 20px 14px;
  border-bottom: 1px solid rgba(var(--v-border-color), 0.12);
}

.edit-photo--mobile .edit-photo__header {
  padding-top: calc(14px + env(safe-area-inset-top));
}

.edit-photo__header-text {
  flex: 1;
  min-width: 0;
}

.edit-photo__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: var(--pm-text-xs);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primary));
}

.edit-photo__heading {
  margin-top: 2px;
  font-size: var(--pm-text-xl);
  font-weight: 800;
  line-height: 1.25;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.edit-photo__close {
  flex-shrink: 0;
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
  border: none;
  border-radius: 50%;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: inherit;
  cursor: pointer;
}

.edit-photo__close:hover {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-12));
}

/* ---------- Corps ---------- */
.edit-photo__body {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
}

.edit-photo--mobile .edit-photo__body {
  display: block;
  overflow-y: auto;
}

.edit-photo__aside {
  padding: 20px;
  border-right: 1px solid rgba(var(--v-border-color), 0.12);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  overflow-y: auto;
}

.edit-photo--mobile .edit-photo__aside {
  padding: 16px 16px 4px;
  border-right: none;
  background: none;
  overflow: visible;
}

.edit-photo__preview {
  display: grid;
  place-items: center;
  border-radius: var(--pm-radius-lg);
  overflow: hidden;
  background: rgb(var(--v-theme-pmBlack));
  box-shadow: var(--pm-shadow-lg);
}

.edit-photo__preview img {
  display: block;
  max-width: 100%;
  max-height: 340px;
  object-fit: contain;
}

.edit-photo--mobile .edit-photo__preview img {
  max-height: 240px;
}

.edit-photo__facts {
  list-style: none;
  margin: 16px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.edit-photo__fact {
  display: grid;
  grid-template-columns: 20px auto minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  padding: 7px 4px;
  font-size: var(--pm-text-sm);
  border-bottom: 1px dashed rgba(var(--v-border-color), 0.14);
}

.edit-photo__fact:last-child {
  border-bottom: none;
}

.edit-photo__fact .v-icon {
  color: rgb(var(--v-theme-primary));
}

.edit-photo__fact-label {
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.edit-photo__fact-value {
  font-weight: 600;
  text-align: right;
  overflow-wrap: anywhere;
}

.edit-photo__form {
  padding: 20px 24px 24px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.edit-photo--mobile .edit-photo__form {
  padding: 12px 16px 24px;
  overflow: visible;
}

.edit-photo__tip {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
  font-size: var(--pm-text-sm);
  line-height: 1.4;
}

.edit-photo__tip .v-icon {
  flex-shrink: 0;
  margin-top: 1px;
  color: rgb(var(--v-theme-primary));
}

/* ---------- Sections ---------- */
.edit-photo__section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: var(--pm-radius-lg);
  border: 1px solid rgba(var(--v-border-color), 0.14);
}

.edit-photo__section-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: var(--pm-text-lg);
  font-weight: 700;
}

.edit-photo__section-icon {
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border-radius: var(--pm-radius-sm);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primary));
}

.edit-photo__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
  gap: 12px;
}

/* ---------- Carte ---------- */
.edit-photo__map-wrap {
  position: relative;
  border-radius: var(--pm-radius-lg);
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), 0.14);
}

.edit-photo__map {
  height: 200px;
  z-index: 0;
}

.edit-photo__map-hint {
  position: absolute;
  left: 50%;
  bottom: 12px;
  transform: translateX(-50%);
  z-index: 500;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-75));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-xs);
  font-weight: 600;
  white-space: nowrap;
  pointer-events: none;
}

.edit-photo__coords {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.coord-input :deep(input::placeholder) {
  font-style: italic;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  opacity: 1;
}

.edit-photo__link {
  align-self: flex-start;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: none;
  background: none;
  color: rgb(var(--v-theme-error));
  font-size: var(--pm-text-sm);
  font-weight: 600;
  cursor: pointer;
}

/* ---------- Couverture ---------- */
.edit-photo__toggle {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
  cursor: pointer;
  transition: background 0.2s ease;
}

.edit-photo__toggle--on {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.edit-photo__toggle-icon {
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-shadow-sm);
}

.edit-photo__toggle-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.edit-photo__toggle-title {
  font-weight: 700;
  font-size: var(--pm-text-md);
}

.edit-photo__toggle-hint {
  font-size: var(--pm-text-xs);
  line-height: 1.35;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.edit-photo__help {
  margin: -4px 0 0;
  font-size: var(--pm-text-xs);
  line-height: 1.4;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

/* ---------- Pied ---------- */
.edit-photo__footer {
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding: 12px 20px;
  border-top: 1px solid rgba(var(--v-border-color), 0.12);
  background: rgb(var(--v-theme-surface));
}

.edit-photo--mobile .edit-photo__footer {
  padding-bottom: calc(12px + env(safe-area-inset-bottom));
}

.edit-photo--mobile .edit-photo__footer > * {
  flex: 1;
}
</style>

<!-- Carte de la fenêtre (téléportée par v-dialog) : coins arrondis sur PC. -->
<style>
.edit-photo-card {
  border-radius: var(--pm-radius-xl) !important;
}

.v-dialog--fullscreen .edit-photo-card {
  border-radius: 0 !important;
}
</style>
