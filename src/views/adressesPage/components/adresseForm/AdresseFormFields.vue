<template>
  <!-- Formulaire commun à l'ajout et à la modification d'une adresse, en sections : le lieu, sa
       position (mini-carte : un appui place le repère, qu'on peut ensuite déplacer), sa catégorie,
       votre avis, les photos (fournies par la fenêtre, voir le slot) et les liens. -->
  <v-form :disabled="disabled" class="adresse-fields">
    <!-- Le lieu -->
    <section class="adresse-fields__section">
      <div class="adresse-fields__section-title">
        <span class="adresse-fields__section-icon"><v-icon :icon="mdiStorefrontOutline" size="18" /></span>
        Le lieu
      </div>
      <BaseInputTextFields
        v-model="form.title"
        label="Nom du lieu"
        placeholder="Ex : Le Cerf-Volant"
        required
        hide-details="auto"
        :error-messages="errors.title"
        @update:model-value="errors.title = ''"
      />
      <BaseInputTextFields
        v-model="form.locationName"
        label="Adresse complète"
        placeholder="Ex : 186 Av. des Frères Lumière, 69008 Lyon"
        required
        hide-details="auto"
        :prepend-inner-icon="mdiMapMarkerOutline"
        :error-messages="errors.locationName"
        @update:model-value="errors.locationName = ''"
      />
      <div class="adresse-fields__grid">
        <v-autocomplete
          v-model="form.country"
          :items="paysOptions"
          item-title="label"
          item-value="value"
          clearable
          hide-details="auto"
          :error-messages="errors.country"
          @update:model-value="errors.country = ''"
        >
          <template #label>
            <span class="pm-text-xs">Pays</span>
            <span class="text-red"><strong> *</strong></span>
          </template>
          <template v-if="selectedPays" #prepend-inner>
            <img :src="getFlagUrl(selectedPays.code)" width="22" height="16" class="rounded-sm" alt="" />
          </template>
          <template #item="{ item, props: itemProps }">
            <v-list-item v-bind="itemProps" :title="item.label">
              <template #prepend>
                <img :src="getFlagUrl(item.code)" width="24" height="18" class="rounded-sm mr-2" alt="" />
              </template>
            </v-list-item>
          </template>
        </v-autocomplete>
        <BaseInputTextFields
          v-model="form.city"
          label="Ville"
          placeholder="Ex : Lyon"
          required
          hide-details="auto"
          :error-messages="errors.city"
          @update:model-value="errors.city = ''"
        />
      </div>
    </section>

    <!-- Position -->
    <section class="adresse-fields__section">
      <div class="adresse-fields__section-title">
        <span class="adresse-fields__section-icon"><v-icon :icon="mdiMapMarkerRadiusOutline" size="18" /></span>
        Position sur la carte
      </div>
      <div
        class="adresse-fields__map-wrap"
        :class="{ 'adresse-fields__map-wrap--error': errors.latitude || errors.longitude }"
      >
        <div ref="mapRef" class="adresse-fields__map" />
        <div v-if="!hasPosition" class="adresse-fields__map-hint">
          <v-icon :icon="mdiGestureTap" size="18" />
          Touchez la carte pour placer l'adresse
        </div>
      </div>
      <div class="adresse-fields__grid adresse-fields__grid--fixed">
        <BaseInputTextFields
          v-model="form.latitude"
          label="Latitude"
          placeholder="45.764043"
          persistent-placeholder
          required
          density="compact"
          inputmode="decimal"
          hide-details="auto"
          :error-messages="errors.latitude"
          @update:model-value="onCoordInput('latitude', $event)"
          @blur="form.latitude = cleanCoordinate(form.latitude)"
        />
        <BaseInputTextFields
          v-model="form.longitude"
          label="Longitude"
          placeholder="4.835659"
          persistent-placeholder
          required
          density="compact"
          inputmode="decimal"
          hide-details="auto"
          :error-messages="errors.longitude"
          @update:model-value="onCoordInput('longitude', $event)"
          @blur="form.longitude = cleanCoordinate(form.longitude)"
        />
      </div>
    </section>

    <!-- Catégorie -->
    <section class="adresse-fields__section">
      <div class="adresse-fields__section-title">
        <span class="adresse-fields__section-icon"><v-icon :icon="mdiShapeOutline" size="18" /></span>
        Catégorie
      </div>
      <div>
        <div class="adresse-fields__label">Type de lieu</div>
        <div class="adresse-fields__chips">
          <button
            v-for="option in adresseTypeOptions"
            :key="option.value"
            type="button"
            class="adresse-fields__chip"
            :class="{ 'adresse-fields__chip--on': form.typeOfAdress.includes(option.value) }"
            :style="{ '--chip-color': option.color }"
            :aria-pressed="form.typeOfAdress.includes(option.value)"
            :disabled="disabled"
            @click="toggle(form.typeOfAdress, option.value)"
          >
            <v-icon :icon="option.icon" size="16" />
            {{ option.value }}
          </button>
        </div>
      </div>
      <div>
        <div class="adresse-fields__label">Points forts</div>
        <div class="adresse-fields__chips">
          <button
            v-for="option in pointsFortsOptions"
            :key="option.value"
            type="button"
            class="adresse-fields__chip"
            :class="{ 'adresse-fields__chip--on': form.pointsForts.includes(option.value) }"
            :aria-pressed="form.pointsForts.includes(option.value)"
            :disabled="disabled"
            @click="toggle(form.pointsForts, option.value)"
          >
            <v-icon :icon="option.icon" size="16" />
            {{ option.value }}
          </button>
        </div>
      </div>
    </section>

    <!-- Avis -->
    <section class="adresse-fields__section">
      <div class="adresse-fields__section-title">
        <span class="adresse-fields__section-icon"><v-icon :icon="mdiStarOutline" size="18" /></span>
        Votre avis
      </div>
      <div class="adresse-fields__notes">
        <AdresseNotePicker v-model="form.noteLieu" label="Le lieu" :icon="mdiStorefrontOutline" :disabled="disabled" />
        <AdresseNotePicker
          v-model="form.noteConsomables"
          label="Nourriture & boissons"
          :icon="mdiSilverwareForkKnife"
          :disabled="disabled"
        />
      </div>
      <BaseInputTextarea
        v-model="form.description"
        label="Description"
        placeholder="L'ambiance, ce qu'il faut commander, le meilleur moment pour y aller…"
        persistent-placeholder
        hide-details="auto"
      />
    </section>

    <!-- Photos -->
    <section class="adresse-fields__section">
      <div class="adresse-fields__section-title">
        <span class="adresse-fields__section-icon"><v-icon :icon="mdiImageMultipleOutline" size="18" /></span>
        Photos
      </div>
      <slot name="photos" />
    </section>

    <!-- Liens -->
    <section class="adresse-fields__section">
      <div class="adresse-fields__section-title">
        <span class="adresse-fields__section-icon"><v-icon :icon="mdiLinkVariant" size="18" /></span>
        Liens
        <span class="adresse-fields__optional">facultatif</span>
      </div>
      <div class="adresse-fields__grid">
        <BaseInputTextFields
          v-model="form.webSiteLink"
          label="Site web"
          placeholder="https://example.com"
          :prepend-inner-icon="mdiWeb"
          hide-details="auto"
        />
        <BaseInputTextFields
          v-model="form.googleMapsLink"
          label="Google Maps"
          placeholder="https://maps.app.goo.gl/..."
          :prepend-inner-icon="mdiGoogleMaps"
          hide-details="auto"
        />
      </div>
    </section>
  </v-form>
</template>

<script setup lang="ts">
import AdresseNotePicker from './AdresseNotePicker.vue'
import type { IAdresseFormErrors, IAdresseFormFields, IPaysOption } from './adresseForm'
import { POINT_FORT_ICONS } from './adresseForm'
import BaseInputTextarea from '@/components/ui-kit/form/BaseInputTextarea.vue'
import { getFlagUrl } from '@/helpers/Flag.helper'
import { getAdresseTypeConfig } from '../../adresseTypeConfig'
import { ADRESSE_TYPE } from '../../interfaces/IAdresseType'
import { POINT_FORT } from '../../interfaces/IPointsForts'
import {
  mdiGestureTap,
  mdiGoogleMaps,
  mdiImageMultipleOutline,
  mdiLinkVariant,
  mdiMapMarker,
  mdiMapMarkerOutline,
  mdiMapMarkerRadiusOutline,
  mdiShapeOutline,
  mdiSilverwareForkKnife,
  mdiStarOutline,
  mdiStorefrontOutline,
  mdiWeb
} from '@mdi/js'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'

const props = defineProps<{ paysOptions: IPaysOption[]; disabled?: boolean }>()

const form = defineModel<IAdresseFormFields>('form', { required: true })
const errors = defineModel<IAdresseFormErrors>('errors', { required: true })

const { mobile } = useDisplay()

const adresseTypeOptions = Object.values(ADRESSE_TYPE).map((type) => {
  const config = getAdresseTypeConfig(type)
  return { value: type, icon: config.icon, color: config.hexColor }
})
const pointsFortsOptions = Object.values(POINT_FORT).map((point) => ({ value: point, icon: POINT_FORT_ICONS[point] }))

function toggle<T>(list: T[], value: T) {
  const index = list.indexOf(value)
  if (index === -1) list.push(value)
  else list.splice(index, 1)
}

const selectedPays = computed(() => props.paysOptions.find((option) => option.value === form.value.country))

// --- Coordonnées : chiffres, point, virgule, signe moins ---
const filterNumbersAndDots = (value: string | number | null): string => {
  if (!value && value !== 0) return ''
  return String(value).replace(/[^0-9.,\- ]/g, '')
}
const cleanCoordinate = (value: string): string => filterNumbersAndDots(value).replace(/,/g, '.').replace(/\s/g, '')

const parseCoord = (value: string) => (value.trim() === '' ? NaN : Number(cleanCoordinate(value)))
const validLatLng = (): [number, number] | null => {
  const lat = parseCoord(form.value.latitude)
  const lng = parseCoord(form.value.longitude)
  if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) return null
  return [lat, lng]
}
const hasPosition = computed(() => validLatLng() !== null)

