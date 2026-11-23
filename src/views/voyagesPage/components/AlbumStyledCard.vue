<template>
  <!-- Cartes d'album hors « livre » (constants/albumCardStyles.ts, famille `other`) : Polaroïd,
       Carte postale, Carnet de voyage, Magazine — chacune avec son animation au survol (PC). Sur
       mobile, le 1er toucher joue l'animation, le 2e ouvre l'album (ou les boutons « Ouvrir
       l'album » du verso de la carte postale et de la page du carnet). Le bouton de réglages est
       posé par VoyageCard. -->
  <div
    ref="rootRef"
    class="styled-card"
    :class="[`styled-card--${styleKey}`, { 'styled-card--active': active }]"
    :style="cssVars"
    role="link"
    tabindex="0"
    :aria-label="`Ouvrir l'album ${voyage.title}`"
    @click="onClick"
    @keydown.enter="emit('open')"
  >
    <!-- ── Polaroïd ── -->
    <div v-if="styleKey === 'polaroid'" class="pola">
      <span class="pola__tape" />
      <div class="pola__photo">
        <img :src="imageSrc" alt="" draggable="false" decoding="async" @load="emit('image-settled')" @error="emit('image-error')" />
        <button v-if="isTouch" type="button" class="styled-card__open" tabindex="-1" @click.stop="emit('open')">
          <v-icon :icon="mdiBookOpenPageVariantOutline" size="18" />
          Ouvrir l'album
        </button>
      </div>
      <div class="pola__caption">
        <div class="pola__title">{{ voyage.title }}</div>
        <div class="pola__sub">{{ countriesLabel }} · {{ monthYear }}</div>
        <div class="pola__meta">
          <span>{{ photoCountLabel }}</span>
          <span class="styled-card__badge" :class="`styled-card__badge--${visibility.color}`" :title="visibility.label" :aria-label="visibility.label">
            <v-icon :icon="visibility.icon" size="12" />
          </span>
        </div>
      </div>
    </div>

    <!-- ── Carte postale ── -->
    <div v-else-if="styleKey === 'postcard'" class="pc">
      <div class="pc__inner">
        <div class="pc__face pc__front">
          <img class="pc__img" :src="imageSrc" alt="" draggable="false" decoding="async" @load="emit('image-settled')" @error="emit('image-error')" />
          <div class="pc__shade" />
          <div class="pc__greeting">
            <span class="pc__greeting-small">Souvenirs de</span>
            <span class="pc__greeting-title">{{ voyage.title }}</span>
          </div>
          <div class="pc__stamp">
            <img v-if="flagUrl" :src="flagUrl" alt="" class="pc__stamp-flag" />
            <span v-else class="pc__stamp-flag pc__stamp-flag--plain" />
            <span class="pc__stamp-value">{{ startYear || '—' }}</span>
          </div>
          <svg class="pc__postmark" viewBox="0 0 130 64" aria-hidden="true">
            <circle cx="96" cy="32" r="26" />
            <circle cx="96" cy="32" r="21" />
            <text x="96" y="29" text-anchor="middle">{{ shortCountry }}</text>
            <text x="96" y="41" text-anchor="middle">{{ shortDate }}</text>
            <path d="M2 18 q8 -6 16 0 t16 0 t16 0 t16 0 M2 32 q8 -6 16 0 t16 0 t16 0 t16 0 M2 46 q8 -6 16 0 t16 0 t16 0 t16 0" />
          </svg>
          <span class="pc__hint">
            <v-icon :icon="mdiRotate3dVariant" size="14" />
            {{ isTouch ? 'Toucher pour retourner' : 'Survoler pour retourner' }}
          </span>
        </div>

        <div class="pc__face pc__back" :class="{ 'pc__back--compact': compact }">
          <template v-if="!compact">
            <div class="pc__note">
              {{ voyage.resume || `Un beau voyage : ${countriesLabel}, ${voyage.locations?.slice(0, 3).join(', ') || 'et plein de souvenirs'}.` }}
            </div>
            <div class="pc__divider" />
          </template>
          <div class="pc__address">
            <span class="pc__stamp-box" />
            <div class="pc__line pc__line--title">{{ voyage.title }}</div>
            <div class="pc__line">{{ countriesLabel }}</div>
            <div class="pc__line">{{ dates }}</div>
            <div class="pc__footer">
              <span class="styled-card__badge" :class="`styled-card__badge--${visibility.color}`" :title="visibility.label" :aria-label="visibility.label">
                <v-icon :icon="visibility.icon" size="12" />
              </span>
              <button type="button" class="pc__open" @click.stop="emit('open')">
                Ouvrir l'album · {{ photoCountLabel }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ── Carnet de voyage ── -->
    <div v-else-if="styleKey === 'travelbook'" class="tb">
      <!-- Page intérieure, révélée quand la couverture s'entrouvre. -->
      <div class="tb__page">
        <div class="tb__page-content">
          <div class="tb__page-big">{{ voyage.photoCount ?? 0 }}</div>
          <div class="tb__page-small">photo{{ (voyage.photoCount ?? 0) > 1 ? 's' : '' }}</div>
          <button type="button" class="tb__open" @click.stop="emit('open')">Ouvrir l'album</button>
        </div>
      </div>
      <div class="tb__cover">
        <div class="tb__binding" />
        <div class="tb__eyebrow">Carnet de voyage</div>
        <div class="tb__title">{{ voyage.title }}</div>
        <div class="tb__medallion">
          <img :src="imageSrc" alt="" draggable="false" decoding="async" @load="emit('image-settled')" @error="emit('image-error')" />
        </div>
        <div class="tb__stamps">
          <span v-for="(country, index) in stampCountries" :key="country" class="tb__stamp" :class="`tb__stamp--${index}`">
            <span class="tb__stamp-country">{{ country }}</span>
            <span v-if="startYear" class="tb__stamp-year">{{ startYear }}</span>
          </span>
        </div>
        <div class="tb__dates">{{ dates }}</div>
      </div>
    </div>

    <!-- ── Magazine ── -->
    <div v-else class="mag">
      <img class="mag__img" :src="imageSrc" alt="" draggable="false" decoding="async" @load="emit('image-settled')" @error="emit('image-error')" />
      <div class="mag__shade" />
      <div class="mag__top">
        <div class="mag__issue">N° {{ issueNumber }} · {{ monthYear }}</div>
        <div class="mag__masthead">{{ voyage.title }}</div>
        <div class="mag__kicker">{{ countriesLabel }}</div>
      </div>
      <div class="mag__bottom">
        <div class="mag__lines">
          <div class="mag__big">{{ voyage.photoCount ?? 0 }}</div>
          <div class="mag__big-label">photo{{ (voyage.photoCount ?? 0) > 1 ? 's' : '' }} exclusives</div>
          <template v-if="!compact">
            <div v-for="loc in (voyage.locations ?? []).slice(0, 2)" :key="loc" class="mag__line">• {{ loc }}</div>
          </template>
        </div>
        <div class="mag__barcode" aria-hidden="true" />
      </div>
      <button v-if="isTouch" type="button" class="styled-card__open" tabindex="-1" @click.stop="emit('open')">
        <v-icon :icon="mdiBookOpenPageVariantOutline" size="18" />
        Ouvrir l'album
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import '@fontsource/caveat/500.css'
import '@fontsource/caveat/700.css'
import '@fontsource/bebas-neue/400.css'
import { useCountryCodes } from '@/composables/utils/useCountryCodes'
import { parsePhotoDateFlexible } from '@/helpers/Date.helper'
import { mdiBookOpenPageVariantOutline, mdiRotate3dVariant } from '@mdi/js'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { IVoyage } from '../interfaces/IVoyage'

const props = defineProps<{
  voyage: IVoyage
  styleKey: 'polaroid' | 'postcard' | 'travelbook' | 'magazine'
  imageSrc: string
  dates: string
  photoCountLabel: string
  color: string
  visibility: { icon: string; color: string; label: string }
  // Étagère sur téléphone (VoyageCard.vue) : sans lieux ni petit mot (résumé).
  compact?: boolean
}>()

const emit = defineEmits<{ open: []; 'image-settled': []; 'image-error': [] }>()

const { codeOf } = useCountryCodes()

// Écran tactile (pas de survol) : un toucher sur la carte joue l'animation (comme le survol sur PC)
// et fait apparaître le bouton « Ouvrir l'album » — seul ce bouton ouvre l'album ; un nouveau
// toucher sur la carte, ou ailleurs, la remet au repos.
const isTouch = typeof window !== 'undefined' && window.matchMedia?.('(hover: none)').matches
const active = ref(false)
const rootRef = ref<HTMLElement>()

const onPointerDownOutside = (event: PointerEvent) => {
  if (!rootRef.value?.contains(event.target as Node)) active.value = false
}
watch(active, (isActive) => {
  if (isActive) document.addEventListener('pointerdown', onPointerDownOutside)
  else document.removeEventListener('pointerdown', onPointerDownOutside)
})
onBeforeUnmount(() => document.removeEventListener('pointerdown', onPointerDownOutside))

const onClick = () => {
  if (isTouch) {
    active.value = !active.value
    return
  }
  emit('open')
}

const countriesLabel = computed(() => props.voyage.countries.join(', '))
const startYear = computed(() => /(\d{4})/.exec(props.voyage.startDate ?? '')?.[1] ?? '')

// Dates d'album en JJ-MM-AAAA : new Date() les lirait en MM-JJ (01-07 → 7 janvier).
const startDate = computed(() => parsePhotoDateFlexible(props.voyage.startDate) ?? null)
const monthYear = computed(() => startDate.value?.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }) ?? startYear.value)
const shortDate = computed(() => startDate.value?.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' }) ?? startYear.value)
const shortCountry = computed(() => (props.voyage.countries[0] ?? '').toUpperCase().slice(0, 12))
const flagUrl = computed(() => {
  const code = codeOf(props.voyage.countries[0])
  return code ? `https://flagcdn.com/w80/${code.toLowerCase()}.png` : ''
})
const stampCountries = computed(() => props.voyage.countries.slice(0, 3))
const issueNumber = computed(() => String(props.voyage.id).padStart(3, '0'))

// Inclinaison du polaroïd : fixe pour un album donné (pas de hasard à chaque affichage).
const tilt = computed(() => `${(((props.voyage.id * 47) % 9) - 4) * 0.6}deg`)

const cssVars = computed(() => ({ '--album-color': props.color, '--tilt': tilt.value }))
</script>

<style scoped>
.styled-card {
  /* Grain : petite image toute prête (un filtre SVG de bruit était recalculé pour chaque carte, coûteux au défilement). */
  --grain: url('@/assets/images/grain.png');
  --hand: 'Caveat', 'Segoe Print', 'Bradley Hand', cursive;
  position: relative;
  cursor: pointer;
  outline: none;
  -webkit-tap-highlight-color: transparent;
}

.styled-card:focus-visible {
  outline: 3px solid var(--album-color);
  outline-offset: 4px;
}

.styled-card img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
  user-select: none;
}

