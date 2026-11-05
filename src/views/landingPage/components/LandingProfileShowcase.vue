<template>
  <!-- Page « Votre profil, votre vitrine » (/bienvenue/profil) : un long profil d'exemple dans une
       fenêtre de navigateur. Sur ordinateur, il glisse jusqu'à la partie (`part`) de la section en
       cours de lecture à gauche ; sur mobile (`auto`), il passe tout seul d'une partie à l'autre.
       Les chiffres s'animent à l'arrivée sur les statistiques. -->
  <div ref="rootRef" class="pshow" :class="{ 'pshow--auto': auto }" aria-hidden="true">
    <div class="pshow__window">
      <div class="pshow__bar">
        <span class="pshow__dots"><i /><i /><i /></span>
        <span class="pshow__url">photomap.fr/u/camille</span>
      </div>

      <div ref="viewportRef" class="pshow__viewport">
        <div ref="pageRef" class="pshow__page" :style="{ transform: `translateY(${-offset}px)` }">
          <!-- Histoire -->
          <section data-part="histoire" class="pshow__part" :class="partClass('histoire')">
            <div class="pshow__cover" :style="{ backgroundImage: `url(${coverImage})` }" />
            <div class="pshow__identity">
              <span class="pshow__avatar"><v-icon :icon="mdiAccount" /></span>
              <span class="pshow__who">
                <strong>Camille Martin</strong>
                <small>@camille · 248 abonnés · 180 abonnements</small>
              </span>
              <span class="pshow__follow">Suivre</span>
            </div>
            <p class="pshow__bio">
              Toujours un appareil autour du cou. Cafés de quartier, marchés du matin et lumières du soir, ici et
              ailleurs.
            </p>
            <div class="pshow__chips">
              <span v-for="tag in INTERESTS" :key="tag" class="pshow__chip">#{{ tag }}</span>
            </div>
            <div class="pshow__heading"><v-icon :icon="mdiImageMultipleOutline" />Albums préférés</div>
            <div class="pshow__albums">
              <span v-for="album in ALBUMS" :key="album.name" class="pshow__album">
                <img :src="album.cover" alt="" />
                <strong>{{ album.name }}</strong>
                <small>{{ album.count }} photos</small>
              </span>
            </div>
          </section>

          <!-- Vitrine -->
          <section data-part="vitrine" class="pshow__part" :class="partClass('vitrine')">
            <div class="pshow__heading"><v-icon :icon="mdiStarCircleOutline" />Vitrine</div>
            <div class="pshow__showcase">
              <span v-for="(src, i) in SHOWCASE" :key="i" class="pshow__shot">
                <img :src="src" alt="" />
              </span>
            </div>
          </section>

          <!-- Meilleures adresses -->
          <section data-part="adresses" class="pshow__part" :class="partClass('adresses')">
            <div class="pshow__heading"><v-icon :icon="mdiSilverwareForkKnife" />Meilleures adresses</div>
            <div class="pshow__places">
              <span v-for="place in PLACES" :key="place.name" class="pshow__place">
                <span class="pshow__place-icon" :style="{ background: place.color }"
                  ><v-icon :icon="place.icon"
                /></span>
                <span class="pshow__place-text">
                  <strong>{{ place.name }}</strong>
                  <small>{{ place.label }} · {{ place.city }}</small>
                </span>
                <v-icon :icon="mdiHeart" class="pshow__place-heart" />
              </span>
            </div>
          </section>

          <!-- Statistiques -->
          <section data-part="chiffres" class="pshow__part" :class="[partClass('chiffres'), { 'pshow--stats': stats }]">
            <div class="pshow__heading"><v-icon :icon="mdiChartBar" />Mes voyages en chiffres</div>
            <div class="pshow__tiles">
              <span v-for="(tile, i) in TILES" :key="tile.label" class="pshow__tile">
                <strong>{{ formatCount(counts[i] ?? 0) }}</strong>
                <small>{{ tile.label }}</small>
              </span>
            </div>

            <div class="pshow__charts">
              <div class="pshow__chart">
                <span class="pshow__chart-title">Pays les plus photographiés</span>
                <span v-for="(bar, i) in COUNTRIES" :key="bar.name" class="pshow__hbar">
                  <span class="pshow__hbar-name">{{ bar.name }}</span>
                  <span class="pshow__hbar-track">
                    <span
                      :style="{
                        width: stats ? `${(bar.value / COUNTRIES[0]!.value) * 100}%` : '0%',
                        transitionDelay: `${i * 0.08}s`
                      }"
                    />
                  </span>
                  <span class="pshow__hbar-value">{{ bar.value }}</span>
                </span>
              </div>

              <div class="pshow__chart">
                <span class="pshow__chart-title">Focales préférées</span>
                <div class="pshow__vbars">
                  <span v-for="(bar, i) in FOCALS" :key="bar.mm" class="pshow__vbar">
                    <span class="pshow__vbar-track">
                      <span
                        :style="{ height: stats ? `${bar.value}%` : '0%', transitionDelay: `${0.2 + i * 0.07}s` }"
                      />
                    </span>
                    <small>{{ bar.mm }}</small>
                  </span>
                </div>
              </div>

              <div class="pshow__chart">
                <span class="pshow__chart-title">Types d'adresses</span>
                <div class="pshow__donut-row">
                  <span class="pshow__donut" :style="{ background: donutGradient }" />
                  <span class="pshow__legend">
                    <span v-for="slice in ADDRESS_TYPES" :key="slice.label">
                      <i :style="{ background: slice.color }" />{{ slice.label }} <b>{{ slice.value }} %</b>
                    </span>
                  </span>
                </div>
              </div>

              <div class="pshow__chart">
                <span class="pshow__chart-title">Appareils</span>
                <span v-for="camera in CAMERAS" :key="camera.name" class="pshow__camera">
                  <v-icon :icon="camera.icon" />
                  <span class="pshow__camera-name">{{ camera.name }}</span>
                  <b>{{ camera.value }} %</b>
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import coverImage from '@/assets/images/welcomePage/couverture_welcome.webp'
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import { ADRESSE_TYPE } from '@/views/adressesPage/interfaces/IAdresseType'
import {
  mdiAccount,
  mdiCameraOutline,
  mdiCellphone,
  mdiChartBar,
  mdiHeart,
  mdiImageMultipleOutline,
  mdiSilverwareForkKnife,
  mdiStarCircleOutline
} from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { landingThumb } from './landingAnim'

