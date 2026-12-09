<template>
  <!-- Bloc « Créez vos albums » de /bienvenue : une pile de photos en vrac (chacune avec sa date) ;
       elles s'envolent une à une dans l'album, où elles se rangent par date pendant que leur repère
       apparaît sur la carte de l'album. Toutes posées : le tracé du voyage se dessine entre les
       repères, puis une note du jour s'affiche. Tout s'efface et recommence. -->
  <div
    ref="rootRef"
    class="alb-anim"
    :class="{ 'alb-anim--phone': mobile, 'alb-anim--leaving': leaving }"
    aria-hidden="true"
  >
    <!-- Pile de photos en vrac -->
    <div class="alb-anim__pile">
      <div
        v-for="(photo, i) in PHOTOS"
        :key="photo.date"
        class="alb-anim__loose"
        :class="{ 'alb-anim__loose--taken': taken[i] }"
        :style="{ rotate: `${photo.rot}deg`, translate: `${photo.shift[0]}cqw ${photo.shift[1]}cqw`, zIndex: i }"
        :data-loose="i"
      >
        <img :src="photo.src" alt="" />
        <span class="alb-anim__tag"><v-icon :icon="mdiMapMarker" />{{ photo.date }}</span>
      </div>
    </div>

    <!-- Album -->
    <div class="alb-anim__album">
      <div class="alb-anim__head">
        <span class="alb-anim__head-icon"><v-icon :icon="mdiBookOpenPageVariantOutline" /></span>
        <span>
          <span class="alb-anim__title">Portugal</span>
          <span class="alb-anim__sub">12 → 17 mai · {{ placedCount }} photos</span>
        </span>
      </div>
      <div class="alb-anim__map">
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" class="alb-anim__map-bg">
          <rect width="100" height="40" :fill="PALETTE.pmPaper" />
          <path d="M0 30 C 20 26 30 36 50 32 S 80 26 100 30 L100 40 L0 40 Z" :fill="PALETTE.pmWater" />
          <path d="M62 0 C 66 10 80 12 100 10 L100 0 Z" :fill="PALETTE.pmMint" />
          <path d="M0 8 L100 14 M30 0 L36 40 M70 0 L64 40" :stroke="PALETTE.pmWhite" stroke-width="1.6" fill="none" />
          <path
            :d="ROUTE"
            class="alb-anim__route"
            :class="{ 'alb-anim__route--on': route }"
            pathLength="1"
            fill="none"
          />
        </svg>
        <span
          v-for="(pin, i) in PINS"
          :key="i"
          class="alb-anim__pin"
          :class="{ 'alb-anim__pin--on': placed[i] }"
          :style="{ left: `${pin[0]}%`, top: `${pin[1] * 2.5}%` }"
        />
      </div>
      <div class="alb-anim__grid">
        <span v-for="(photo, i) in BY_DATE" :key="photo.date" class="alb-anim__slot" :data-slot="i">
          <img v-if="placed[i]" :src="photo.src" alt="" />
          <span v-if="placed[i]" class="alb-anim__slot-date">{{ photo.date }}</span>
        </span>
      </div>
      <div class="alb-anim__note" :class="{ 'alb-anim__note--on': note }">
        <v-icon :icon="mdiNoteTextOutline" />
        <span><strong>Jour 2</strong> · Pastéis encore tièdes à Belém, puis coucher de soleil au Miradouro…</span>
      </div>
    </div>

    <LandingFlyers :flyers="flyers" />
  </div>
</template>

