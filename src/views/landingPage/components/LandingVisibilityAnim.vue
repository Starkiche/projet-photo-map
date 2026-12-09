<template>
  <!-- Bloc « Qui voit quoi » de /bienvenue : un album public de 9 photos. Un curseur en sélectionne
       deux et les réserve aux abonnés, puis deux autres qu'il rend privées. Ensuite l'album est vu
       tour à tour par « Tout le monde », « Un abonné » et « Vous » : les photos qu'ils ne peuvent pas
       voir s'effacent. Tout repart à zéro et recommence. -->
  <div ref="rootRef" class="vis-anim" :class="{ 'vis-anim--phone': mobile }" aria-hidden="true">
    <!-- Album -->
    <div class="vis-anim__album">
      <div class="vis-anim__head">
        <span class="vis-anim__head-icon"><v-icon :icon="mdiBookOpenPageVariantOutline" /></span>
        <span class="vis-anim__head-text">
          <span class="vis-anim__title">Lisbonne</span>
          <span class="vis-anim__sub">mai 2026 · {{ seenCount }} photo{{ seenCount > 1 ? 's' : '' }}</span>
        </span>
        <span class="vis-anim__album-pill"><v-icon :icon="mdiEarth" />Public</span>
      </div>

      <!-- « Vu par » : qui regarde l'album en ce moment. -->
      <div class="vis-anim__viewer" :class="{ 'vis-anim__viewer--on': viewer !== null }">
        <v-icon :icon="mdiEyeOutline" />
        <Transition name="vis-swap" mode="out-in">
          <span :key="viewer ?? 'none'">Vu par <strong>{{ viewer ? VIEWERS[viewer].label : '' }}</strong></span>
        </Transition>
      </div>

      <div class="vis-anim__grid">
        <span
          v-for="(photo, i) in PHOTOS"
          :key="i"
          class="vis-anim__photo"
          :class="{
            'vis-anim__photo--selecting': selecting,
            'vis-anim__photo--selected': selected[i],
            'vis-anim__photo--hidden': !canSee(i)
          }"
          :data-photo="i"
        >
          <img :src="photo" alt="" />
          <span class="vis-anim__check"><v-icon :icon="mdiCheck" /></span>
          <span v-if="levels[i] !== 'public'" class="vis-anim__badge" :class="`vis-anim__badge--${levels[i]}`">
            <v-icon :icon="LEVELS[levels[i]!].icon" />
          </span>
          <span class="vis-anim__ghost"><v-icon :icon="mdiEyeOffOutline" /></span>
        </span>
      </div>

      <!-- Choix de la visibilité des photos sélectionnées -->
      <div class="vis-anim__sheet" :class="{ 'vis-anim__sheet--on': sheet }">
        <span class="vis-anim__sheet-title">Visibilité de {{ selectedCount }} photos</span>
        <span
          v-for="(level, key) in LEVELS"
          :key="key"
          class="vis-anim__option"
          :class="{ 'vis-anim__option--picked': picked === key }"
          :data-option="key"
        >
          <span class="vis-anim__option-icon" :class="`vis-anim__badge--${key}`"><v-icon :icon="level.icon" /></span>
          {{ level.label }}
        </span>
      </div>
    </div>

    <!-- Qui voit combien de photos -->
    <div class="vis-anim__panel">
      <span class="vis-anim__panel-title">Qui voit quoi ?</span>
      <span
        v-for="(item, key) in VIEWERS"
        :key="key"
        class="vis-anim__who"
        :class="{ 'vis-anim__who--active': viewer === key }"
        :data-viewer="key"
      >
        <span class="vis-anim__who-avatar" :style="{ background: item.color }"><v-icon :icon="item.icon" /></span>
        <span class="vis-anim__who-text">
          <strong>{{ item.label }}</strong>
          <small>{{ countFor(key) }} photo{{ countFor(key) > 1 ? 's' : '' }} sur {{ PHOTOS.length }}</small>
        </span>
      </span>
    </div>

    <!-- Curseur -->
    <span class="vis-anim__cursor" :class="{ 'vis-anim__cursor--on': cursor.on, 'vis-anim__cursor--tap': cursor.tap }" :style="{ left: `${cursor.x}px`, top: `${cursor.y}px` }">
      <v-icon :icon="mdiCursorDefault" />
    </span>
  </div>