/* Bouton « Ouvrir l'album » posé sur la photo (mobile : polaroïd, magazine), après un toucher. */
.styled-card__open {
  position: absolute;
  left: 50%;
  top: 50%;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 10px 16px;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmInk), var(--pm-alpha-60));
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  box-shadow: var(--pm-shadow-strong);
  color: rgb(var(--v-theme-pmWhite));
  font-family: 'Montserrat Variable', sans-serif;
  font-size: var(--pm-text-md);
  font-weight: 700;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transform: translate(-50%, -50%) scale(0.85);
  transition:
    opacity 0.2s ease,
    transform 0.25s cubic-bezier(0.3, 1.4, 0.6, 1);
}

.styled-card--active .styled-card__open {
  opacity: 1;
  pointer-events: auto;
  transform: translate(-50%, -50%) scale(1);
}

.styled-card__badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px;
  border-radius: var(--pm-radius-pill);
  font-size: 0.65rem;
  font-weight: 700;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-8));
}

.styled-card__badge--success {
  color: rgb(var(--v-theme-pmGreen));
}

.styled-card__badge--warning {
  color: rgb(var(--v-theme-pmOchre));
}

.styled-card__badge--error {
  color: rgb(var(--v-theme-pmRed));
}

/* ══ Polaroïd ══ */
.pola {
  position: relative;
  padding: 12px 12px 0;
  background: rgb(var(--v-theme-pmWhite));
  box-shadow:
    var(--pm-shadow-strong);
  transform: rotate(var(--tilt));
  transition:
    transform 0.35s cubic-bezier(0.2, 0.8, 0.2, 1),
    box-shadow 0.35s ease;
}

