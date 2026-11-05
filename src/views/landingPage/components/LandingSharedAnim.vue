<template>
  <!-- Bloc « Un album, toute la bande » de /bienvenue : un album partagé au centre, trois membres
       autour (couleurs de l'animation confidentialité). Chacun y envoie ses photos, qui se rangent
       dans le même album avec la pastille de leur auteur. Puis le filtre par membre passe de l'un à
       l'autre : seules ses photos restent allumées. Tout s'efface et recommence. -->
  <div
    ref="rootRef"
    class="sh-anim"
    :class="{ 'sh-anim--phone': mobile, 'sh-anim--leaving': leaving }"
    aria-hidden="true"
  >
    <!-- Album -->
    <div class="sh-anim__album">
      <div class="sh-anim__head">
        <span class="sh-anim__head-text">
          <strong>Road-trip en Écosse</strong>
          <small>{{ filled.filter(Boolean).length }} photos · 3 membres</small>
        </span>
        <span class="sh-anim__members">
          <span
            v-for="(person, p) in PEOPLE"
            :key="person.name"
            :style="{ background: person.color }"
            :class="{ 'sh-anim__member--off': isOff(p) }"
          />
        </span>
      </div>
      <!-- Filtre par membre -->
      <div class="sh-anim__filters">
        <span class="sh-anim__filter" :class="{ 'sh-anim__filter--on': focus === -1 }">Tous</span>
        <span
          v-for="(person, p) in PEOPLE"
          :key="person.name"
          class="sh-anim__filter"
          :class="{ 'sh-anim__filter--on': focus === p }"
          :style="{ '--color': person.color }"
        >
          <span class="sh-anim__dot" />
          {{ person.name }}
        </span>
      </div>
      <div class="sh-anim__grid">
        <span
          v-for="(shot, i) in SHOTS"
          :key="i"
          class="sh-anim__slot"
          :class="{ 'sh-anim__slot--off': filled[i] && isOff(shot.by) }"
          :data-slot="i"
        >
          <template v-if="filled[i]">
            <img :src="shot.src" alt="" />
            <span class="sh-anim__author" :style="{ background: PEOPLE[shot.by]!.color }">
              {{ PEOPLE[shot.by]!.name[0] }}
            </span>
          </template>
        </span>
      </div>
    </div>

    <!-- Membres -->
    <span
      v-for="(person, p) in PEOPLE"
      :key="person.name"
      class="sh-anim__person"
      :class="{ 'sh-anim__person--off': isOff(p) }"
      :style="{ '--color': person.color }"
      :data-person="p"
    >
      <span class="sh-anim__person-inner">
        <span class="sh-anim__avatar"><v-icon :icon="mdiAccount" /></span>
        <span class="sh-anim__name">{{ person.name }}</span>
      </span>
    </span>

    <LandingFlyers :flyers="flyers" />
  </div>
</template>

<script setup lang="ts">
import { mdiAccount } from '@mdi/js'
import { ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import { landingThumb, useLandingFlyers, useLandingLoop, wait } from './landingAnim'
import LandingFlyers from './LandingFlyers.vue'
import { PALETTE } from '@/assets/styles/palette'

// Mêmes couleurs que l'animation confidentialité (LandingPrivacyAnim).
const PEOPLE = [
  { name: 'Léa', color: PALETTE.pmRed },
  { name: 'Tom', color: PALETTE.pmOrange },
  { name: 'Inès', color: PALETTE.pmSky }
]
// Six photos, chacune envoyée par un membre (dans l'ordre d'envoi = ordre des cases).
const SHOTS = [0, 1, 2, 0, 1, 2].map((by, i) => ({ by, src: landingThumb(i * 3 + 2) }))

const { mobile } = useDisplay()
const rootRef = ref<HTMLElement>()
const { flyers, fly, clear } = useLandingFlyers(rootRef)

const filled = ref<boolean[]>([])
// Membre sélectionné dans le filtre (-1 : « Tous »).
const focus = ref(-1)
const leaving = ref(false)
const isOff = (person: number) => focus.value !== -1 && focus.value !== person

const reset = () => {
  clear()
  filled.value = SHOTS.map(() => false)
  focus.value = -1
  leaving.value = false
}

const loop = async (alive: () => boolean) => {
  reset()
  await wait(700)
  for (let i = 0; i < SHOTS.length && alive(); i++) {
    const shot = SHOTS[i]!
    const from = rootRef.value?.querySelector(`[data-person="${shot.by}"] .sh-anim__avatar`)
    const to = rootRef.value?.querySelector(`[data-slot="${i}"]`)
    await fly(from, to, { src: shot.src, round: true }, 620)
    if (!alive()) return
    filled.value[i] = true
    await wait(180)
  }
  if (!alive()) return
  await wait(500)
  for (let p = 0; p < PEOPLE.length && alive(); p++) {
    focus.value = p
    await wait(1100)
  }
  focus.value = -1
  await wait(1600)
  if (!alive()) return
  leaving.value = true
  await wait(700)
}

const { restart } = useLandingLoop(rootRef, {
  loop,
  reset,
  showStatic: () => {
    reset()
    filled.value = SHOTS.map(() => true)
  }
})
watch(mobile, restart)
</script>

<style scoped>
.sh-anim {
  position: relative;
  width: 100%;
  max-width: 580px;
  margin: 0 auto;
  aspect-ratio: 16 / 11;
  overflow: hidden;
  text-align: left;
  container-type: inline-size;
}

.sh-anim--phone {
  max-width: 380px;
  aspect-ratio: 1 / 1.2;
}

/* ---------- Album ---------- */
.sh-anim__album {
  position: absolute;
  left: 21%;
  top: 6%;
  width: 58%;
  height: 88%;
  display: flex;
  flex-direction: column;
  gap: 1.6cqw;
  padding: 2cqw;
  border-radius: 2.2cqw;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-cqw-float);
}

.sh-anim--phone .sh-anim__album {
  left: 4%;
  top: 22%;
  width: 92%;
  height: 76%;
  gap: 2.4cqw;
  padding: 3cqw;
}

.sh-anim__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sh-anim__head-text {
  display: flex;
  flex-direction: column;
}

.sh-anim__head-text strong {
  font-size: 2.4cqw;
  color: rgb(var(--v-theme-pmInk));
}

.sh-anim__head-text small {
  font-size: 1.5cqw;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
}

.sh-anim--phone .sh-anim__head-text strong {
  font-size: 4cqw;
}

.sh-anim--phone .sh-anim__head-text small {
  font-size: 2.6cqw;
}

.sh-anim__members {
  display: flex;
}

.sh-anim__members span {
  width: 3cqw;
  height: 3cqw;
  margin-left: -0.8cqw;
  border: 0.35cqw solid rgb(var(--v-theme-pmWhite));
  border-radius: 50%;
  transition: filter 0.4s ease;
}

.sh-anim--phone .sh-anim__members span {
  width: 5cqw;
  height: 5cqw;
}

.sh-anim__grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: repeat(2, 1fr);
  gap: 1cqw;
  min-height: 0;
}