</template>

<script setup lang="ts">
import {
  mdiAccount,
  mdiAccountCircle,
  mdiAccountHeart,
  mdiAccountHeartOutline,
  mdiBookOpenPageVariantOutline,
  mdiCheck,
  mdiCursorDefault,
  mdiEarth,
  mdiEyeOffOutline,
  mdiEyeOutline,
  mdiLockOutline
} from '@mdi/js'
import { computed, reactive, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import { landingThumb, useLandingLoop, wait } from './landingAnim'
import { PALETTE } from '@/assets/styles/palette'

type ILevel = 'public' | 'followers' | 'private'
type IViewer = 'everyone' | 'follower' | 'me'

// Mêmes couleurs que l'animation confidentialité (LandingPrivacyAnim) : bleu = tout le monde,
// orange = abonnés, rouge = vous.
const LEVELS: Record<ILevel, { label: string; icon: string }> = {
  public: { label: 'Public', icon: mdiEarth },
  followers: { label: 'Abonnés', icon: mdiAccountHeartOutline },
  private: { label: 'Privé', icon: mdiLockOutline }
}
const VIEWERS: Record<IViewer, { label: string; icon: string; color: string; sees: ILevel[] }> = {
  everyone: { label: 'Tout le monde', icon: mdiAccount, color: PALETTE.pmBlue, sees: ['public'] },
  follower: { label: 'Un abonné', icon: mdiAccountHeart, color: PALETTE.pmRust, sees: ['public', 'followers'] },
  me: { label: 'Vous', icon: mdiAccountCircle, color: PALETTE.pmBrick, sees: ['public', 'followers', 'private'] }
}

const PHOTOS = Array.from({ length: 9 }, (_, i) => landingThumb(i * 3 + 2))
// Deux photos réservées aux abonnés, deux gardées privées.
const TO_FOLLOWERS = [1, 5]
const TO_PRIVATE = [3, 7]

const { mobile } = useDisplay()
const rootRef = ref<HTMLElement>()

const levels = ref<ILevel[]>(PHOTOS.map(() => 'public'))
const selected = ref<boolean[]>(PHOTOS.map(() => false))
const selecting = ref(false)
const sheet = ref(false)
const picked = ref<ILevel | null>(null)
const viewer = ref<IViewer | null>(null)
const cursor = reactive({ x: 0, y: 0, on: false, tap: false })

const canSee = (i: number) => !viewer.value || VIEWERS[viewer.value].sees.includes(levels.value[i]!)
const countFor = (key: IViewer) => levels.value.filter((level) => VIEWERS[key].sees.includes(level)).length
const seenCount = computed(() => (viewer.value ? countFor(viewer.value) : PHOTOS.length))
const selectedCount = computed(() => selected.value.filter(Boolean).length)

const reset = () => {
  levels.value = PHOTOS.map(() => 'public')
  selected.value = PHOTOS.map(() => false)
  selecting.value = false
  sheet.value = false
  picked.value = null
  viewer.value = null
  cursor.on = false
  cursor.tap = false
}

// Curseur posé au centre d'un élément de l'animation (mesuré à l'écran).
const moveTo = async (selector: string, duration = 550) => {
  const root = rootRef.value
  const target = root?.querySelector(selector)
  if (!root || !target) return
  const box = root.getBoundingClientRect()
  const rect = target.getBoundingClientRect()
  cursor.on = true
  cursor.x = rect.left - box.left + rect.width / 2
  cursor.y = rect.top - box.top + rect.height / 2
  await wait(duration)
}
const tap = async () => {
  cursor.tap = true
  await wait(180)
  cursor.tap = false
  await wait(120)
}

// Sélectionne des photos et leur donne une visibilité.
const assign = async (indexes: number[], level: ILevel, alive: () => boolean) => {
  selecting.value = true
  for (const i of indexes) {
    if (!alive()) return
    await moveTo(`[data-photo="${i}"]`)
    await tap()
    selected.value[i] = true
    await wait(250)
  }
  if (!alive()) return
  sheet.value = true
  await wait(500)
  await moveTo(`[data-option="${level}"]`)
  await tap()
  picked.value = level
  await wait(350)
  for (const i of indexes) levels.value[i] = level
  await wait(400)
  sheet.value = false
  picked.value = null
  selected.value = PHOTOS.map(() => false)
  selecting.value = false
  await wait(600)
}

const show = async (key: IViewer, alive: () => boolean) => {
  if (!alive()) return
  await moveTo(`[data-viewer="${key}"]`)
  await tap()
  viewer.value = key
  await wait(2200)
}

const loop = async (alive: () => boolean) => {
  reset()
  await wait(900)
  await assign(TO_FOLLOWERS, 'followers', alive)
  await assign(TO_PRIVATE, 'private', alive)
  await show('everyone', alive)
  await show('follower', alive)
  await show('me', alive)
  if (!alive()) return
  cursor.on = false
  await wait(1200)
}

const { restart } = useLandingLoop(rootRef, {
  loop,
  reset,
  showStatic: () => {
    reset()
    for (const i of TO_FOLLOWERS) levels.value[i] = 'followers'
    for (const i of TO_PRIVATE) levels.value[i] = 'private'
    viewer.value = 'follower'
  }
})
watch(mobile, restart)
</script>

<style scoped>
.vis-anim {
  position: relative;
  width: 100%;
  max-width: 580px;
  margin: 0 auto;
  aspect-ratio: 16 / 11;
  text-align: left;
  container-type: inline-size;
}

.vis-anim--phone {
  max-width: 380px;
  aspect-ratio: 1 / 1.45;
}

/* ---------- Album ---------- */
.vis-anim__album {
  position: absolute;
  left: 2%;
  top: 4%;
  width: 62%;
  height: 92%;
  display: flex;
  flex-direction: column;
  gap: 1.6cqw;
  padding: 2.2cqw;
  overflow: hidden;
  border-radius: 2.2cqw;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-cqw-float);
}

