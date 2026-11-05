<template>
  <!-- En-tête de « Toutes mes photos » : même famille que celui des statistiques (HomeStats.vue : dégradé,
       halos, chiffres en cartes vitrées), avec une pile de ses photos les plus récentes, inclinées
       comme des tirages posés sur une table. Hauteur minimale, le texte n'est jamais coupé :
       il passe sur plusieurs lignes et le bandeau grandit (la page recale alors la grille en dessous,
       cf. MyPhotosPage.vue). La pile, elle, est posée par-dessus : son arrivée ne change rien. -->
  <section class="photos-hero" :class="{ 'photos-hero--mobile': mobile }">
    <div class="photos-hero__glow photos-hero__glow--a" />
    <div class="photos-hero__glow photos-hero__glow--b" />

    <div class="photos-hero__stack" aria-hidden="true">
      <div
        v-for="(photo, index) in stack"
        :key="photo.dbId ?? photo.id"
        class="photos-hero__print"
        :style="{ '--tilt': `${TILTS[index]}deg`, '--shift': `${index * (mobile ? 14 : 30)}px`, zIndex: 10 - index }"
      >
        <img :src="photo.gridThumb || photo.thumb || photo.url" alt="" draggable="false" @load="onPrintLoad" />
      </div>
      <!-- Aucune photo encore : mêmes tirages, vides (cadre blanc et icône), pour garder le décor. -->
      <template v-if="empty">
        <div
          v-for="index in emptyPrints"
          :key="`empty-${index}`"
          class="photos-hero__print photos-hero__print--empty"
          :style="{
            '--tilt': `${TILTS[index - 1]}deg`,
            '--shift': `${(index - 1) * (mobile ? 14 : 30)}px`,
            zIndex: 10 - index
          }"
        >
          <span class="photos-hero__placeholder">
            <v-icon v-if="index === 1" :icon="mdiImagePlusOutline" :size="mobile ? 22 : 34" />
          </span>
        </div>
      </template>
    </div>

    <div class="photos-hero__content">
      <div class="photos-hero__eyebrow">
        <v-icon :icon="mdiImageMultipleOutline" size="14" />
        Photothèque
      </div>
      <h1 class="photos-hero__title">Toutes mes photos</h1>
      <p v-if="subtitle" class="photos-hero__subtitle">{{ subtitle }}</p>

      <div v-if="kpis.length" class="photos-hero__kpis">
        <div
          v-for="(kpi, index) in kpis"
          :key="kpi.label"
          class="photos-kpi"
          :style="{ animationDelay: `${120 + index * 70}ms` }"
        >
          <div class="photos-kpi__value">{{ kpi.value }}</div>
          <div class="photos-kpi__label">{{ kpi.label }}</div>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { monthLabel } from '@/composables/photos/myPhotosLayout'
import type { IPhoto } from '@/interfaces/IPhoto'
import { mdiImageMultipleOutline, mdiImagePlusOutline } from '@mdi/js'
import { computed } from 'vue'

interface IProps {
  // Dates de toutes les photos (plus récentes d'abord, '' = sans date), cf. useMyPhotosGallery.
  dates: string[]
  // Photos les plus récentes déjà chargées, pour la pile (3 à 4 suffisent).
  recent: IPhoto[]
  mobile: boolean
  // Liste chargée et vide (compte sans photo) : tirages vides à la place de la pile.
  empty?: boolean
}
const props = defineProps<IProps>()

const TILTS = [-6, 5, -2, 8]

const stack = computed(() => props.recent.slice(0, props.mobile ? 3 : 4))
const emptyPrints = computed(() => (props.mobile ? 2 : 3))

const dated = computed(() => props.dates.filter((d) => !!d))
const years = computed(() => new Set(dated.value.map((d) => d.slice(0, 4))).size)
const first = computed(() => dated.value[dated.value.length - 1] ?? '')
const last = computed(() => dated.value[0] ?? '')

const subtitle = computed(() => {
  // Pas encore de photo (ou liste en cours de chargement) : la phrase de base, jamais de bandeau vide.
  if (!props.dates.length || !first.value) return 'Tous tes souvenirs, au même endroit.'
  const from = monthLabel(first.value.slice(0, 7)).toLowerCase()
  const to = monthLabel(last.value.slice(0, 7)).toLowerCase()
  return from === to ? `Tes souvenirs de ${from}.` : `De ${from} à ${to}, tous tes souvenirs au même endroit.`
})

const kpis = computed(() => {
  if (!props.dates.length) return []
  const list = [
    { label: props.dates.length > 1 ? 'Photos' : 'Photo', value: props.dates.length.toLocaleString('fr-FR') }
  ]
  if (years.value) list.push({ label: years.value > 1 ? 'Années' : 'Année', value: String(years.value) })
  if (first.value) list.push({ label: 'Depuis', value: first.value.slice(0, 4) })
  return list
})

const onPrintLoad = (e: Event) => (e.target as HTMLImageElement).classList.add('is-loaded')
</script>

