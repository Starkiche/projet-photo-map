<template>
  <!-- Bloc « Toutes vos photos » de /bienvenue : un téléphone affiche la galerie (photos groupées
       par mois) qui défile vite vers le passé, avec la bulle de date de la barre de défilement
       rapide ; arrêt en août 2023, trois photos se cochent, la barre de sélection apparaît, puis les
       trois photos s'envolent vers un album à côté. Tout s'efface et recommence. -->
  <div
    ref="rootRef"
    class="ph-anim"
    :class="{ 'ph-anim--phone': mobile, 'ph-anim--leaving': leaving }"
    aria-hidden="true"
  >
    <div class="ph-anim__device">
      <div class="ph-anim__screen">
        <span class="ph-anim__notch" />
        <!-- En-tête, remplacé par la barre de sélection -->
        <div class="ph-anim__bar">
          <span class="ph-anim__bar-title" :class="{ 'ph-anim__bar-title--hidden': selected.length }">
            Toutes mes photos
          </span>
          <span class="ph-anim__select-bar" :class="{ 'ph-anim__select-bar--on': selected.length }">
            <v-icon :icon="mdiClose" />
            <strong>{{ selected.length }} sélectionnée{{ selected.length > 1 ? 's' : '' }}</strong>
            <v-icon
              :icon="mdiImageMove"
              class="ph-anim__select-action"
              :class="{ 'ph-anim__select-action--hit': moving }"
            />
            <v-icon :icon="mdiEyeOutline" />
          </span>
        </div>
        <div class="ph-anim__viewport">
          <div
            ref="contentRef"
            class="ph-anim__content"
            :style="{ transform: `translateY(${-offset}px)`, transitionDuration: scrolling ? '1.9s' : '0s' }"
          >
            <section v-for="(month, m) in MONTHS" :key="month" class="ph-anim__month" :data-month="m">
              <span class="ph-anim__month-label">{{ month }}</span>
              <div class="ph-anim__grid">
                <span
                  v-for="k in 6"
                  :key="k"
                  class="ph-anim__tile"
                  :class="{
                    'ph-anim__tile--checked': m === TARGET_MONTH && selected.includes(k - 1),
                    'ph-anim__tile--moved': m === TARGET_MONTH && moved.includes(k - 1)
                  }"
                  :data-tile="`${m}-${k - 1}`"
                >
                  <img :src="landingThumb(m * 6 + k)" alt="" />
                  <span v-if="m === TARGET_MONTH" class="ph-anim__check"><v-icon :icon="mdiCheck" /></span>
                </span>
              </div>
            </section>
          </div>
          <!-- Barre de défilement rapide -->
          <span class="ph-anim__track" />
          <span
            class="ph-anim__handle"
            :style="{ top: `${handleTop}%`, transitionDuration: scrolling ? '1.9s' : '0s' }"
          >
            <span class="ph-anim__bubble" :class="{ 'ph-anim__bubble--on': bubble }">{{ bubbleText }}</span>
          </span>
        </div>
      </div>
    </div>

    <!-- Album de destination -->
    <div class="ph-anim__album" :class="{ 'ph-anim__album--bump': albumBump }" data-album>
      <span class="ph-anim__album-cover">
        <img :src="landingThumb(9)" alt="" />
      </span>
      <span class="ph-anim__album-text">
        <strong>Portugal 2023</strong>
        <small>{{ 24 + moved.length }} photos</small>
      </span>
      <span class="ph-anim__album-plus" :class="{ 'ph-anim__album-plus--on': moved.length }">+{{ moved.length }}</span>
    </div>

    <LandingFlyers :flyers="flyers" />
  </div>
</template>