.styled-card--active .pola,
.styled-card:focus-visible .pola {
  transform: rotate(0deg) translateY(-8px) scale(1.02);
  box-shadow:
    var(--pm-shadow-lg);
}

/* Morceau de scotch (washi) à la couleur de l'album, bords déchirés. */
.pola__tape {
  position: absolute;
  top: -13px;
  left: 50%;
  width: 104px;
  height: 28px;
  margin-left: -52px;
  z-index: 2;
  background: color-mix(in srgb, var(--album-color) 55%, rgb(var(--v-theme-pmWhite)));
  opacity: var(--pm-alpha-90);
  transform: rotate(-3deg);
  clip-path: polygon(3% 0, 97% 4%, 100% 30%, 97% 55%, 100% 80%, 96% 100%, 4% 96%, 0 72%, 3% 48%, 0 22%);
  box-shadow: var(--pm-shadow-sm);
}

.pola__photo {
  position: relative;
  aspect-ratio: 1;
  overflow: hidden;
  background: rgb(var(--v-theme-pmInk));
  box-shadow: var(--pm-ring);
}

.pola__photo img {
  filter: saturate(1.06) contrast(1.03);
}

.pola__caption {
  padding: 8px 6px 14px;
  color: rgb(var(--v-theme-pmGraphite));
}