.vis-anim--phone .vis-anim__album {
  left: 3%;
  top: 2%;
  width: 94%;
  height: 66%;
  gap: 2.4cqw;
  padding: 3.4cqw;
}

.vis-anim__head {
  display: flex;
  align-items: center;
  gap: 1.4cqw;
}

.vis-anim__head-icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 5cqw;
  height: 5cqw;
  border-radius: 1.4cqw;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.vis-anim__head-text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.vis-anim__title {
  font-size: 2.4cqw;
  font-weight: 800;
  color: rgb(var(--v-theme-pmInk));
}

.vis-anim__sub {
  font-size: 1.5cqw;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
}

.vis-anim__album-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.5cqw;
  padding: 0.5cqw 1.2cqw;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmBlue), var(--pm-alpha-12));
  color: rgb(var(--v-theme-pmBlue));
  font-size: 1.4cqw;
  font-weight: 800;
}

.vis-anim .v-icon {
  width: 1em;
  height: 1em;
}

.vis-anim__head-icon .v-icon {
  font-size: 2.8cqw;
}

.vis-anim__album-pill .v-icon {
  font-size: 1.7cqw;
}

.vis-anim--phone .vis-anim__head-icon {
  width: 8cqw;
  height: 8cqw;
}

.vis-anim--phone .vis-anim__head-icon .v-icon {
  font-size: 4.6cqw;
}

.vis-anim--phone .vis-anim__title {
  font-size: 4.2cqw;
}

.vis-anim--phone .vis-anim__sub,
.vis-anim--phone .vis-anim__album-pill {
  font-size: 2.6cqw;
}

.vis-anim--phone .vis-anim__album-pill .v-icon {
  font-size: 3cqw;
}

/* « Vu par » */
.vis-anim__viewer {
  display: flex;
  align-items: center;
  gap: 0.8cqw;
  height: 3.4cqw;
  padding: 0 1.2cqw;
  border-radius: 1cqw;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-4));
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  font-size: 1.5cqw;
  opacity: var(--pm-alpha-50);
  transition: opacity 0.3s ease;
}

.vis-anim__viewer--on {
  opacity: 1;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-75));
}

.vis-anim__viewer strong {
  color: rgb(var(--v-theme-primaryText));
}

.vis-anim__viewer .v-icon {
  font-size: 1.8cqw;
}

.vis-anim--phone .vis-anim__viewer {
  height: 5.4cqw;
  font-size: 2.6cqw;
}

.vis-anim--phone .vis-anim__viewer .v-icon {
  font-size: 3cqw;
}