<script setup lang="ts">
import { mdiCheck, mdiClose, mdiEyeOutline, mdiImageMove } from '@mdi/js'
import { nextTick, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import { landingThumb, useLandingFlyers, useLandingLoop, wait } from './landingAnim'
import LandingFlyers from './LandingFlyers.vue'

const MONTHS = [
  'Mai 2024',
  'Mars 2024',
  'Janvier 2024',
  'Octobre 2023',
  'Août 2023',
  'Juin 2023',
  'Avril 2023',
  'Février 2023'
]
const TARGET_MONTH = 4
const PICKS = [0, 2, 4]

const { mobile } = useDisplay()
const rootRef = ref<HTMLElement>()
const contentRef = ref<HTMLElement>()
const { flyers, fly, clear } = useLandingFlyers(rootRef)

const offset = ref(0)
const scrolling = ref(false)
const handleTop = ref(4)
const bubble = ref(false)
const bubbleText = ref(MONTHS[0]!)
const selected = ref<number[]>([])
const moved = ref<number[]>([])
const moving = ref(false)
const albumBump = ref(false)
const leaving = ref(false)

const reset = () => {
  clear()
  scrolling.value = false
  offset.value = 0
  handleTop.value = 4
  bubble.value = false
  bubbleText.value = MONTHS[0]!
  selected.value = []
  moved.value = []
  moving.value = false
  albumBump.value = false
  leaving.value = false
}

// Défile jusqu'au mois visé (mesuré dans la page), la bulle égrène les mois au passage.
const scrollToTarget = async (alive: () => boolean) => {
  const target = contentRef.value?.querySelector<HTMLElement>(`[data-month="${TARGET_MONTH}"]`)
  if (!target) return
  scrolling.value = true
  bubble.value = true
  offset.value = target.offsetTop - 4
  handleTop.value = 68
  for (let m = 1; m <= TARGET_MONTH && alive(); m++) {
    await wait(380)
    bubbleText.value = MONTHS[m]!
  }
  await wait(500)
  bubble.value = false
}

const loop = async (alive: () => boolean) => {
  reset()
  await nextTick()
  await wait(900)
  await scrollToTarget(alive)
  if (!alive()) return
  await wait(400)
  for (const pick of PICKS) {
    selected.value = [...selected.value, pick]
    await wait(450)
    if (!alive()) return
  }
  await wait(300)
  moving.value = true
  await wait(300)
  const albumEl = rootRef.value?.querySelector('[data-album] .ph-anim__album-cover')
  for (const pick of PICKS) {
    const tile = rootRef.value?.querySelector(`[data-tile="${TARGET_MONTH}-${pick}"] img`)
    moved.value = [...moved.value, pick]
    await fly(tile, albumEl, { src: landingThumb(TARGET_MONTH * 6 + pick + 1) }, 600)
    if (!alive()) return
    albumBump.value = true
    await wait(160)
    albumBump.value = false
  }
  selected.value = []
  moving.value = false
  await wait(2000)
  if (!alive()) return
  leaving.value = true
  await wait(700)
}

const { restart } = useLandingLoop(rootRef, {
  loop,
  reset,
  showStatic: () => {
    reset()
    selected.value = [...PICKS]
  }
})
watch(mobile, restart)
</script>

<style scoped>
.ph-anim {
  position: relative;
  width: 100%;
  max-width: 580px;
  margin: 0 auto;
  aspect-ratio: 16 / 12;
  overflow: hidden;
  text-align: left;
  container-type: inline-size;
}

.ph-anim--phone {
  max-width: 380px;
  aspect-ratio: 1 / 1.3;
}

/* ---------- Téléphone ---------- */
.ph-anim__device {
  position: absolute;
  left: 12%;
  top: 3%;
  width: 34%;
  aspect-ratio: 9 / 18.5;
  padding: 1cqw;
  border-radius: 5cqw;
  background: rgb(var(--v-theme-pmInk));
  box-shadow: var(--pm-shadow-cqw-float);
  transition: opacity 0.5s ease;
}

.ph-anim--phone .ph-anim__device {
  left: 6%;
  top: 3%;
  width: 54%;
  padding: 1.6cqw;
  border-radius: 8cqw;
}

.ph-anim__screen {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  border-radius: 4cqw;
  background: rgb(var(--v-theme-pmWhite));
}

.ph-anim--phone .ph-anim__screen {
  border-radius: 6.4cqw;
}

.ph-anim__notch {
  position: absolute;
  top: 0.8cqw;
  left: 50%;
  z-index: 3;
  width: 34%;
  height: 1.8cqw;
  border-radius: 1cqw;
  background: rgb(var(--v-theme-pmInk));
  translate: -50% 0;
}

.ph-anim--phone .ph-anim__notch {
  top: 1.3cqw;
  height: 2.8cqw;
}

/* En-tête / barre de sélection */
.ph-anim__bar {
  position: relative;
  flex: 0 0 auto;
  height: 9cqw;
  padding: 3.4cqw 1.6cqw 0;
  border-bottom: 1px solid rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
}

.ph-anim--phone .ph-anim__bar {
  height: 14cqw;
  padding: 5.4cqw 2.6cqw 0;
}

.ph-anim__bar-title {
  display: block;
  font-size: 2cqw;
  font-weight: 800;
  color: rgb(var(--v-theme-pmInk));
  transition: opacity 0.2s ease;
}

.ph-anim--phone .ph-anim__bar-title {
  font-size: 3.4cqw;
}

.ph-anim__bar-title--hidden {
  opacity: 0;
}

.ph-anim__select-bar {
  position: absolute;
  inset: 3cqw 1cqw 0.8cqw;
  display: flex;
  align-items: center;
  gap: 1cqw;
  padding: 0 1cqw;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  font-size: 1.5cqw;
  opacity: 0;
  translate: 0 -1cqw;
  transition:
    opacity 0.25s ease,
    translate 0.25s ease;
}

.ph-anim--phone .ph-anim__select-bar {
  inset: 4.8cqw 1.6cqw 1.2cqw;
  gap: 1.6cqw;
  padding: 0 1.6cqw;
  font-size: 2.5cqw;
}

.ph-anim__select-bar--on {
  opacity: 1;
  translate: 0 0;
}

.ph-anim__select-bar strong {
  flex: 1;
}

.ph-anim__select-bar .v-icon {
  width: 1em;
  height: 1em;
  font-size: 1.9cqw;
}

.ph-anim--phone .ph-anim__select-bar .v-icon {
  font-size: 3.2cqw;
}

.ph-anim__select-action {
  border-radius: 50%;
  transition: scale 0.2s ease;
}

.ph-anim__select-action--hit {
  scale: 1.35;
}

/* Galerie */
.ph-anim__viewport {
  position: relative;
  flex: 1;
  overflow: hidden;
}

.ph-anim__content {
  padding: 0 1.2cqw;
  transition-property: transform;
  transition-timing-function: cubic-bezier(0.65, 0, 0.35, 1);
}

.ph-anim--phone .ph-anim__content {
  padding: 0 2cqw;
}

.ph-anim__month-label {
  display: block;
  padding: 1.6cqw 0 0.8cqw;
  font-size: 1.5cqw;
  font-weight: 800;
  color: rgb(var(--v-theme-pmInk));
}

.ph-anim--phone .ph-anim__month-label {
  padding: 2.6cqw 0 1.3cqw;
  font-size: 2.6cqw;
}

.ph-anim__grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.4cqw;
}