.pola__title {
  font-family: var(--hand);
  font-size: var(--pm-text-3xl);
  font-weight: 700;
  line-height: 1.05;
  overflow-wrap: anywhere;
}

.pola__sub {
  font-family: var(--hand);
  font-size: var(--pm-text-xl);
  font-weight: 500;
  color: rgb(var(--v-theme-pmSlate));
}

.pola__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 6px;
  font-size: var(--pm-text-xs);
  font-weight: 600;
  color: rgb(var(--v-theme-pmGray));
}

/* ══ Carte postale ══ */
.pc {
  perspective: 1400px;
  aspect-ratio: 3 / 2.15;
}

.pc__inner {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 0.75s cubic-bezier(0.3, 0.7, 0.2, 1);
}

@media (hover: hover) {
  .styled-card:hover .pc__inner {
    transform: rotateY(180deg);
    transition-delay: 0.12s;
  }
}

.styled-card--active .pc__inner {
  transform: rotateY(180deg);
}

.pc__face {
  position: absolute;
  inset: 0;
  border-radius: var(--pm-radius-sm);
  overflow: hidden;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  box-shadow: var(--pm-shadow-lg);
}

.pc__front {
  border: 8px solid rgb(var(--v-theme-pmPaper));
  background: rgb(var(--v-theme-pmPaper));
}

.pc__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(var(--v-theme-pmBlack), var(--pm-alpha-60)), rgba(var(--v-theme-pmBlack), 0) 55%);
}

.pc__greeting {
  position: absolute;
  left: 12px;
  right: 80px;
  bottom: 10px;
  display: flex;
  flex-direction: column;
  color: rgb(var(--v-theme-pmWhite));
  text-shadow: 0 2px 6px rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
}

.pc__greeting-small {
  font-size: 0.65rem;
  font-weight: 800;
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.pc__greeting-title {
  font-family: var(--hand);
  font-size: var(--pm-text-4xl);
  font-weight: 700;
  line-height: 0.95;
  overflow-wrap: anywhere;
}

/* Timbre : bords dentelés (masque : contenu plein + trous dans la marge). */
.pc__stamp {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 54px;
  height: 64px;
  padding: 5px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  background: rgb(var(--v-theme-pmWhite));
  transform: rotate(4deg);
  -webkit-mask:
    linear-gradient(rgb(var(--v-theme-pmBlack)) 0 0) content-box,
    radial-gradient(circle at 50% 50%, transparent 2px, rgb(var(--v-theme-pmBlack)) 2.5px) -3.5px -3.5px / 7px 7px;
  mask:
    linear-gradient(rgb(var(--v-theme-pmBlack)) 0 0) content-box,
    radial-gradient(circle at 50% 50%, transparent 2px, rgb(var(--v-theme-pmBlack)) 2.5px) -3.5px -3.5px / 7px 7px;
  filter: drop-shadow(0 1px 2px rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)));
}