.vis-swap-enter-active,
.vis-swap-leave-active {
  transition:
    opacity 0.2s ease,
    translate 0.2s ease;
}

.vis-swap-enter-from {
  opacity: 0;
  translate: 0 0.8cqw;
}

.vis-swap-leave-to {
  opacity: 0;
  translate: 0 -0.8cqw;
}

/* Photos */
.vis-anim__grid {
  flex: 1;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  grid-template-rows: repeat(3, 1fr);
  gap: 1cqw;
  min-height: 0;
}

.vis-anim__photo {
  position: relative;
  overflow: hidden;
  border-radius: 1cqw;
  background: rgb(var(--v-theme-pmMist));
  transition:
    scale 0.3s ease,
    box-shadow 0.2s ease;
}

.vis-anim__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition:
    opacity 0.45s ease,
    filter 0.45s ease;
}

.vis-anim__photo--selected {
  scale: 0.9;
  box-shadow: var(--pm-ring-focus);
}

/* Cercle de sélection */
.vis-anim__check {
  position: absolute;
  top: 0.6cqw;
  left: 0.6cqw;
  display: grid;
  place-items: center;
  width: 2.6cqw;
  height: 2.6cqw;
  border: 0.3cqw solid rgb(var(--v-theme-pmWhite));
  border-radius: 50%;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-25));
  color: transparent;
  opacity: 0;
  transition:
    opacity 0.2s ease,
    background 0.2s ease;
}

.vis-anim__check .v-icon {
  font-size: 1.8cqw;
}

.vis-anim__photo--selecting .vis-anim__check {
  opacity: 1;
}

.vis-anim__photo--selected .vis-anim__check {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

/* Pastille de visibilité (abonnés / privé) */
.vis-anim__badge {
  position: absolute;
  right: 0.6cqw;
  bottom: 0.6cqw;
  display: grid;
  place-items: center;
  width: 3cqw;
  height: 3cqw;
  border-radius: 50%;
  color: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-cqw);
  animation: vis-pop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.vis-anim__badge .v-icon {
  font-size: 1.8cqw;
}

.vis-anim__badge--public {
  background: rgb(var(--v-theme-pmBlue));
}

.vis-anim__badge--followers {
  background: rgb(var(--v-theme-pmRust));
}

.vis-anim__badge--private {
  background: rgb(var(--v-theme-pmBrick));
}

@keyframes vis-pop {
  from {
    scale: 0;
  }
}

/* Photo que la personne qui regarde ne peut pas voir : effacée. */
.vis-anim__ghost {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  border: 0.25cqw dashed rgba(var(--v-theme-pmBlack), var(--pm-alpha-18));
  border-radius: inherit;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-35));
  opacity: 0;
  transition: opacity 0.45s ease;
}

.vis-anim__ghost .v-icon {
  font-size: 3cqw;
}

.vis-anim__photo--hidden {
  background: rgb(var(--v-theme-pmPaper));
}

.vis-anim__photo--hidden img,
.vis-anim__photo--hidden .vis-anim__badge {
  opacity: 0;
  filter: blur(4px) grayscale(1);
}

.vis-anim__photo--hidden .vis-anim__ghost {
  opacity: 1;
}

.vis-anim--phone .vis-anim__check {
  width: 4.4cqw;
  height: 4.4cqw;
}

.vis-anim--phone .vis-anim__check .v-icon,
.vis-anim--phone .vis-anim__badge .v-icon {
  font-size: 3cqw;
}

.vis-anim--phone .vis-anim__badge {
  width: 5cqw;
  height: 5cqw;
}

.vis-anim--phone .vis-anim__ghost .v-icon {
  font-size: 5cqw;
}

/* Choix de la visibilité */
.vis-anim__sheet {
  position: absolute;
  left: 3%;
  right: 3%;
  bottom: 3%;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1cqw;
  padding: 1.4cqw 1.6cqw;
  border-radius: 1.6cqw;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-cqw);
  opacity: 0;
  translate: 0 4cqw;
  transition:
    opacity 0.3s ease,
    translate 0.3s ease;
}

.vis-anim__sheet--on {
  opacity: 1;
  translate: 0 0;
}

.vis-anim__sheet-title {
  flex-basis: 100%;
  font-size: 1.5cqw;
  font-weight: 800;
  color: rgb(var(--v-theme-pmInk));
}