<script setup lang="ts">
import { mdiBookOpenPageVariantOutline, mdiMapMarker, mdiNoteTextOutline } from '@mdi/js'
import { computed, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import { landingThumb, useLandingFlyers, useLandingLoop, wait } from './landingAnim'
import LandingFlyers from './LandingFlyers.vue'
import { PALETTE } from '@/assets/styles/palette'

// Six photos, dans l'ordre des dates (= ordre des cases de l'album et des repères).
const BY_DATE = ['12 mai', '13 mai', '14 mai', '15 mai', '16 mai', '17 mai'].map((date, i) => ({
  date,
  src: landingThumb(i * 4 + 1)
}))
// La pile est en vrac : ordre d'empilement mélangé, légère rotation et décalage de chaque photo.
const PILE_ORDER = [3, 0, 5, 1, 4, 2]
const PHOTOS = PILE_ORDER.map((slot, i) => ({
  ...BY_DATE[slot]!,
  slot,
  rot: [-9, 6, -3, 11, -7, 3][i]!,
  shift: [
    [-2, 1],
    [2, -1],
    [-1, -2],
    [1.5, 2],
    [-2.5, 0],
    [0.5, 0.5]
  ][i]!
}))

// Repères sur la carte (x %, y sur 40), dans l'ordre des dates, et le tracé qui les relie.
const PINS: [number, number][] = [
  [10, 22],
  [26, 13],
  [42, 21],
  [58, 11],
  [74, 19],
  [90, 9]
]
const ROUTE = `M${PINS.map(([x, y]) => `${x} ${y}`).join(' L')}`

const { mobile } = useDisplay()
const rootRef = ref<HTMLElement>()
const { flyers, fly, clear } = useLandingFlyers(rootRef)

const taken = ref<boolean[]>([])
const placed = ref<boolean[]>([])
const route = ref(false)
const note = ref(false)
const leaving = ref(false)
const placedCount = computed(() => placed.value.filter(Boolean).length)

const reset = () => {
  clear()
  taken.value = PHOTOS.map(() => false)
  placed.value = BY_DATE.map(() => false)
  route.value = false
  note.value = false
  leaving.value = false
}

const loop = async (alive: () => boolean) => {
  reset()
  await wait(700)
  // La photo du dessus de la pile part en premier.
  for (let k = PHOTOS.length - 1; k >= 0 && alive(); k--) {
    const photo = PHOTOS[k]!
    const from = rootRef.value?.querySelector(`[data-loose="${k}"] img`)
    const to = rootRef.value?.querySelector(`[data-slot="${photo.slot}"]`)
    taken.value[k] = true
    await fly(from, to, { src: photo.src }, 650)
    if (!alive()) return
    placed.value[photo.slot] = true
    await wait(250)
  }
  if (!alive()) return
  route.value = true
  await wait(1100)
  note.value = true
  await wait(2600)
  if (!alive()) return
  leaving.value = true
  await wait(700)
}

const { restart } = useLandingLoop(rootRef, {
  loop,
  reset,
  showStatic: () => {
    reset()
    taken.value = PHOTOS.map(() => true)
    placed.value = BY_DATE.map(() => true)
    route.value = true
    note.value = true
  }
})
watch(mobile, restart)
</script>

<style scoped>
.alb-anim {
  position: relative;
  width: 100%;
  max-width: 580px;
  margin: 0 auto;
  aspect-ratio: 16 / 11;
  overflow: hidden;
  text-align: left;
  container-type: inline-size;
}

.alb-anim--phone {
  max-width: 380px;
  aspect-ratio: 1 / 1.4;
}

/* ---------- Pile ---------- */
.alb-anim__pile {
  position: absolute;
  left: 3%;
  top: 22%;
  width: 28%;
  height: 56%;
}

.alb-anim--phone .alb-anim__pile {
  left: 50%;
  top: 2%;
  width: 34%;
  height: 26%;
  translate: -50% 0;
}

.alb-anim__loose {
  position: absolute;
  inset: 0;
  margin: auto;
  width: 18cqw;
  height: fit-content;
  padding: 1cqw 1cqw 0.6cqw;
  border-radius: 0.8cqw;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-cqw);
  transition: opacity 0.2s ease;
}

.alb-anim--phone .alb-anim__loose {
  width: 26cqw;
}

.alb-anim__loose img {
  display: block;
  width: 100%;
  aspect-ratio: 1;
  object-fit: cover;
  border-radius: 0.4cqw;
}

.alb-anim__loose--taken {
  opacity: 0;
  transition: none;
}

.alb-anim__tag {
  display: flex;
  align-items: center;
  gap: 0.4cqw;
  margin-top: 0.6cqw;
  font-size: 1.5cqw;
  font-weight: 700;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
}

.alb-anim__tag .v-icon {
  width: 1em;
  height: 1em;
  font-size: 1.6cqw;
  color: rgb(var(--v-theme-primaryText));
}

.alb-anim--phone .alb-anim__tag {
  font-size: 2.4cqw;
}

.alb-anim--phone .alb-anim__tag .v-icon {
  font-size: 2.6cqw;
}

/* ---------- Album ---------- */
.alb-anim__album {
  position: absolute;
  left: 36%;
  top: 5%;
  width: 61%;
  height: 90%;
  display: flex;
  flex-direction: column;
  gap: 1.6cqw;
  padding: 2cqw;
  border-radius: 2.2cqw;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-cqw-float);
}

.alb-anim--phone .alb-anim__album {
  left: 4%;
  top: 31%;
  width: 92%;
  height: 67%;
  gap: 2.4cqw;
  padding: 3cqw;
}