.sh-anim__slot {
  position: relative;
  overflow: hidden;
  border: 0.25cqw dashed rgba(var(--v-theme-pmBlack), var(--pm-alpha-12));
  border-radius: 1.2cqw;
}

.sh-anim__slot:has(img) {
  border-color: transparent;
}

.sh-anim__slot img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  animation: sh-in 0.35s ease;
}

@keyframes sh-in {
  from {
    opacity: var(--pm-alpha-35);
    scale: 0.9;
  }
}

.sh-anim__author {
  position: absolute;
  left: 0.8cqw;
  bottom: 0.8cqw;
  display: grid;
  place-items: center;
  width: 3cqw;
  height: 3cqw;
  border: 0.3cqw solid rgb(var(--v-theme-pmWhite));
  border-radius: 50%;
  color: rgb(var(--v-theme-pmWhite));
  font-size: 1.4cqw;
  font-weight: 800;
}

.sh-anim--phone .sh-anim__author {
  width: 5cqw;
  height: 5cqw;
  font-size: 2.4cqw;
}

/* Filtre par membre (comme dans l'album) */
.sh-anim__filters {
  display: flex;
  flex-wrap: wrap;
  gap: 0.8cqw;
}

.sh-anim__filter {
  display: flex;
  align-items: center;
  gap: 0.5cqw;
  padding: 0.4cqw 1.2cqw;
  border: 0.2cqw solid rgba(var(--v-theme-pmBlack), var(--pm-alpha-12));
  border-radius: var(--pm-radius-pill);
  color: rgb(var(--v-theme-pmInk));
  font-size: 1.4cqw;
  font-weight: 700;
  transition:
    background 0.3s ease,
    color 0.3s ease,
    border-color 0.3s ease;
}

