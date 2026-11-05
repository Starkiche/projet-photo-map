<template>
  <!-- Bloc « Retouchez, partagez, téléchargez » de /bienvenue : une photo dans l'éditeur. Le cadre de
       recadrage se resserre, le curseur « Lumière » puis « Contraste » glissent (la photo suit), le
       filtre « Chaud » s'applique ; « Enregistré · original conservé ». Puis trois actions de partage
       apparaissent l'une après l'autre : envoyer, copier le lien, télécharger l'album. Tout
       s'efface et recommence. -->
  <div
    ref="rootRef"
    class="ret-anim"
    :class="{ 'ret-anim--phone': mobile, 'ret-anim--leaving': leaving }"
    aria-hidden="true"
  >
    <!-- Photo -->
    <div class="ret-anim__photo">
      <img
        :src="photo"
        alt=""
        :style="{
          filter: `brightness(${light}) contrast(${contrast}) saturate(${warm ? 1.25 : 1}) sepia(${warm ? 0.22 : 0})`,
          scale: cropped ? 1.18 : 1
        }"
      />
      <span class="ret-anim__crop" :class="{ 'ret-anim__crop--on': cropping, 'ret-anim__crop--tight': cropTight }">
        <span class="ret-anim__thirds" />
      </span>
      <span class="ret-anim__saved" :class="{ 'ret-anim__saved--on': saved }">
        <v-icon :icon="mdiCheckCircle" />
        Enregistré · original conservé
      </span>
    </div>

    <!-- Panneau de réglages -->
    <div class="ret-anim__panel">
      <div class="ret-anim__tool" :class="{ 'ret-anim__tool--active': step === 'crop' }">
        <v-icon :icon="mdiCrop" />
        <span>Recadrer</span>
        <span class="ret-anim__chip">4:5</span>
      </div>
      <div class="ret-anim__tool" :class="{ 'ret-anim__tool--active': step === 'light' }">
        <v-icon :icon="mdiBrightness6" />
        <span>Lumière</span>
        <span class="ret-anim__slider"><span :style="{ left: `${50 + (light - 1) * 180}%` }" /></span>
      </div>
      <div class="ret-anim__tool" :class="{ 'ret-anim__tool--active': step === 'contrast' }">
        <v-icon :icon="mdiContrastBox" />
        <span>Contraste</span>
        <span class="ret-anim__slider"><span :style="{ left: `${50 + (contrast - 1) * 180}%` }" /></span>
      </div>
      <div class="ret-anim__tool ret-anim__tool--filters" :class="{ 'ret-anim__tool--active': step === 'filter' }">
        <v-icon :icon="mdiPaletteOutline" />
        <span>Filtres</span>
        <span class="ret-anim__filters">
          <span v-for="name in ['Naturel', 'Chaud', 'N&B']" :key="name" :class="{ on: warm && name === 'Chaud' }">
            {{ name }}
          </span>
        </span>
      </div>
    </div>

    <!-- Partage -->
    <div class="ret-anim__share">
      <span v-for="(action, i) in SHARE" :key="action.label" class="ret-anim__action" :class="{ on: shared > i }">
        <span class="ret-anim__action-icon" :class="`ret-anim__action-icon--${action.key}`">
          <v-icon :icon="shared > i && action.done ? action.done : action.icon" />
        </span>
        {{ shared > i && action.doneLabel ? action.doneLabel : action.label }}
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import heroCover from '@/assets/images/welcomePage/couverture_welcome.webp'
import {
  mdiBrightness6,
  mdiCheck,
  mdiCheckCircle,
  mdiContrastBox,
  mdiCrop,
  mdiFolderZipOutline,
  mdiLinkVariant,
  mdiPaletteOutline,
  mdiSend
} from '@mdi/js'
import { ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import { useLandingLoop, wait } from './landingAnim'

const photo = heroCover

const SHARE = [
  { key: 'send', label: 'Envoyer', icon: mdiSend },
  { key: 'link', label: 'Copier le lien', icon: mdiLinkVariant, done: mdiCheck, doneLabel: 'Lien copié' },
  { key: 'zip', label: 'Album.zip', icon: mdiFolderZipOutline }
]

const { mobile } = useDisplay()
const rootRef = ref<HTMLElement>()

type IStep = '' | 'crop' | 'light' | 'contrast' | 'filter'
const step = ref<IStep>('')
const cropping = ref(false)
const cropTight = ref(false)
const cropped = ref(false)
const light = ref(1)
const contrast = ref(1)
const warm = ref(false)
const saved = ref(false)
const shared = ref(0)
const leaving = ref(false)

const reset = () => {
  step.value = ''
  cropping.value = false
  cropTight.value = false
  cropped.value = false
  light.value = 1
  contrast.value = 1
  warm.value = false
  saved.value = false
  shared.value = 0
  leaving.value = false
}

const loop = async (alive: () => boolean) => {
  reset()
  await wait(800)
  // Recadrage
  step.value = 'crop'
  cropping.value = true
  await wait(500)
  cropTight.value = true
  await wait(900)
  cropping.value = false
  cropped.value = true
  await wait(600)
  if (!alive()) return
  // Lumière, contraste
  step.value = 'light'
  light.value = 1.16
  await wait(1100)
  step.value = 'contrast'
  contrast.value = 1.12
  await wait(1000)
  if (!alive()) return
  // Filtre
  step.value = 'filter'
  await wait(400)
  warm.value = true
  await wait(1000)
  step.value = ''
  saved.value = true
  await wait(1200)
  if (!alive()) return
  // Partage
  for (let i = 1; i <= SHARE.length && alive(); i++) {
    shared.value = i
    await wait(650)
  }
  await wait(1800)
  if (!alive()) return
  leaving.value = true
  await wait(700)
}

const { restart } = useLandingLoop(rootRef, {
  loop,
  reset,
  showStatic: () => {
    reset()
    cropped.value = true
    light.value = 1.16
    contrast.value = 1.12
    warm.value = true
    saved.value = true
    shared.value = SHARE.length
  }
})
watch(mobile, restart)
</script>

<style scoped>
.ret-anim {
  position: relative;
  width: 100%;
  max-width: 580px;
  margin: 0 auto;
  aspect-ratio: 16 / 11;
  overflow: hidden;
  text-align: left;
  container-type: inline-size;
}

.ret-anim--phone {
  max-width: 380px;
  aspect-ratio: 1 / 1.35;
}

/* ---------- Photo ---------- */
.ret-anim__photo {
  position: absolute;
  left: 3%;
  top: 5%;
  width: 60%;
  height: 72%;
  overflow: hidden;
  border-radius: 2cqw;
  background: rgb(var(--v-theme-pmBlack));
  box-shadow: var(--pm-shadow-cqw-float);
  transition: opacity 0.5s ease;
}

.ret-anim--phone .ret-anim__photo {
  left: 4%;
  top: 2%;
  width: 92%;
  height: 46%;
}

.ret-anim__photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition:
    filter 0.9s ease,
    scale 0.7s ease;
}