// --- Mini-carte ---
const mapRef = ref<HTMLElement>()
let map: L.Map | null = null
let marker: L.Marker | null = null
let resizeObserver: ResizeObserver | undefined
// Position venue de la carte elle-même : les champs changent, mais la vue ne doit pas sauter.
let movedFromMap = false

const markerIcon = L.divIcon({
  html: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" style="width:38px;height:38px;fill:rgb(var(--v-theme-pmForest));filter:drop-shadow(0 2px 4px rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)));"><path d="${mdiMapMarker}"></path></svg>`,
  iconSize: [38, 38],
  iconAnchor: [19, 38],
  className: ''
})

const round6 = (value: number) => String(Math.round(value * 1e6) / 1e6)

const placeMarker = (lat: number, lng: number, pan: boolean) => {
  if (!map) return
  if (marker) marker.setLatLng([lat, lng])
  else {
    marker = L.marker([lat, lng], { icon: markerIcon, draggable: true }).addTo(map)
    marker.on('dragend', () => {
      const pos = marker!.getLatLng()
      setPositionFromMap(pos.lat, pos.lng)
    })
  }
  if (pan) map.setView([lat, lng], Math.max(map.getZoom(), 15))
}

const setPositionFromMap = (lat: number, lng: number) => {
  movedFromMap = true
  form.value.latitude = round6(lat)
  form.value.longitude = round6(L.Util.wrapNum(lng, [-180, 180], true))
  errors.value.latitude = ''
  errors.value.longitude = ''
  placeMarker(lat, lng, false)
}

