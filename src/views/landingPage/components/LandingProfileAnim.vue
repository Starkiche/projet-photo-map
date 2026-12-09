<template>
  <!-- Bloc « Votre profil, votre vitrine » de /bienvenue : un profil miniature (couverture,
       avatar, nom). Trois photos flottantes rejoignent la Vitrine, deux adresses les Meilleures
       adresses, puis les statistiques se remplissent : compteur de pays, barres des pays les plus
       photographiés, appareil. Tout s'efface et recommence. -->
  <div
    ref="rootRef"
    class="pr-anim"
    :class="{ 'pr-anim--phone': mobile, 'pr-anim--leaving': leaving }"
    aria-hidden="true"
  >
    <div class="pr-anim__card">
      <div class="pr-anim__cover" :style="{ backgroundImage: `url(${coverImage})` }" />
      <div class="pr-anim__identity">
        <span class="pr-anim__avatar"><v-icon :icon="mdiAccount" /></span>
        <span class="pr-anim__who">
          <strong>Camille</strong>
          <small>{{ countries }} pays · 18 albums</small>
        </span>
      </div>

      <div class="pr-anim__section">
        <span class="pr-anim__label"><v-icon :icon="mdiStarCircleOutline" />Vitrine</span>
        <div class="pr-anim__showcase">
          <span v-for="(src, i) in SHOWCASE" :key="i" class="pr-anim__shot" :data-shot="i">
            <img v-if="shown[i]" :src="src" alt="" />
          </span>
        </div>
      </div>

      <div class="pr-anim__section">
        <span class="pr-anim__label"><v-icon :icon="mdiSilverwareForkKnife" />Meilleures adresses</span>
        <div class="pr-anim__places">
          <span v-for="(place, i) in PLACES" :key="place.name" class="pr-anim__place" :data-place="i">
            <template v-if="pinned[i]">
              <span class="pr-anim__place-icon" :style="{ background: place.color }"
                ><v-icon :icon="place.icon"
              /></span>
              {{ place.name }}
            </template>
          </span>
        </div>
      </div>

      <div class="pr-anim__section">
        <span class="pr-anim__label"><v-icon :icon="mdiChartBar" />Statistiques</span>
        <div class="pr-anim__stats">
          <span v-for="bar in BARS" :key="bar.name" class="pr-anim__bar">
            <span class="pr-anim__bar-name">{{ bar.name }}</span>
            <span class="pr-anim__bar-track">
              <span :style="{ width: stats ? `${bar.value}%` : '0%' }" />
            </span>
          </span>
          <span class="pr-anim__camera" :class="{ on: stats }"><v-icon :icon="mdiCameraOutline" />Fujifilm X-T30</span>
        </div>
      </div>
    </div>

    <!-- Éléments flottants -->
    <span
      v-for="(src, i) in SHOWCASE"
      :key="`float-shot-${i}`"
      class="pr-anim__float pr-anim__float--shot"
      :class="{ 'pr-anim__float--gone': shown[i] || flying === `shot-${i}` }"
      :data-float-shot="i"
    >
      <img :src="src" alt="" />
    </span>
    <span
      v-for="(place, i) in PLACES"
      :key="`float-place-${i}`"
      class="pr-anim__float pr-anim__float--place"
      :class="{ 'pr-anim__float--gone': pinned[i] || flying === `place-${i}` }"
      :style="{ '--color': place.color }"
      :data-float-place="i"
    >
      <v-icon :icon="place.icon" />
    </span>

    <LandingFlyers :flyers="flyers" />
  </div>
</template>