.alb-anim__head {
  display: flex;
  align-items: center;
  gap: 1.4cqw;
}

.alb-anim__head > span:last-child {
  display: flex;
  flex-direction: column;
}

.alb-anim__head-icon {
  display: grid;
  place-items: center;
  width: 5cqw;
  height: 5cqw;
  border-radius: 1.4cqw;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.alb-anim__head-icon .v-icon {
  width: 1em;
  height: 1em;
  font-size: 2.8cqw;
}

.alb-anim__title {
  font-size: 2.4cqw;
  font-weight: 800;
  color: rgb(var(--v-theme-pmInk));
}

.alb-anim__sub {
  font-size: 1.5cqw;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
}

.alb-anim--phone .alb-anim__head-icon {
  width: 8cqw;
  height: 8cqw;
}

.alb-anim--phone .alb-anim__head-icon .v-icon {
  font-size: 4.6cqw;
}

.alb-anim--phone .alb-anim__title {
  font-size: 4.2cqw;
}

.alb-anim--phone .alb-anim__sub {
  font-size: 2.7cqw;
}

/* Carte de l'album */
.alb-anim__map {
  position: relative;
  flex: 0 0 26%;
  overflow: hidden;
  border-radius: 1.4cqw;
}

.alb-anim__map-bg {
  display: block;
  width: 100%;
  height: 100%;
}

.alb-anim__route {
  stroke: rgb(var(--v-theme-primary));
  stroke-width: 1.4;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-dasharray: 1;
  stroke-dashoffset: 1;
}

.alb-anim__route--on {
  stroke-dashoffset: 0;
  transition: stroke-dashoffset 1s ease-in-out;
}

.alb-anim__pin {
  position: absolute;
  width: 2.2cqw;
  height: 2.2cqw;
  border: 0.45cqw solid rgb(var(--v-theme-pmWhite));
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-shadow-cqw);
  translate: -50% -50%;
  scale: 0;
  transition: scale 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.alb-anim__pin--on {
  scale: 1;
}

.alb-anim--phone .alb-anim__pin {
  width: 3.6cqw;
  height: 3.6cqw;
  border-width: 0.7cqw;
}

/* Photos rangées par date */
.alb-anim__grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: repeat(2, 1fr);
  gap: 1cqw;
  min-height: 0;
}

.alb-anim__slot {
  position: relative;
  overflow: hidden;
  border: 0.25cqw dashed rgba(var(--v-theme-pmBlack), var(--pm-alpha-12));
  border-radius: 1cqw;
}

.alb-anim__slot:has(img) {
  border-color: transparent;
}

.alb-anim__slot img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  animation: alb-in 0.35s ease;
}

.alb-anim__slot-date {
  position: absolute;
  left: 0.6cqw;
  bottom: 0.6cqw;
  padding: 0.2cqw 0.8cqw;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
  color: rgb(var(--v-theme-pmWhite));
  font-size: 1.3cqw;
  font-weight: 700;
}

.alb-anim--phone .alb-anim__slot-date {
  font-size: 2.3cqw;
}

@keyframes alb-in {
  from {
    opacity: var(--pm-alpha-35);
    scale: 0.92;
  }
}

/* Note du jour */
.alb-anim__note {
  position: absolute;
  left: 4%;
  right: 4%;
  bottom: 3%;
  display: flex;
  align-items: center;
  gap: 1cqw;
  padding: 1.2cqw 1.6cqw;
  border-radius: 1.4cqw;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-cqw);
  font-size: 1.5cqw;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-75));
  opacity: 0;
  translate: 0 2cqw;
  transition:
    opacity 0.4s ease,
    translate 0.4s ease;
}

.alb-anim__note strong {
  color: rgb(var(--v-theme-primaryText));
}

.alb-anim__note .v-icon {
  flex-shrink: 0;
  width: 1em;
  height: 1em;
  font-size: 2.4cqw;
  color: rgb(var(--v-theme-primaryText));
}

.alb-anim__note--on {
  opacity: 1;
  translate: 0 0;
}

.alb-anim--phone .alb-anim__note {
  font-size: 2.6cqw;
}

.alb-anim--phone .alb-anim__note .v-icon {
  font-size: 4cqw;
}

/* Fin du tour : l'album se vide en fondu. */
.alb-anim--leaving .alb-anim__slot img,
.alb-anim--leaving .alb-anim__slot-date,
.alb-anim--leaving .alb-anim__pin,
.alb-anim--leaving .alb-anim__route,
.alb-anim--leaving .alb-anim__note {
  opacity: 0;
  transition: opacity 0.6s ease;
}
</style>