<style scoped>
/* Dégradé, halos, cartes vitrées et tirages inclinés : pas d'équivalent en classes Vuetify. */
.photos-hero {
  position: relative;
  overflow: hidden;
  min-height: 248px;
  margin-bottom: 8px;
  border-radius: var(--pm-radius-xl);
  padding: 28px;
  color: rgb(var(--v-theme-pmWhite));
  background:
    radial-gradient(120% 140% at 0% 0%, rgba(var(--v-theme-pmWhite), var(--pm-alpha-12)) 0%, transparent 55%),
    linear-gradient(135deg, rgb(var(--v-theme-pmForest)) 0%, rgb(var(--v-theme-primary)) 55%, rgb(var(--v-theme-pmSage)) 100%);
  box-shadow: var(--pm-shadow-lg);
}

.photos-hero--mobile {
  min-height: 220px;
  padding: 20px;
  border-radius: var(--pm-radius-xl);
}

.photos-hero__glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(40px);
  pointer-events: none;
}

.photos-hero__glow--a {
  width: 260px;
  height: 260px;
  right: -60px;
  top: -90px;
  background: rgba(var(--v-theme-pmMint), var(--pm-alpha-35));
}

.photos-hero__glow--b {
  width: 200px;
  height: 200px;
  left: 30%;
  bottom: -120px;
  background: rgba(var(--v-theme-pmHoney), var(--pm-alpha-18));
}

.photos-hero__content {
  position: relative;
  z-index: 11;
}

/* Titres à gauche de la pile ; les chiffres, eux, peuvent passer dessous (toute la largeur). */
.photos-hero__eyebrow,
.photos-hero__title,
.photos-hero__subtitle {
  max-width: 60%;
}

.photos-hero--mobile .photos-hero__title,
.photos-hero--mobile .photos-hero__subtitle {
  max-width: 62%;
}

.photos-hero__eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.photos-hero__title {
  margin: 8px 0 2px;
  font-size: clamp(1.6rem, 3.6vw, 2.3rem);
  font-weight: 800;
  line-height: 1.1;
  letter-spacing: -0.01em;
}

/* Mobile : un peu plus petit, à gauche de la pile ; passe à la ligne si besoin (jamais coupé). */
.photos-hero--mobile .photos-hero__title {
  font-size: var(--pm-text-2xl);
}

.photos-hero__subtitle {
  margin: 0;
  font-size: var(--pm-text-md);
  opacity: var(--pm-alpha-90);
}

.photos-hero__kpis {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 18px;
}

.photos-hero--mobile .photos-hero__kpis {
  gap: 8px;
  margin-top: 14px;
}

.photos-kpi {
  min-width: 84px;
  padding: 10px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-12));
  border: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  backdrop-filter: blur(6px);
  animation: photos-hero-rise 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.photos-hero--mobile .photos-kpi {
  min-width: 0;
  padding: 8px 10px;
  border-radius: var(--pm-radius-md);
}

.photos-kpi__value {
  font-size: var(--pm-text-2xl);
  font-weight: 800;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.photos-hero--mobile .photos-kpi__value {
  font-size: var(--pm-text-xl);
}

.photos-kpi__label {
  margin-top: 4px;
  font-size: var(--pm-text-2xs);
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: var(--pm-alpha-75);
}

/* Pile de tirages : à droite, chacun incliné et légèrement décalé du précédent. */
.photos-hero__stack {
  position: absolute;
  top: 50%;
  right: 56px;
  width: 150px;
  height: 150px;
  transform: translateY(-50%);
  pointer-events: none;
}

/* Mobile : en haut, à côté du titre (position fixe : le bandeau peut grandir avec le texte). */
.photos-hero--mobile .photos-hero__stack {
  right: 34px;
  width: 84px;
  height: 84px;
  top: 74px;
}

.photos-hero__print {
  position: absolute;
  inset: 0;
  padding: 6px 6px 20px;
  border-radius: var(--pm-radius-sm);
  background: rgb(var(--v-theme-pmPaper));
  box-shadow: var(--pm-shadow-strong);
  transform: translateX(calc(var(--shift) * -1)) rotate(var(--tilt));
  animation: photos-hero-drop 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.photos-hero--mobile .photos-hero__print {
  padding: 4px 4px 12px;
  border-radius: var(--pm-radius-xs);
}

.photos-hero__print:nth-child(2) {
  animation-delay: 80ms;
}

.photos-hero__print:nth-child(3) {
  animation-delay: 160ms;
}

.photos-hero__print:nth-child(4) {
  animation-delay: 240ms;
}

.photos-hero__print img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  border-radius: 2px;
  background: rgb(var(--v-theme-pmMist));
  opacity: 0;
  transition: opacity 0.3s ease;
}

.photos-hero__print img.is-loaded {
  opacity: 1;
}

/* Tirage vide (compte sans photo) : même cadre, zone photo en papier crème avec l'icône. */
.photos-hero__placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  background: linear-gradient(135deg, rgb(var(--v-theme-pmParchment)), rgb(var(--v-theme-pmMist)));
  color: rgba(var(--v-theme-pmForest), var(--pm-alpha-60));
}

@keyframes photos-hero-rise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes photos-hero-drop {
  from {
    opacity: 0;
    transform: translate(calc(var(--shift) * -1), -18px) rotate(calc(var(--tilt) * 2));
  }
  to {
    opacity: 1;
    transform: translateX(calc(var(--shift) * -1)) rotate(var(--tilt));
  }
}

@media (prefers-reduced-motion: reduce) {
  .photos-kpi,
  .photos-hero__print {
    animation: none;
  }
}
</style>