const props = defineProps<{ part?: string; auto?: boolean }>()

const PARTS = ['histoire', 'vitrine', 'adresses', 'chiffres']

const INTERESTS = ['streetphoto', 'food', 'montagne', 'couchersdesoleil', 'cafés']
const ALBUMS = [
  { name: 'Lisbonne', count: 86, cover: landingThumb(2) },
  { name: 'Kyoto au printemps', count: 142, cover: landingThumb(9) },
  { name: 'Dolomites', count: 64, cover: landingThumb(15) }
]
const SHOWCASE = Array.from({ length: 10 }, (_, i) => landingThumb(i * 3 + 1))
const PLACES = [
  { name: 'A Brasileira', type: ADRESSE_TYPE.CAFE, city: 'Lisbonne' },
  { name: 'Trattoria da Enzo', type: ADRESSE_TYPE.RESTAURANT, city: 'Rome' },
  { name: 'Musée Ghibli', type: ADRESSE_TYPE.MUSEE, city: 'Tokyo' },
  { name: 'Praia da Adraga', type: ADRESSE_TYPE.PLAGE, city: 'Sintra' },
  { name: 'Gelateria Dondoli', type: ADRESSE_TYPE.GLACIER, city: 'San Gimignano' },
  { name: 'Park Güell', type: ADRESSE_TYPE.PARC, city: 'Barcelone' }
].map((place) => ({
  ...place,
  label: place.type as string,
  icon: getAdresseTypeConfig(place.type).icon,
  color: getAdresseTypeConfig(place.type).hexColor
}))

const TILES = [
  { label: 'pays', value: 12 },
  { label: 'albums', value: 18 },
  { label: 'photos', value: 2340 },
  { label: 'adresses', value: 46 }
]
const COUNTRIES = [
  { name: 'Portugal', value: 412 },
  { name: 'Italie', value: 318 },
  { name: 'Japon', value: 251 },
  { name: 'Espagne', value: 160 },
  { name: 'Maroc', value: 98 }
]
const FOCALS = [
  { mm: '16', value: 30 },
  { mm: '23', value: 74 },
  { mm: '35', value: 100 },
  { mm: '50', value: 62 },
  { mm: '85', value: 38 },
  { mm: '135', value: 16 }
]
const ADDRESS_TYPES = [
  { label: 'Restaurants', value: 40, type: ADRESSE_TYPE.RESTAURANT },
  { label: 'Cafés', value: 25, type: ADRESSE_TYPE.CAFE },
  { label: 'Musées', value: 20, type: ADRESSE_TYPE.MUSEE },
  { label: 'Plages', value: 15, type: ADRESSE_TYPE.PLAGE }
].map((slice) => ({ ...slice, color: getAdresseTypeConfig(slice.type).hexColor }))
const CAMERAS = [
  { name: 'Fujifilm X-T30', value: 64, icon: mdiCameraOutline },
  { name: 'iPhone 15', value: 36, icon: mdiCellphone }
]