const onCoordInput = (field: 'latitude' | 'longitude', value: string | number | null) => {
  form.value[field] = filterNumbersAndDots(value)
  errors.value[field] = ''
}

// Saisie à la main ou lieu choisi dans la recherche : le repère suit dès que les deux valeurs sont
// valides.
let coordTimer: ReturnType<typeof setTimeout> | undefined
watch(
  () => [form.value.latitude, form.value.longitude],
  () => {
    clearTimeout(coordTimer)
    if (movedFromMap) {
      movedFromMap = false
      return
    }
    coordTimer = setTimeout(() => {
      const pos = validLatLng()
      if (pos) placeMarker(pos[0], pos[1], true)
    }, 300)
  }
)

const initMap = async () => {
  await nextTick()
  if (!mapRef.value) return
  const start = validLatLng()
  // Sans position : la France entière.
  map = L.map(mapRef.value, { zoomControl: true, attributionControl: false, worldCopyJump: true }).setView(
    start ?? [46.6, 2.4],
    start ? 15 : 5
  )
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map)
  if (start) placeMarker(start[0], start[1], false)
  map.on('click', (e: L.LeafletMouseEvent) => setPositionFromMap(e.latlng.lat, e.latlng.lng))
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

onMounted(initMap)

onBeforeUnmount(() => {
  clearTimeout(coordTimer)
  resizeObserver?.disconnect()
  map?.remove()
})
</script>