.pc__stamp-flag {
  flex: 1;
  min-height: 0;
  width: 100%;
  object-fit: cover;
}

.pc__stamp-flag--plain {
  background: var(--album-color);
}

.pc__stamp-value {
  font-size: 0.6rem;
  font-weight: 800;
  text-align: right;
  color: rgb(var(--v-theme-pmGraphite));
  line-height: 1;
}

.pc__postmark {
  position: absolute;
  top: 20px;
  right: 48px;
  width: 112px;
  height: 56px;
  fill: none;
  stroke: rgba(var(--v-theme-pmInk), var(--pm-alpha-60));
  stroke-width: 1.6;
  transform: rotate(-8deg);
  pointer-events: none;
}

.pc__postmark text {
  fill: rgba(var(--v-theme-pmInk), var(--pm-alpha-60));
  stroke: none;
  font-size: 8px;
  font-weight: 800;
  letter-spacing: 0.04em;
}

.pc__hint {
  position: absolute;
  left: 50%;
  top: 8px;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 9px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-50));
  color: rgb(var(--v-theme-pmWhite));
  font-size: 0.62rem;
  font-weight: 600;
  white-space: nowrap;
  opacity: 0;
  transition: opacity 0.2s;
}

.styled-card:hover .pc__hint {
  opacity: 0;
}

@media (hover: none) {
  .pc__hint {
    opacity: 1;
  }
}

/* Verso : papier, petit mot à gauche, adresse à droite. */
.pc__back {
  transform: rotateY(180deg);
  display: grid;
  grid-template-columns: 1.1fr auto 1fr;
  gap: 12px;
  padding: 14px;
  background: linear-gradient(rgba(var(--v-theme-pmParchment), var(--pm-alpha-90)), rgba(var(--v-theme-pmParchment), var(--pm-alpha-90))), var(--grain), rgb(var(--v-theme-pmCream));
  background-size: auto, 140px 140px, auto;
  color: rgb(var(--v-theme-pmGraphite));
}

/* Mode compact : plus de petit mot, l'adresse prend toute la largeur. */
.pc__back--compact {
  grid-template-columns: 1fr;
}

.pc__note {
  font-family: var(--hand);
  font-size: var(--pm-text-xl);
  font-weight: 500;
  line-height: 1.15;
  color: rgb(var(--v-theme-pmNavy));
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 8;
  -webkit-box-orient: vertical;
}

.pc__divider {
  width: 1px;
  background: rgba(var(--v-theme-pmBlack), var(--pm-alpha-25));
}

.pc__address {
  position: relative;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 6px;
  min-width: 0;
}

.pc__stamp-box {
  position: absolute;
  top: 0;
  right: 0;
  width: 38px;
  height: 46px;
  border: 1.5px dashed rgba(var(--v-theme-pmBlack), var(--pm-alpha-35));
}

.pc__line {
  padding-bottom: 2px;
  border-bottom: 1px solid rgba(var(--v-theme-pmBlack), var(--pm-alpha-18));
  font-size: var(--pm-text-xs);
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pc__line--title {
  font-family: var(--hand);
  font-size: var(--pm-text-2xl);
  font-weight: 700;
  color: rgb(var(--v-theme-pmNavy));
}

.pc__footer {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  margin-top: 4px;
}

.pc__open {
  width: 100%;
  padding: 7px 8px;
  border: none;
  border-radius: var(--pm-radius-sm);
  background: var(--album-color);
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-xs);
  font-weight: 700;
  cursor: pointer;
}

/* ══ Carnet de voyage ══ */
.tb {
  position: relative;
  /* Même format que la couverture Magazine (4/5), aligné sur les autres cartes de la liste. */
  aspect-ratio: 4 / 5;
  perspective: 1600px;
}