.vis-anim__option {
  display: inline-flex;
  flex: 1;
  align-items: center;
  gap: 0.7cqw;
  padding: 0.8cqw 1cqw;
  border-radius: 1cqw;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-4));
  font-size: 1.45cqw;
  font-weight: 700;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-75));
  transition:
    background 0.2s ease,
    color 0.2s ease;
}

.vis-anim__option--picked {
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.vis-anim__option-icon {
  display: grid;
  place-items: center;
  width: 2.4cqw;
  height: 2.4cqw;
  border-radius: 50%;
  color: rgb(var(--v-theme-pmWhite));
}

.vis-anim__option-icon .v-icon {
  font-size: 1.5cqw;
}

.vis-anim--phone .vis-anim__sheet-title,
.vis-anim--phone .vis-anim__option {
  font-size: 2.6cqw;
}

.vis-anim--phone .vis-anim__option-icon {
  width: 4cqw;
  height: 4cqw;
}

.vis-anim--phone .vis-anim__option-icon .v-icon {
  font-size: 2.6cqw;
}

/* ---------- Qui voit quoi ---------- */
.vis-anim__panel {
  position: absolute;
  right: 2%;
  top: 14%;
  width: 32%;
  display: flex;
  flex-direction: column;
  gap: 1.4cqw;
  padding: 2cqw;
  border-radius: 2.2cqw;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-cqw-float);
}

.vis-anim--phone .vis-anim__panel {
  left: 3%;
  right: 3%;
  top: auto;
  bottom: 2%;
  width: auto;
  flex-direction: row;
  flex-wrap: wrap;
  gap: 1.6cqw;
  padding: 2.6cqw;
}

.vis-anim__panel-title {
  font-size: 1.7cqw;
  font-weight: 800;
  color: rgb(var(--v-theme-pmInk));
}

.vis-anim--phone .vis-anim__panel-title {
  flex-basis: 100%;
  font-size: 3cqw;
}

.vis-anim__who {
  display: flex;
  align-items: center;
  gap: 1cqw;
  padding: 1cqw;
  border-radius: 1.4cqw;
  transition:
    background 0.25s ease,
    box-shadow 0.25s ease;
}

.vis-anim--phone .vis-anim__who {
  flex: 1;
  flex-direction: column;
  gap: 1cqw;
  padding: 1.4cqw 0.6cqw;
  text-align: center;
}

.vis-anim__who--active {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
  box-shadow: var(--pm-ring-focus);
}

.vis-anim__who-avatar {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 4.4cqw;
  height: 4.4cqw;
  border-radius: 50%;
  color: rgb(var(--v-theme-pmWhite));
}

.vis-anim__who-avatar .v-icon {
  font-size: 2.8cqw;
}

.vis-anim--phone .vis-anim__who-avatar {
  width: 7.4cqw;
  height: 7.4cqw;
}

.vis-anim--phone .vis-anim__who-avatar .v-icon {
  font-size: 4.6cqw;
}

.vis-anim__who-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.vis-anim__who-text strong {
  font-size: 1.6cqw;
  color: rgb(var(--v-theme-pmInk));
}

.vis-anim__who-text small {
  font-size: 1.35cqw;
  color: rgba(var(--v-theme-pmBlack), var(--pm-alpha-60));
}

.vis-anim--phone .vis-anim__who-text strong {
  font-size: 2.7cqw;
}

.vis-anim--phone .vis-anim__who-text small {
  font-size: 2.3cqw;
}

/* ---------- Curseur ---------- */
.vis-anim__cursor {
  position: absolute;
  z-index: 3;
  color: rgb(var(--v-theme-pmInk));
  filter: drop-shadow(0 0.3cqw 0.6cqw rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)));
  opacity: 0;
  pointer-events: none;
  transition:
    left 0.5s cubic-bezier(0.4, 0, 0.2, 1),
    top 0.5s cubic-bezier(0.4, 0, 0.2, 1),
    opacity 0.3s ease,
    scale 0.15s ease;
}

.vis-anim__cursor .v-icon {
  font-size: 3.6cqw;
}

.vis-anim--phone .vis-anim__cursor .v-icon {
  font-size: 6cqw;
}

.vis-anim__cursor--on {
  opacity: 1;
}

.vis-anim__cursor--tap {
  scale: 0.8;
}
</style>