<script setup lang="ts">
import coverImage from '@/assets/images/welcomePage/couverture_welcome.webp'
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import { ADRESSE_TYPE } from '@/views/adressesPage/interfaces/IAdresseType'
import { mdiAccount, mdiCameraOutline, mdiChartBar, mdiSilverwareForkKnife, mdiStarCircleOutline } from '@mdi/js'
import { ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import { landingThumb, useLandingFlyers, useLandingLoop, wait } from './landingAnim'
import LandingFlyers from './LandingFlyers.vue'

const SHOWCASE = [landingThumb(12), landingThumb(17), landingThumb(22)]
const PLACES = [
  { name: 'Café A Brasileira', type: ADRESSE_TYPE.CAFE },
  { name: 'Trattoria da Enzo', type: ADRESSE_TYPE.RESTAURANT }
].map((place) => ({
  ...place,
  icon: getAdresseTypeConfig(place.type).icon,
  color: getAdresseTypeConfig(place.type).hexColor
}))
const BARS = [
  { name: 'Portugal', value: 92 },
  { name: 'Italie', value: 70 },
  { name: 'Japon', value: 46 }
]
const COUNTRIES = 12

const { mobile } = useDisplay()
const rootRef = ref<HTMLElement>()
const { flyers, fly, clear } = useLandingFlyers(rootRef)

const shown = ref<boolean[]>([])
const pinned = ref<boolean[]>([])
const flying = ref('')
const stats = ref(false)
const countries = ref(0)
const leaving = ref(false)

const reset = () => {
  clear()
  shown.value = SHOWCASE.map(() => false)
  pinned.value = PLACES.map(() => false)
  flying.value = ''
  stats.value = false
  countries.value = 0
  leaving.value = false
}

const loop = async (alive: () => boolean) => {
  reset()
  await wait(700)
  for (let i = 0; i < SHOWCASE.length && alive(); i++) {
    const from = rootRef.value?.querySelector(`[data-float-shot="${i}"]`)
    const to = rootRef.value?.querySelector(`[data-shot="${i}"]`)
    flying.value = `shot-${i}`
    await fly(from, to, { src: SHOWCASE[i] }, 600)
    if (!alive()) return
    shown.value[i] = true
    await wait(150)
  }
  for (let i = 0; i < PLACES.length && alive(); i++) {
    const place = PLACES[i]!
    const from = rootRef.value?.querySelector(`[data-float-place="${i}"]`)
    const to = rootRef.value?.querySelector(`[data-place="${i}"]`)
    flying.value = `place-${i}`
    await fly(from, to, { icon: place.icon, color: place.color, round: true }, 600)
    if (!alive()) return
    pinned.value[i] = true
    await wait(150)
  }
  flying.value = ''
  if (!alive()) return
  // Statistiques : barres et compteur de pays.
  stats.value = true
  for (let n = 1; n <= COUNTRIES && alive(); n++) {
    countries.value = n
    await wait(70)
  }
  await wait(2400)
  if (!alive()) return
  leaving.value = true
  await wait(700)
}

const { restart } = useLandingLoop(rootRef, {
  loop,
  reset,
  showStatic: () => {
    reset()
    shown.value = SHOWCASE.map(() => true)
    pinned.value = PLACES.map(() => true)
    stats.value = true
    countries.value = COUNTRIES
  }
})
watch(mobile, restart)
</script>

<style scoped>
.pr-anim {
  position: relative;
  width: 100%;
  max-width: 580px;
  margin: 0 auto;
  aspect-ratio: 16 / 12;
  overflow: hidden;
  text-align: left;
  container-type: inline-size;
}

.pr-anim--phone {
  max-width: 380px;
  aspect-ratio: 1 / 1.45;
}

/* ---------- Profil ---------- */
.pr-anim__card {
  position: absolute;
  left: 20%;
  top: 50%;
  width: 60%;
  translate: 0 -50%;
  padding-bottom: 2cqw;
  display: flex;
  flex-direction: column;
  gap: 1.4cqw;
  overflow: hidden;
  border-radius: 2.2cqw;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-cqw-float);
}

.pr-anim--phone .pr-anim__card {
  left: 4%;
  top: 15%;
  width: 92%;
  translate: none;
  padding-bottom: 3cqw;
  gap: 2.2cqw;
}

.pr-anim__cover {
  flex: 0 0 auto;
  height: 11cqw;
  background-size: cover;
  background-position: center;
}

.pr-anim__identity {
  display: flex;
  align-items: flex-end;
  gap: 1.4cqw;
  margin-top: -3.4cqw;
  padding: 0 2cqw;
}

.pr-anim--phone .pr-anim__identity {
  margin-top: -5cqw;
  padding: 0 3cqw;
}