.tb__page {
  position: absolute;
  inset: 4px 0 4px 6px;
  border-radius: var(--pm-radius-xs) var(--pm-radius-md) var(--pm-radius-md) var(--pm-radius-xs);
  background:
    repeating-linear-gradient(to bottom, transparent 0 21px, rgba(var(--v-theme-pmBlue), var(--pm-alpha-18)) 21px 22px),
    rgb(var(--v-theme-pmParchment));
  box-shadow: var(--pm-shadow-strong);
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

.tb__page-content {
  width: 22%;
  padding-right: 6px;
  text-align: center;
  color: rgb(var(--v-theme-pmNavy));
  font-family: var(--hand);
}

.tb__page-big {
  font-size: var(--pm-text-4xl);
  font-weight: 700;
  line-height: 1;
}

.tb__page-small {
  font-size: var(--pm-text-lg);
  line-height: 1.1;
}

.tb__cover {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 22px 18px 16px 30px;
  border-radius: var(--pm-radius-xs) var(--pm-radius-md) var(--pm-radius-md) var(--pm-radius-xs);
  background:
    var(--grain),
    linear-gradient(150deg, rgba(var(--v-theme-pmWhite), var(--pm-alpha-12)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-35))),
    var(--album-color);
  background-size: 140px 140px, auto, auto;
  box-shadow:
    var(--pm-ring), var(--pm-shadow-lg);
  transform-origin: left center;
  transition: transform 0.6s cubic-bezier(0.3, 0.7, 0.2, 1);
  backface-visibility: hidden;
}

.styled-card:focus-visible .tb__cover {
  transform: rotateY(-42deg);
}

/* Mobile : ouverture plus franche, la page laisse voir le bouton « Ouvrir l'album ». */
.styled-card--active .tb__cover {
  transform: rotateY(-68deg);
}

.tb__open {
  display: none;
  margin: 10px auto 0;
  padding: 7px 10px;
  border: none;
  border-radius: var(--pm-radius-sm);
  background: var(--album-color);
  color: rgb(var(--v-theme-pmWhite));
  font-family: 'Montserrat Variable', sans-serif;
  font-size: var(--pm-text-xs);
  font-weight: 700;
  line-height: 1.2;
  cursor: pointer;
}

.styled-card--active .tb__open {
  display: block;
}

.styled-card--active .tb__page-content {
  width: 44%;
}

/* Reliure à gauche, avec une couture. */
.tb__binding {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 16px;
  border-radius: var(--pm-radius-xs) 0 0 var(--pm-radius-xs);
  background: linear-gradient(to right, rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)), rgba(var(--v-theme-pmBlack), var(--pm-alpha-18)));
  border-right: 1.5px dashed rgba(var(--v-theme-pmHoney), var(--pm-alpha-60));
}

.tb__eyebrow,
.tb__title,
.tb__dates {
  color: rgb(var(--v-theme-pmHoney));
  text-shadow:
    0 1px 0 rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)),
    0 -1px 0 rgba(var(--v-theme-pmWhite), var(--pm-alpha-12));
  text-align: center;
}

.tb__eyebrow {
  font-size: 0.62rem;
  font-weight: 800;
  letter-spacing: 0.28em;
  text-transform: uppercase;
}

.tb__title {
  margin-top: 6px;
  font-family: Georgia, 'Times New Roman', serif;
  font-size: var(--pm-text-3xl);
  font-weight: 700;
  line-height: 1.1;
  overflow-wrap: anywhere;
}

.tb__medallion {
  width: 46%;
  aspect-ratio: 1;
  margin: 12px 0 8px;
  border-radius: 50%;
  overflow: hidden;
  border: 3px solid rgb(var(--v-theme-pmHoney));
  box-shadow:
    var(--pm-ring-focus), var(--pm-shadow-strong);
}

.tb__stamps {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 4px 10px;
}

.tb__stamp {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  padding: 3px 8px;
  border: 2px solid currentColor;
  border-radius: var(--pm-radius-sm);
  outline: 1px dashed currentColor;
  outline-offset: -5px;
  font-weight: 800;
  line-height: 1.05;
  text-transform: uppercase;
  opacity: var(--pm-alpha-75);
  mix-blend-mode: screen;
}