.sh-anim--phone .sh-anim__filter {
  font-size: 2.5cqw;
}

.sh-anim__filter--on {
  border-color: rgb(var(--v-theme-primary));
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.sh-anim__slot img,
.sh-anim__slot .sh-anim__author {
  transition: opacity 0.35s ease;
}

.sh-anim__slot--off img,
.sh-anim__slot--off .sh-anim__author {
  opacity: var(--pm-alpha-18);
}

.sh-anim__dot {
  width: 1.4cqw;
  height: 1.4cqw;
  border-radius: 50%;
  background: var(--color);
}

.sh-anim--phone .sh-anim__dot {
  width: 2.4cqw;
  height: 2.4cqw;
}

/* ---------- Membres ---------- */
.sh-anim__person {
  position: absolute;
  z-index: 3;
  translate: -50% -50%;
  transition: filter 0.4s ease;
}

.sh-anim__person:nth-of-type(1) {
  left: 9%;
  top: 28%;
}

.sh-anim__person:nth-of-type(2) {
  left: 9%;
  top: 72%;
}

.sh-anim__person:nth-of-type(3) {
  left: 91%;
  top: 50%;
}

.sh-anim--phone .sh-anim__person:nth-of-type(1) {
  left: 18%;
  top: 9%;
}

.sh-anim--phone .sh-anim__person:nth-of-type(2) {
  left: 50%;
  top: 9%;
}

.sh-anim--phone .sh-anim__person:nth-of-type(3) {
  left: 82%;
  top: 9%;
}

.sh-anim__person--off,
.sh-anim__member--off {
  filter: grayscale(1) opacity(0.45);
}

.sh-anim__person-inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.6cqw;
  animation: sh-bob 2.6s ease-in-out infinite alternate;
}

.sh-anim__person:nth-of-type(2) .sh-anim__person-inner {
  animation-delay: -1.3s;
}

@keyframes sh-bob {
  from {
    transform: translateY(-0.6cqw);
  }
  to {
    transform: translateY(0.6cqw);
  }
}

.sh-anim__avatar {
  display: grid;
  place-items: center;
  width: 8cqw;
  height: 8cqw;
  border: 0.5cqw solid rgb(var(--v-theme-pmWhite));
  border-radius: 50%;
  background: var(--color);
  color: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-cqw);
}

.sh-anim--phone .sh-anim__avatar {
  width: 12cqw;
  height: 12cqw;
}

.sh-anim__avatar .v-icon {
  width: 1em;
  height: 1em;
  font-size: 4.4cqw;
}

.sh-anim--phone .sh-anim__avatar .v-icon {
  font-size: 6.6cqw;
}

.sh-anim__name {
  padding: 0.2cqw 1.2cqw;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-pmWhite));
  color: var(--color);
  font-size: 1.5cqw;
  font-weight: 800;
  box-shadow: var(--pm-shadow-cqw);
}

.sh-anim--phone .sh-anim__name {
  font-size: 2.6cqw;
}

/* Fin du tour */
.sh-anim--leaving .sh-anim__slot img,
.sh-anim--leaving .sh-anim__author {
  opacity: 0;
  transition: opacity 0.6s ease;
}
</style>