<style scoped>
.adresse-fields {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* ---------- Sections ---------- */
.adresse-fields__section {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: var(--pm-radius-lg);
  border: 1px solid rgba(var(--v-border-color), 0.14);
}

.adresse-fields__section-title {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: var(--pm-text-lg);
  font-weight: 700;
}

.adresse-fields__section-icon {
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border-radius: var(--pm-radius-sm);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.adresse-fields__optional {
  margin-left: auto;
  font-size: var(--pm-text-xs);
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.adresse-fields__grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr));
  gap: 12px;
}

.adresse-fields__grid--fixed {
  grid-template-columns: 1fr 1fr;
}

.adresse-fields__label {
  margin-bottom: 8px;
  font-size: var(--pm-text-md);
  font-weight: 600;
}

/* ---------- Carte ---------- */
.adresse-fields__map-wrap {
  position: relative;
  border-radius: var(--pm-radius-lg);
  overflow: hidden;
  border: 1px solid rgba(var(--v-border-color), 0.14);
}

.adresse-fields__map-wrap--error {
  border-color: rgb(var(--v-theme-error));
}

.adresse-fields__map {
  height: 210px;
  z-index: 0;
}

.adresse-fields__map-hint {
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

/* ---------- Pastilles (types, points forts) ---------- */
.adresse-fields__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.adresse-fields__chip {
  --chip-color: rgb(var(--v-theme-primary));
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 13px 0 11px;
  border: 1px solid rgba(var(--v-border-color), 0.2);
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-surface));
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-90));
  font-size: var(--pm-text-sm);
  font-weight: 600;
  cursor: pointer;
  transition:
    background 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}

.adresse-fields__chip .v-icon {
  color: var(--chip-color);
}

.adresse-fields__chip:hover:not(:disabled) {
  border-color: var(--chip-color);
}

.adresse-fields__chip--on {
  border-color: var(--chip-color);
  background: color-mix(in srgb, var(--chip-color) 14%, transparent);
  color: var(--chip-color);
  font-weight: 700;
}

.adresse-fields__chip:disabled {
  cursor: not-allowed;
  opacity: var(--pm-alpha-60);
}

/* ---------- Avis ---------- */
.adresse-fields__notes {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(280px, 100%), 1fr));
  gap: 16px 20px;
}
</style>