.pr-anim__avatar {
  display: grid;
  place-items: center;
  width: 8cqw;
  height: 8cqw;
  border: 0.5cqw solid rgb(var(--v-theme-pmWhite));
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.pr-anim--phone .pr-anim__avatar {
  width: 13cqw;
  height: 13cqw;
}

.pr-anim__avatar .v-icon {
  width: 1em;
  height: 1em;
  font-size: 4.6cqw;
}

.pr-anim--phone .pr-anim__avatar .v-icon {
  font-size: 7.4cqw;
}

.pr-anim__who {
  display: flex;
  flex-direction: column;
  padding-bottom: 0.4cqw;
}

.pr-anim__who strong {
  font-size: 2.3cqw;
  color: rgb(var(--v-theme-pmInk));
}

.pr-anim__who small {
  font-size: 1.5cqw;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
  font-variant-numeric: tabular-nums;
}

.pr-anim--phone .pr-anim__who strong {
  font-size: 3.8cqw;
}

.pr-anim--phone .pr-anim__who small {
  font-size: 2.6cqw;
}

.pr-anim__section {
  display: flex;
  flex-direction: column;
  gap: 0.8cqw;
  padding: 0 2cqw;
}

.pr-anim--phone .pr-anim__section {
  gap: 1.2cqw;
  padding: 0 3cqw;
}

.pr-anim__label {
  display: flex;
  align-items: center;
  gap: 0.6cqw;
  font-size: 1.5cqw;
  font-weight: 800;
  color: rgb(var(--v-theme-primaryText));
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.pr-anim--phone .pr-anim__label {
  font-size: 2.5cqw;
}

.pr-anim__label .v-icon {
  width: 1em;
  height: 1em;
  font-size: 1.9cqw;
}

.pr-anim--phone .pr-anim__label .v-icon {
  font-size: 3.2cqw;
}

/* Vitrine */
.pr-anim__showcase {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1cqw;
}

.pr-anim__shot {
  aspect-ratio: 4 / 3;
  overflow: hidden;
  border: 0.25cqw dashed rgba(var(--v-theme-pmBlack), var(--pm-alpha-12));
  border-radius: 1.2cqw;
}

.pr-anim__shot:has(img) {
  border-color: transparent;
}

.pr-anim__shot img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* Meilleures adresses */
.pr-anim__places {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 1cqw;
}

.pr-anim__place {
  display: flex;
  align-items: center;
  gap: 0.8cqw;
  min-height: 4.6cqw;
  padding: 0 1cqw;
  overflow: hidden;
  border: 0.25cqw dashed rgba(var(--v-theme-pmBlack), var(--pm-alpha-12));
  border-radius: 1.2cqw;
  font-size: 1.4cqw;
  font-weight: 700;
  color: rgb(var(--v-theme-pmInk));
  white-space: nowrap;
}

.pr-anim--phone .pr-anim__place {
  min-height: 7.6cqw;
  font-size: 2.4cqw;
}

.pr-anim__place:has(.pr-anim__place-icon) {
  border-style: solid;
  border-color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
}

.pr-anim__place-icon {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 3cqw;
  height: 3cqw;
  border-radius: 50%;
  color: rgb(var(--v-theme-pmWhite));
}

.pr-anim--phone .pr-anim__place-icon {
  width: 5cqw;
  height: 5cqw;
}

.pr-anim__place-icon .v-icon {
  width: 1em;
  height: 1em;
  font-size: 1.7cqw;
}

.pr-anim--phone .pr-anim__place-icon .v-icon {
  font-size: 2.8cqw;
}

/* Statistiques */
.pr-anim__stats {
  display: flex;
  flex-direction: column;
  gap: 0.7cqw;
}

.pr-anim__bar {
  display: grid;
  grid-template-columns: 9cqw 1fr;
  align-items: center;
  gap: 1cqw;
  font-size: 1.4cqw;
  font-weight: 600;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-75));
}

.pr-anim--phone .pr-anim__bar {
  grid-template-columns: 15cqw 1fr;
  font-size: 2.4cqw;
}

.pr-anim__bar-track {
  height: 1.2cqw;
  overflow: hidden;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
}

.pr-anim--phone .pr-anim__bar-track {
  height: 2cqw;
}