/* Cadre de recadrage : assombrit l'extérieur, grille des tiers. */
.ret-anim__crop {
  position: absolute;
  inset: 0;
  border: 0.4cqw solid rgb(var(--v-theme-pmWhite));
  box-shadow: 0 0 0 100cqw rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  opacity: 0;
  transition:
    inset 0.8s cubic-bezier(0.65, 0, 0.35, 1),
    opacity 0.3s ease;
}

.ret-anim__crop--on {
  opacity: 1;
}

.ret-anim__crop--tight {
  inset: 9% 13%;
}

.ret-anim__thirds {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(
      90deg,
      transparent calc(33.3% - 1px),
      rgba(var(--v-theme-pmWhite), var(--pm-alpha-60)) 0,
      rgba(var(--v-theme-pmWhite), var(--pm-alpha-60)) 33.3%,
      transparent 0
    ),
    linear-gradient(
      90deg,
      transparent calc(66.6% - 1px),
      rgba(var(--v-theme-pmWhite), var(--pm-alpha-60)) 0,
      rgba(var(--v-theme-pmWhite), var(--pm-alpha-60)) 66.6%,
      transparent 0
    ),
    linear-gradient(
      transparent calc(33.3% - 1px),
      rgba(var(--v-theme-pmWhite), var(--pm-alpha-60)) 0,
      rgba(var(--v-theme-pmWhite), var(--pm-alpha-60)) 33.3%,
      transparent 0
    ),
    linear-gradient(
      transparent calc(66.6% - 1px),
      rgba(var(--v-theme-pmWhite), var(--pm-alpha-60)) 0,
      rgba(var(--v-theme-pmWhite), var(--pm-alpha-60)) 66.6%,
      transparent 0
    );
}