const donutGradient = (() => {
  let from = 0
  const stops = ADDRESS_TYPES.map((slice) => {
    const stop = `${slice.color} ${from}% ${from + slice.value}%`
    from += slice.value
    return stop
  })
  return `conic-gradient(${stops.join(', ')})`
})()

const formatCount = (n: number) => n.toLocaleString('fr-FR')

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

const rootRef = ref<HTMLElement>()
const viewportRef = ref<HTMLElement>()
const pageRef = ref<HTMLElement>()

// Partie affichée : celle de la section lue (ordinateur) ou celle du tour automatique (mobile).
const autoIndex = ref(0)
const current = computed(() => (props.auto ? PARTS[autoIndex.value]! : (props.part ?? PARTS[0]!)))
const partClass = (part: string) => ({ 'pshow__part--active': current.value === part })

// Défilement : la partie affichée remonte en haut de la fenêtre (sans dépasser le bas de la page).
const offset = ref(0)
const updateOffset = () => {
  const page = pageRef.value
  const viewport = viewportRef.value
  const el = page?.querySelector<HTMLElement>(`[data-part="${current.value}"]`)
  if (!page || !viewport || !el) return
  const max = Math.max(0, page.scrollHeight - viewport.clientHeight)
  offset.value = Math.min(max, Math.max(0, el.offsetTop - 14))
}

// Statistiques : compteurs et graphiques s'animent à chaque arrivée sur la partie.
const stats = ref(reducedMotion)
const counts = ref(TILES.map((tile) => (reducedMotion ? tile.value : 0)))
let countFrame = 0
const playStats = () => {
  cancelAnimationFrame(countFrame)
  stats.value = true
  if (reducedMotion) return
  const start = performance.now()
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / 1200)
    const eased = 1 - Math.pow(1 - t, 3)
    counts.value = TILES.map((tile) => Math.round(tile.value * eased))
    if (t < 1) countFrame = requestAnimationFrame(step)
  }
  countFrame = requestAnimationFrame(step)
}
const resetStats = () => {
  if (reducedMotion) return
  cancelAnimationFrame(countFrame)
  stats.value = false
  counts.value = TILES.map(() => 0)
}

watch(current, (part) => {
  updateOffset()
  if (part === 'chiffres') setTimeout(playStats, 450)
  else resetStats()
})

// Tour automatique (mobile), seulement quand la fenêtre est à l'écran.
let timer = 0
const startAuto = () => {
  if (!props.auto || reducedMotion || timer) return
  timer = window.setInterval(() => {
    autoIndex.value = (autoIndex.value + 1) % PARTS.length
  }, 3400)
}
const stopAuto = () => {
  clearInterval(timer)
  timer = 0
}

let resizeObserver: ResizeObserver | null = null
let visibilityObserver: IntersectionObserver | null = null
onMounted(() => {
  updateOffset()
  if (current.value === 'chiffres') playStats()
  resizeObserver = new ResizeObserver(updateOffset)
  if (viewportRef.value) resizeObserver.observe(viewportRef.value)
  if (pageRef.value) resizeObserver.observe(pageRef.value)
  visibilityObserver = new IntersectionObserver(([entry]) => (entry?.isIntersecting ? startAuto() : stopAuto()), {
    threshold: 0.3
  })
  if (rootRef.value) visibilityObserver.observe(rootRef.value)
})
onBeforeUnmount(() => {
  stopAuto()
  cancelAnimationFrame(countFrame)
  resizeObserver?.disconnect()
  visibilityObserver?.disconnect()
})
</script>

<style scoped>
.pshow {
  height: 100%;
  color: rgb(var(--v-theme-pmInk));
  text-align: left;
}

.pshow--auto {
  height: 540px;
}

.pshow__window {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-pmWhite));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-lg);
}