.pr-anim__bar-track span {
  display: block;
  height: 100%;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-primary));
  transition: width 1s cubic-bezier(0.65, 0, 0.35, 1);
}

.pr-anim__bar:nth-child(2) .pr-anim__bar-track span {
  transition-delay: 0.12s;
}

.pr-anim__bar:nth-child(3) .pr-anim__bar-track span {
  transition-delay: 0.24s;
}

.pr-anim__camera {
  align-self: flex-start;
  display: flex;
  align-items: center;
  gap: 0.6cqw;
  margin-top: 0.4cqw;
  padding: 0.4cqw 1.2cqw;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
  font-size: 1.4cqw;
  font-weight: 700;
  scale: 0;
  transition: scale 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) 0.5s;
}

.pr-anim--phone .pr-anim__camera {
  font-size: 2.4cqw;
}

.pr-anim__camera .v-icon {
  width: 1em;
  height: 1em;
  font-size: 1.7cqw;
}

.pr-anim--phone .pr-anim__camera .v-icon {
  font-size: 2.8cqw;
}

.pr-anim__camera.on {
  scale: 1;
}

/* ---------- Éléments flottants ---------- */
.pr-anim__float {
  position: absolute;
  z-index: 3;
  display: grid;
  place-items: center;
  overflow: hidden;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-cqw);
  translate: -50% -50%;
  animation: pr-bob 2.6s ease-in-out infinite alternate;
  transition: opacity 0.4s ease;
}

.pr-anim__float--gone {
  opacity: 0;
  transition: none;
}

.pr-anim__float--shot {
  width: 10cqw;
  aspect-ratio: 4 / 3;
  border: 0.5cqw solid rgb(var(--v-theme-pmWhite));
  border-radius: 1.2cqw;
}

.pr-anim__float--shot img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.pr-anim__float--place {
  width: 6.4cqw;
  height: 6.4cqw;
  border-radius: 50%;
  color: var(--color);
  box-shadow:
    var(--pm-ring-focus), var(--pm-shadow-cqw);
}

.pr-anim__float--place .v-icon {
  width: 1em;
  height: 1em;
  font-size: 3.4cqw;
}

/* Positions : photos à gauche, adresses à droite (téléphone : tout au-dessus). */
.pr-anim__float:nth-of-type(1) {
  left: 9%;
  top: 22%;
}

.pr-anim__float:nth-of-type(2) {
  left: 10%;
  top: 50%;
  animation-delay: -1.3s;
}

.pr-anim__float:nth-of-type(3) {
  left: 8%;
  top: 78%;
}

.pr-anim__float:nth-of-type(4) {
  left: 91%;
  top: 34%;
  animation-delay: -0.8s;
}

.pr-anim__float:nth-of-type(5) {
  left: 90%;
  top: 64%;
}

.pr-anim--phone .pr-anim__float--shot {
  width: 15cqw;
}

.pr-anim--phone .pr-anim__float--place {
  width: 10cqw;
  height: 10cqw;
}

.pr-anim--phone .pr-anim__float--place .v-icon {
  font-size: 5.4cqw;
}

.pr-anim--phone .pr-anim__float:nth-of-type(1) {
  left: 12%;
  top: 7%;
}

.pr-anim--phone .pr-anim__float:nth-of-type(2) {
  left: 31%;
  top: 6%;
}

.pr-anim--phone .pr-anim__float:nth-of-type(3) {
  left: 50%;
  top: 7%;
}

.pr-anim--phone .pr-anim__float:nth-of-type(4) {
  left: 70%;
  top: 6.5%;
}

.pr-anim--phone .pr-anim__float:nth-of-type(5) {
  left: 88%;
  top: 7%;
}

@keyframes pr-bob {
  from {
    transform: translateY(-0.6cqw) rotate(-3deg);
  }
  to {
    transform: translateY(0.6cqw) rotate(3deg);
  }
}

/* Fin du tour */
.pr-anim--leaving .pr-anim__shot img,
.pr-anim--leaving .pr-anim__place,
.pr-anim--leaving .pr-anim__bar-track span,
.pr-anim--leaving .pr-anim__camera {
  opacity: 0;
  transition: opacity 0.6s ease;
}
</style>