.ret-anim__saved {
  position: absolute;
  left: 50%;
  bottom: 3cqw;
  display: flex;
  align-items: center;
  gap: 0.8cqw;
  padding: 0.8cqw 1.8cqw;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-75));
  backdrop-filter: blur(6px);
  color: rgb(var(--v-theme-pmWhite));
  font-size: 1.6cqw;
  font-weight: 700;
  white-space: nowrap;
  opacity: 0;
  translate: -50% 1.5cqw;
  transition:
    opacity 0.35s ease,
    translate 0.35s ease;
}

.ret-anim__saved .v-icon {
  width: 1em;
  height: 1em;
  font-size: 2cqw;
  color: rgb(var(--v-theme-pmLeaf));
}

.ret-anim__saved--on {
  opacity: 1;
  translate: -50% 0;
}

.ret-anim--phone .ret-anim__saved {
  font-size: 2.8cqw;
}

.ret-anim--phone .ret-anim__saved .v-icon {
  font-size: 3.4cqw;
}

/* ---------- Panneau ---------- */
.ret-anim__panel {
  position: absolute;
  left: 66%;
  top: 5%;
  width: 31%;
  height: 72%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 1.4cqw;
  padding: 2cqw;
  border-radius: 2cqw;
  background: rgb(var(--v-theme-pmInk));
  color: rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  box-shadow: var(--pm-shadow-cqw-float);
  transition: opacity 0.5s ease;
}

.ret-anim--phone .ret-anim__panel {
  left: 4%;
  top: 50%;
  width: 92%;
  height: 34%;
  gap: 1.6cqw;
  padding: 2.6cqw 3cqw;
}

.ret-anim__tool {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: center;
  gap: 0.6cqw 1cqw;
  padding: 1cqw 1.2cqw;
  border-radius: 1.2cqw;
  font-size: 1.6cqw;
  font-weight: 600;
  transition: background 0.3s ease;
}

.ret-anim--phone .ret-anim__tool {
  grid-template-columns: auto auto 1fr;
  padding: 1.2cqw 1.8cqw;
  font-size: 2.7cqw;
}

.ret-anim__tool--active {
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-12));
  color: rgb(var(--v-theme-pmWhite));
}

.ret-anim__tool .v-icon {
  width: 1em;
  height: 1em;
  font-size: 2.1cqw;
  color: rgb(var(--v-theme-pmLeaf));
}

.ret-anim--phone .ret-anim__tool .v-icon {
  font-size: 3.4cqw;
}

.ret-anim__chip,
.ret-anim__slider,
.ret-anim__filters {
  grid-column: 1 / -1;
}

.ret-anim--phone .ret-anim__chip,
.ret-anim--phone .ret-anim__slider,
.ret-anim--phone .ret-anim__filters {
  grid-column: auto;
  justify-self: stretch;
}

.ret-anim__chip {
  justify-self: start;
  padding: 0.2cqw 1cqw;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-12));
  font-size: 1.3cqw;
}

.ret-anim--phone .ret-anim__chip {
  justify-self: end;
  font-size: 2.3cqw;
}