.ph-anim__tile {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  background: rgb(var(--v-theme-pmPaper));
}

.ph-anim__tile img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition:
    scale 0.2s ease,
    opacity 0.3s ease;
}

.ph-anim__tile--checked img {
  scale: 0.84;
  border-radius: 0.8cqw;
}

.ph-anim__tile--moved img {
  opacity: var(--pm-alpha-25);
}

.ph-anim__check {
  position: absolute;
  top: 0.5cqw;
  left: 0.5cqw;
  display: grid;
  place-items: center;
  width: 2.6cqw;
  height: 2.6cqw;
  border: 0.3cqw solid rgb(var(--v-theme-pmWhite));
  border-radius: 50%;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-18));
  color: transparent;
  transition:
    background 0.2s ease,
    color 0.2s ease;
}

.ph-anim--phone .ph-anim__check {
  width: 4.2cqw;
  height: 4.2cqw;
  border-width: 0.5cqw;
}

.ph-anim__check .v-icon {
  width: 1em;
  height: 1em;
  font-size: 1.8cqw;
}

.ph-anim--phone .ph-anim__check .v-icon {
  font-size: 3cqw;
}

.ph-anim__tile--checked .ph-anim__check {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

/* Barre de défilement rapide */
.ph-anim__track {
  position: absolute;
  top: 3%;
  right: 0.6cqw;
  bottom: 3%;
  width: 0.4cqw;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
}

.ph-anim__handle {
  position: absolute;
  right: 0.2cqw;
  width: 1.2cqw;
  height: 4cqw;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-primary));
  box-shadow: var(--pm-shadow-cqw);
  transition-property: top;
  transition-timing-function: cubic-bezier(0.65, 0, 0.35, 1);
}