/* ---------- Barre du navigateur ---------- */
.pshow__bar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 14px;
  border-bottom: 1px solid rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
  background: rgb(var(--v-theme-pmPaper));
}

.pshow__dots {
  display: flex;
  gap: 6px;
}

.pshow__dots i {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: rgb(var(--v-theme-pmCoral));
}

.pshow__dots i:nth-child(2) {
  background: rgb(var(--v-theme-pmYellow));
}

.pshow__dots i:nth-child(3) {
  background: rgb(var(--v-theme-pmEmerald));
}

.pshow__url {
  flex: 1;
  max-width: 320px;
  margin: 0 auto;
  padding: 4px 12px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-pmWhite));
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
  font-size: var(--pm-text-xs);
  text-align: center;
}

/* ---------- Page qui défile ---------- */
.pshow__viewport {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.pshow__page {
  padding-bottom: 20px;
  transition: transform 0.9s cubic-bezier(0.65, 0, 0.35, 1);
}

/* La partie lue est mise en avant, les autres s'estompent. */
.pshow__part {
  position: relative;
  margin: 0 14px 14px;
  padding: 16px;
  border-radius: var(--pm-radius-lg);
  opacity: var(--pm-alpha-50);
  transition:
    opacity 0.5s ease,
    box-shadow 0.5s ease;
}

.pshow__part--active {
  opacity: 1;
  box-shadow: var(--pm-ring-focus);
}

.pshow__part[data-part='histoire'] {
  margin-top: 14px;
  padding-top: 0;
  overflow: hidden;
}

.pshow__heading {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 12px;
  color: rgb(var(--v-theme-primary));
  font-size: var(--pm-text-sm);
  font-weight: 800;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.pshow__heading .v-icon {
  font-size: var(--pm-text-xl);
}

/* ---------- Histoire ---------- */
.pshow__cover {
  height: 120px;
  margin: 0 -16px;
  background-size: cover;
  background-position: center;
}

.pshow__identity {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  margin-top: -30px;
}

.pshow__avatar {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 72px;
  height: 72px;
  border: 4px solid rgb(var(--v-theme-pmWhite));
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.pshow__avatar .v-icon {
  font-size: var(--pm-text-4xl);
}

.pshow__who {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding-bottom: 4px;
}

.pshow__who strong {
  font-size: var(--pm-text-xl);
}

.pshow__who small {
  overflow: hidden;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
  font-size: var(--pm-text-xs);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.pshow__follow {
  margin-left: auto;
  margin-bottom: 6px;
  padding: 6px 16px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-sm);
  font-weight: 700;
}

.pshow__bio {
  margin: 12px 0 10px;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-75));
  font-size: var(--pm-text-md);
  line-height: 1.5;
}

.pshow__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 18px;
}

.pshow__chip {
  padding: 3px 10px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primary));
  font-size: var(--pm-text-xs);
  font-weight: 700;
}