.tb__stamp--0 {
  color: rgb(var(--v-theme-pmRose));
  transform: rotate(-8deg);
}

.tb__stamp--1 {
  color: rgb(var(--v-theme-pmWater));
  border-radius: 50%;
  padding: 6px 8px;
  transform: rotate(6deg);
}

.tb__stamp--2 {
  color: rgb(var(--v-theme-pmMint));
  transform: rotate(-3deg);
}

.tb__stamp-country {
  max-width: 90px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.6rem;
  letter-spacing: 0.06em;
}

.tb__stamp-year {
  font-size: var(--pm-text-xs);
}

.tb__dates {
  font-size: var(--pm-text-xs);
  font-weight: 700;
  letter-spacing: 0.04em;
}

/* ══ Magazine ══ */
.mag {
  position: relative;
  aspect-ratio: 4 / 5;
  overflow: hidden;
  border-radius: var(--pm-radius-xs);
  background: rgb(var(--v-theme-pmBlack));
  box-shadow: var(--pm-shadow-lg);
}

.mag__img {
  position: absolute;
  inset: 0;
  transition: transform 0.7s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.styled-card--active .mag__img,
.styled-card:focus-visible .mag__img {
  transform: scale(1.07);
}

.mag__shade {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, rgba(var(--v-theme-pmBlack), var(--pm-alpha-50)), rgba(var(--v-theme-pmBlack), 0) 38%, rgba(var(--v-theme-pmBlack), 0) 60%, rgba(var(--v-theme-pmBlack), var(--pm-alpha-60)));
}

.mag__top {
  position: absolute;
  top: 12px;
  left: 14px;
  right: 14px;
  color: rgb(var(--v-theme-pmWhite));
}

.mag__issue {
  font-size: 0.6rem;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  opacity: var(--pm-alpha-90);
}

.mag__masthead {
  margin-top: 2px;
  font-family: 'Bebas Neue', Impact, 'Arial Narrow', sans-serif;
  font-size: 3.6rem;
  line-height: 0.88;
  letter-spacing: 0.01em;
  text-transform: uppercase;
  overflow-wrap: anywhere;
  text-shadow: 0 2px 12px rgba(var(--v-theme-pmBlack), var(--pm-alpha-35));
}

.mag__kicker {
  display: inline-block;
  margin-top: 6px;
  padding: 2px 8px;
  background: var(--album-color);
  font-size: 0.65rem;
  font-weight: 800;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.mag__bottom {
  position: absolute;
  left: 14px;
  right: 12px;
  bottom: 12px;
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 10px;
  color: rgb(var(--v-theme-pmWhite));
}

.mag__big {
  font-family: 'Bebas Neue', Impact, sans-serif;
  font-size: 2.8rem;
  line-height: 0.85;
}

.mag__big-label {
  font-size: var(--pm-text-2xs);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.mag__line {
  margin-top: 3px;
  font-size: var(--pm-text-xs);
  font-weight: 600;
}

/* Code-barres de kiosque. */
.mag__barcode {
  flex-shrink: 0;
  width: 54px;
  height: 34px;
  border: 3px solid rgb(var(--v-theme-pmWhite));
  background: repeating-linear-gradient(90deg, rgb(var(--v-theme-pmBlack)) 0 1px, rgb(var(--v-theme-pmWhite)) 1px 2px, rgb(var(--v-theme-pmBlack)) 2px 4px, rgb(var(--v-theme-pmWhite)) 4px 5px, rgb(var(--v-theme-pmBlack)) 5px 6px, rgb(var(--v-theme-pmWhite)) 6px 8px), rgb(var(--v-theme-pmWhite));
}

@media (hover: hover) {
  .styled-card:hover .pola {
    transform: rotate(0deg) translateY(-8px) scale(1.02);
    box-shadow:
      var(--pm-shadow-lg);
  }

  .styled-card:hover .tb__cover {
    transform: rotateY(-42deg);
  }

  .styled-card:hover .mag__img {
    transform: scale(1.07);
  }
}

@media (prefers-reduced-motion: reduce) {
  .pola,
  .pc__inner,
  .tb__cover,
  .mag__img {
    transition: none;
  }
}
</style>