.ph-anim--phone .ph-anim__handle {
  width: 2cqw;
  height: 6.4cqw;
}

.ph-anim__bubble {
  position: absolute;
  top: 50%;
  right: 2.4cqw;
  padding: 0.6cqw 1.4cqw;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-pmInk));
  color: rgb(var(--v-theme-pmWhite));
  font-size: 1.5cqw;
  font-weight: 700;
  white-space: nowrap;
  opacity: 0;
  translate: 0 -50%;
  transition: opacity 0.2s ease;
}

.ph-anim--phone .ph-anim__bubble {
  right: 3.6cqw;
  padding: 1cqw 2.2cqw;
  font-size: 2.5cqw;
}

.ph-anim__bubble--on {
  opacity: 1;
}

/* ---------- Album de destination ---------- */
.ph-anim__album {
  position: absolute;
  left: 58%;
  top: 38%;
  display: flex;
  align-items: center;
  gap: 1.6cqw;
  padding: 1.4cqw 2.4cqw 1.4cqw 1.4cqw;
  border-radius: 2cqw;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-cqw-float);
  transition:
    scale 0.16s ease,
    opacity 0.5s ease;
}

.ph-anim--phone .ph-anim__album {
  left: auto;
  right: 3%;
  top: 46%;
  flex-direction: column;
  gap: 1.6cqw;
  padding: 2.4cqw;
  text-align: center;
}

.ph-anim__album--bump {
  scale: 1.06;
}

.ph-anim__album-cover {
  display: block;
  width: 9cqw;
  height: 11cqw;
  overflow: hidden;
  border-left: 0.8cqw solid color-mix(in srgb, rgb(var(--v-theme-primary)) 75%, rgb(var(--v-theme-pmBlack)));
  border-radius: 0.6cqw 1cqw 1cqw 0.6cqw;
  box-shadow: var(--pm-shadow-cqw);
}

.ph-anim--phone .ph-anim__album-cover {
  width: 18cqw;
  height: 22cqw;
}

.ph-anim__album-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.ph-anim__album-text {
  display: flex;
  flex-direction: column;
}

.ph-anim__album-text strong {
  font-size: 2.1cqw;
  color: rgb(var(--v-theme-pmInk));
}

.ph-anim__album-text small {
  font-size: 1.5cqw;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
}

.ph-anim--phone .ph-anim__album-text strong {
  font-size: 3.2cqw;
}

.ph-anim--phone .ph-anim__album-text small {
  font-size: 2.5cqw;
}

.ph-anim__album-plus {
  position: absolute;
  top: -1.4cqw;
  right: -1.4cqw;
  padding: 0.4cqw 1.2cqw;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  font-size: 1.6cqw;
  font-weight: 800;
  scale: 0;
  transition: scale 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.ph-anim--phone .ph-anim__album-plus {
  font-size: 2.8cqw;
}

.ph-anim__album-plus--on {
  scale: 1;
}

.ph-anim--leaving .ph-anim__device,
.ph-anim--leaving .ph-anim__album {
  opacity: 0;
  transition: opacity 0.6s ease;
}
</style>