.pshow__albums {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.pshow__album {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.pshow__album img {
  width: 100%;
  aspect-ratio: 4 / 3;
  margin-bottom: 6px;
  border-radius: var(--pm-radius-md);
  object-fit: cover;
}

.pshow__album strong {
  overflow: hidden;
  font-size: var(--pm-text-sm);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.pshow__album small {
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  font-size: var(--pm-text-xs);
}

/* ---------- Vitrine ---------- */
/* 5 colonnes : les miniatures (128 px) restent nettes. */
.pshow__showcase {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
}

.pshow__shot {
  aspect-ratio: 1;
  overflow: hidden;
  border-radius: var(--pm-radius-sm);
}

.pshow__shot img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: scale 0.6s ease;
}

.pshow__part--active .pshow__shot img {
  scale: 1.04;
}

/* ---------- Adresses ---------- */
.pshow__places {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.pshow__place {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 10px;
  border: 1px solid rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
  border-radius: var(--pm-radius-md);
}

.pshow__place-icon {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  color: rgb(var(--v-theme-pmWhite));
}

.pshow__place-icon .v-icon {
  font-size: var(--pm-text-xl);
}

.pshow__place-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.pshow__place-text strong,
.pshow__place-text small {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.pshow__place-text strong {
  font-size: var(--pm-text-md);
}

.pshow__place-text small {
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  font-size: var(--pm-text-xs);
}

.pshow__place-heart {
  flex-shrink: 0;
  margin-left: auto;
  color: rgb(var(--v-theme-pmCoral));
  font-size: var(--pm-text-lg);
}

/* ---------- Statistiques ---------- */
.pshow__tiles {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 12px;
}

.pshow__tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 10px 4px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.pshow__tile strong {
  color: rgb(var(--v-theme-primary));
  font-size: var(--pm-text-2xl);
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.pshow__tile small {
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
  font-size: var(--pm-text-xs);
}

.pshow__charts {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.pshow__chart {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  padding: 12px;
  border: 1px solid rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
  border-radius: var(--pm-radius-md);
}

.pshow__chart-title {
  margin-bottom: 2px;
  font-size: var(--pm-text-xs);
  font-weight: 800;
}

.pshow__hbar {
  display: grid;
  grid-template-columns: 58px 1fr 28px;
  align-items: center;
  gap: 6px;
  font-size: var(--pm-text-xs);
}

.pshow__hbar-name {
  overflow: hidden;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-75));
  text-overflow: ellipsis;
}

.pshow__hbar-value {
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  text-align: right;
  font-variant-numeric: tabular-nums;
}

.pshow__hbar-track,
.pshow__vbar-track {
  overflow: hidden;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
}

.pshow__hbar-track {
  height: 8px;
}

.pshow__hbar-track span,
.pshow__vbar-track span {
  display: block;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-primary));
}

.pshow__hbar-track span {
  height: 100%;
  transition: width 1s cubic-bezier(0.65, 0, 0.35, 1);
}

.pshow__vbars {
  flex: 1;
  display: flex;
  align-items: stretch;
  gap: 6px;
  min-height: 90px;
}

.pshow__vbar {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.pshow__vbar small {
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  font-size: var(--pm-text-2xs);
}

.pshow__vbar-track {
  flex: 1;
  display: flex;
  align-items: flex-end;
  width: 100%;
  max-width: 18px;
  border-radius: var(--pm-radius-sm);
}

.pshow__vbar-track span {
  width: 100%;
  border-radius: var(--pm-radius-sm);
  transition: height 0.9s cubic-bezier(0.65, 0, 0.35, 1);
}

.pshow__donut-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.pshow__donut {
  flex-shrink: 0;
  width: 74px;
  height: 74px;
  border-radius: 50%;
  mask: radial-gradient(circle, transparent 46%, rgb(var(--v-theme-pmBlack)) 47%);
  rotate: -90deg;
  scale: 0.6;
  opacity: 0;
  transition:
    rotate 1s cubic-bezier(0.65, 0, 0.35, 1) 0.3s,
    scale 1s cubic-bezier(0.65, 0, 0.35, 1) 0.3s,
    opacity 0.6s ease 0.3s;
}

.pshow--stats .pshow__donut {
  rotate: 0deg;
  scale: 1;
  opacity: 1;
}

.pshow__legend {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-75));
}

.pshow__legend span {
  display: flex;
  align-items: center;
  gap: 5px;
  white-space: nowrap;
}

.pshow__legend i {
  flex-shrink: 0;
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

.pshow__camera {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  font-size: var(--pm-text-xs);
  opacity: 0;
  translate: 0 6px;
  transition:
    opacity 0.5s ease 0.6s,
    translate 0.5s ease 0.6s;
}

.pshow--stats .pshow__camera {
  opacity: 1;
  translate: none;
}

.pshow__camera .v-icon {
  color: rgb(var(--v-theme-primary));
  font-size: var(--pm-text-xl);
}

.pshow__camera-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
}

/* ---------- Mobile ---------- */
@media (max-width: 559px) {
  .pshow--auto {
    height: 480px;
  }

  .pshow__part {
    margin: 0 8px 10px;
    padding: 12px;
  }

  .pshow__part[data-part='histoire'] {
    margin-top: 8px;
  }

  .pshow__cover {
    height: 90px;
    margin: 0 -12px;
  }

  .pshow__avatar {
    width: 58px;
    height: 58px;
  }

  .pshow__avatar .v-icon {
    font-size: var(--pm-text-3xl);
  }

  .pshow__follow {
    display: none;
  }

  .pshow__tiles {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .pshow__showcase {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .pshow__shot:nth-child(n + 10) {
    display: none;
  }

  .pshow__charts,
  .pshow__places {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .pshow__page,
  .pshow__part,
  .pshow__shot img,
  .pshow__hbar-track span,
  .pshow__vbar-track span,
  .pshow__donut,
  .pshow__camera {
    transition: none;
  }
}
</style>