.ret-anim__slider {
  position: relative;
  height: 0.5cqw;
  margin: 0.8cqw 0.6cqw;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
}

.ret-anim--phone .ret-anim__slider {
  height: 0.8cqw;
}

.ret-anim__slider span {
  position: absolute;
  top: 50%;
  width: 1.8cqw;
  height: 1.8cqw;
  border-radius: 50%;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-cqw);
  translate: -50% -50%;
  transition: left 0.9s cubic-bezier(0.65, 0, 0.35, 1);
}

.ret-anim--phone .ret-anim__slider span {
  width: 3cqw;
  height: 3cqw;
}

.ret-anim__filters {
  display: flex;
  gap: 0.6cqw;
}

.ret-anim--phone .ret-anim__filters {
  justify-content: flex-end;
}

.ret-anim__filters span {
  padding: 0.3cqw 0.8cqw;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-12));
  font-size: 1.2cqw;
  transition:
    background 0.3s ease,
    color 0.3s ease;
}

.ret-anim--phone .ret-anim__filters span {
  font-size: 2.2cqw;
}

.ret-anim__filters span.on {
  background: rgb(var(--v-theme-pmOrange));
  color: rgb(var(--v-theme-pmWhite));
}

/* ---------- Partage ---------- */
.ret-anim__share {
  position: absolute;
  left: 3%;
  right: 3%;
  top: 82%;
  display: flex;
  justify-content: center;
  gap: 1.6cqw;
}

.ret-anim--phone .ret-anim__share {
  top: 87%;
  gap: 1.6cqw;
}

.ret-anim__action {
  display: inline-flex;
  align-items: center;
  gap: 1cqw;
  padding: 0.9cqw 1.8cqw 0.9cqw 0.9cqw;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-pmWhite));
  color: rgb(var(--v-theme-pmInk));
  font-size: 1.7cqw;
  font-weight: 700;
  white-space: nowrap;
  box-shadow:
    var(--pm-ring), var(--pm-shadow-cqw);
  opacity: 0;
  scale: 0.6;
  transition:
    opacity 0.3s ease,
    scale 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.ret-anim--phone .ret-anim__action {
  gap: 1.2cqw;
  padding: 1.2cqw 2.2cqw 1.2cqw 1.2cqw;
  font-size: 2.6cqw;
}

.ret-anim__action.on {
  opacity: 1;
  scale: 1;
}

.ret-anim__action-icon {
  display: grid;
  place-items: center;
  width: 3.6cqw;
  height: 3.6cqw;
  border-radius: 50%;
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
}

.ret-anim--phone .ret-anim__action-icon {
  width: 5.4cqw;
  height: 5.4cqw;
}

.ret-anim__action-icon .v-icon {
  width: 1em;
  height: 1em;
  font-size: 2cqw;
}

.ret-anim--phone .ret-anim__action-icon .v-icon {
  font-size: 3cqw;
}

.ret-anim__action-icon--link {
  background: rgb(var(--v-theme-pmSky));
}

.ret-anim__action-icon--zip {
  background: rgb(var(--v-theme-pmOrange));
}

/* Petits gestes à l'apparition : l'avion part, la flèche du zip descend. */
.ret-anim__action.on .ret-anim__action-icon--send .v-icon {
  animation: ret-send 0.7s ease 0.15s;
}

.ret-anim__action.on .ret-anim__action-icon--zip .v-icon {
  animation: ret-drop 0.7s ease 0.15s;
}

@keyframes ret-send {
  40% {
    translate: 1.4cqw -1.4cqw;
    opacity: 0;
  }
  41% {
    translate: -1.4cqw 1.4cqw;
  }
}

@keyframes ret-drop {
  40% {
    translate: 0 0.8cqw;
  }
}

.ret-anim--leaving .ret-anim__photo,
.ret-anim--leaving .ret-anim__panel,
.ret-anim--leaving .ret-anim__share {
  opacity: 0;
}

.ret-anim__share {
  transition: opacity 0.5s ease;
}
</style>
