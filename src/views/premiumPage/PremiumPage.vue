<template>
  <div class="premium-page">
    <!-- Offre Premium : présentation, comparaison avec l'offre gratuite et statut du compte. Le
         paiement n'est pas encore branché (bouton « Bientôt disponible ») : le premium est activé à la
         main depuis l'administration. -->
    <section class="premium-hero">
      <div class="premium-hero__glow" />
      <div class="premium-hero__glow premium-hero__glow--left" />
      <v-icon
        v-for="n in 4"
        :key="n"
        :icon="mdiStarFourPoints"
        size="16"
        :class="`premium-hero__twinkle premium-hero__twinkle--${n}`"
      />

      <!-- Éventail de polaroïds (décoratif) : se déploie au chargement puis flotte doucement. -->
      <div class="premium-fan" aria-hidden="true">
        <div
          v-for="(photo, i) in fanPhotos"
          :key="photo"
          class="premium-fan__card"
          :style="{ '--i': i, '--r': `${fanAngles[i]}deg`, '--y': `${fanOffsets[i]}px` }"
        >
          <div class="premium-fan__inner">
            <img :src="photo" alt="" class="premium-fan__img" />
            <v-icon v-if="i === 1" :icon="mdiMapMarker" size="32" class="premium-fan__pin" />
          </div>
        </div>
      </div>

      <div class="premium-hero__eyebrow premium-rise premium-shine" style="--d: 0.15s">
        <v-icon :icon="mdiCrownOutline" size="16" class="premium-hero__crown" />
        Photo Map Premium
      </div>
      <h1 class="premium-hero__title premium-rise" style="--d: 0.3s">Plus de place pour vos voyages</h1>
      <p class="premium-hero__subtitle premium-rise" style="--d: 0.45s">
        5 fois plus de stockage, des photos en haute qualité, des vidéos plus longues et des designs d'album exclusifs.
      </p>
      <div class="premium-hero__price premium-rise" style="--d: 0.6s">
        <span class="premium-hero__amount">{{ PREMIUM_PRICE_EUR_PER_MONTH }} €</span>
        <span class="premium-hero__period">/ mois</span>
      </div>

      <!-- Statut du compte -->
      <div v-if="planStore.isPremium" class="premium-status premium-status--active premium-rise" style="--d: 0.75s">
        <v-icon :icon="mdiCheckDecagram" size="20" />
        <span>
          Vous êtes Premium
          <template v-if="planStore.plan?.premiumUntil"
            >jusqu'au {{ formatDate(planStore.plan.premiumUntil) }}</template
          >
        </span>
      </div>
      <template v-else>
        <button type="button" class="premium-cta premium-rise premium-shine" style="--d: 0.75s" disabled>
          <v-icon :icon="mdiClockOutline" size="18" />
          Bientôt disponible
        </button>
        <p class="premium-hero__note premium-rise" style="--d: 0.9s">Le paiement en ligne arrive prochainement.</p>
      </template>
    </section>

    <!-- Fin de premium : photos qui seront supprimées -->
    <div v-if="planStore.deletionPending && planStore.plan?.deletionAt" class="premium-warning">
      <v-icon :icon="mdiAlertOutline" size="20" />
      <div>
        <div class="premium-warning__title">Votre offre Premium est terminée</div>
        <div class="premium-warning__text">
          Vous utilisez {{ formatGb(planStore.plan.usedMb) }} sur les {{ formatStorage(PLAN_LIMITS.free.storageMb) }} de
          l'offre gratuite. Le <strong>{{ formatDate(planStore.plan.deletionAt) }}</strong
          >, vos photos les plus récentes seront supprimées (en commençant par vos derniers albums) jusqu'à repasser
          sous la limite. Téléchargez vos albums ou supprimez des photos pour garder celles de votre choix.
        </div>
      </div>
    </div>

    <!-- Ce que ça change -->
    <section class="premium-benefits">
      <div v-for="(b, i) in benefits" :key="b.title" class="premium-benefit premium-reveal" :style="{ '--i': i }">
        <span class="premium-benefit__icon"><v-icon :icon="b.icon" size="24" /></span>
        <div class="premium-benefit__title">{{ b.title }}</div>
        <div class="premium-benefit__text">{{ b.text }}</div>
      </div>
    </section>

    <!-- Comparaison -->
    <section class="premium-compare premium-reveal">
      <div class="premium-compare__head">
        <span />
        <span class="premium-compare__plan">Gratuit</span>
        <span class="premium-compare__plan premium-compare__plan--premium">
          <v-icon :icon="mdiCrownOutline" size="14" />
          Premium
          <span class="premium-compare__badge">Recommandé</span>
        </span>
      </div>
      <div v-for="(row, i) in rows" :key="row.label" class="premium-compare__row premium-reveal" :style="{ '--i': i }">
        <span class="premium-compare__label">
          <v-icon :icon="row.icon" size="18" />
          {{ row.label }}
        </span>
        <span class="premium-compare__value">{{ row.free }}</span>
        <span class="premium-compare__value premium-compare__value--premium">
          <template v-if="row.count">
            <CountUp :from="row.count.from" :to="row.count.to" /> {{ row.count.unit }}
            <span class="premium-compare__times">×{{ row.count.to / row.count.from }}</span>
          </template>
          <template v-else>{{ row.premium }}</template>
        </span>
        <!-- Précision en italique : sous la ligne, sur toute la largeur des 3 colonnes. -->
        <span v-if="row.hint" class="premium-compare__hint font-italic text-medium-emphasis">{{ row.hint }}</span>
      </div>
    </section>

    <p class="premium-footnote premium-reveal">
      Si votre offre Premium prend fin, vos photos restent visibles. Si votre stockage dépasse alors
      {{ formatStorage(PLAN_LIMITS.free.storageMb) }}, vous aurez {{ PREMIUM_GRACE_DAYS }} jours pour faire de la place
      ou repasser Premium avant que vos photos les plus récentes ne soient supprimées. Les albums aux designs Premium
      reprennent leur design Classique, et retrouvent le leur si vous redevenez Premium.
    </p>
  </div>
</template>

<script setup lang="ts">
import {
  formatStorage,
  formatVideoDuration,
  PLAN_LIMITS,
  PREMIUM_GRACE_DAYS,
  PREMIUM_PRICE_EUR_PER_MONTH
} from '@/constants/plans'
import CountUp from '@/components/app/CountUp.vue'
import sunriseImg from '@/assets/images/premium/01-sunrise.webp'
import wildflowerImg from '@/assets/images/premium/02-wildflower.webp'
import treeImg from '@/assets/images/premium/03-tree.webp'
import goldenImg from '@/assets/images/premium/04-golden.webp'
import { useLoaderStore } from '@/stores/loaderStore'
import { usePlanStore } from '@/stores/planStore'
import {
  mdiAlertOutline,
  mdiBookshelf,
  mdiCheckDecagram,
  mdiClockOutline,
  mdiCloudOutline,
  mdiCrownOutline,
  mdiImageFilterHdr,
  mdiImageMultipleOutline,
  mdiMapMarker,
  mdiSilverwareForkKnife,
  mdiStarFourPoints,
  mdiStarOutline,
  mdiVideoOutline
} from '@mdi/js'
import { computed, nextTick, onBeforeUnmount, onMounted } from 'vue'
import { useDisplay } from 'vuetify'

const planStore = usePlanStore()
const { mobile } = useDisplay()

const { free, premium } = PLAN_LIMITS
// « sur l'app » sur mobile seulement. `hint` : précision en italique sous la ligne.
const rows = computed<
  {
    label: string
    hint?: string
    icon: string
    free: string
    premium: string
    count?: { from: number; to: number; unit: string }
  }[]
>(() => [
  {
    label: 'Stockage',
    icon: mdiCloudOutline,
    free: formatStorage(free.storageMb),
    premium: formatStorage(premium.storageMb),
    // Le stockage « compte » de la valeur gratuite à la valeur Premium à l'apparition.
    count: { from: free.storageMb / 1024, to: premium.storageMb / 1024, unit: 'Go' }
  },
  {
    label: `Qualité des photos affichées${mobile.value ? " sur l'app" : ''}`,
    hint: "Au téléchargement, vous les récupérez toujours en qualité d'origine.",
    icon: mdiImageFilterHdr,
    free: `${free.photoMaxSide} px`,
    premium: `${premium.photoMaxSide} px`
  },
  {
    label: 'Durée des vidéos',
    icon: mdiVideoOutline,
    free: formatVideoDuration(free.videoMaxSeconds),
    premium: formatVideoDuration(premium.videoMaxSeconds)
  },
  {
    label: 'Photos & vidéos par album',
    icon: mdiImageMultipleOutline,
    free: String(free.photosPerAlbum),
    premium: String(premium.photosPerAlbum)
  },
  {
    label: 'Photos en vitrine',
    icon: mdiStarOutline,
    free: String(free.featuredPhotos),
    premium: String(premium.featuredPhotos)
  },
  {
    label: 'Adresses en vitrine',
    icon: mdiSilverwareForkKnife,
    free: String(free.topAddresses),
    premium: String(premium.topAddresses)
  },
  { label: "Designs d'album exclusifs", icon: mdiBookshelf, free: '—', premium: 'Oui' },
  { label: 'Badge Premium sur le profil', icon: mdiCrownOutline, free: '—', premium: 'Oui' }
])

// Éventail de photos du héros (angle et décalage vertical de chaque carte).
const fanPhotos = [sunriseImg, wildflowerImg, treeImg, goldenImg]
const fanAngles = [-14, -5, 5, 14]
const fanOffsets = [14, 0, 0, 14]

const benefits = computed(() => [
  {
    icon: mdiCloudOutline,
    title: `Stockage ×${premium.storageMb / free.storageMb}`,
    text: `${formatStorage(premium.storageMb)} pour tous vos voyages`
  },
  { icon: mdiImageFilterHdr, title: 'Haute qualité', text: `Photos affichées jusqu'à ${premium.photoMaxSide} px` },
  {
    icon: mdiVideoOutline,
    title: 'Vidéos longues',
    text: `Jusqu'à ${formatVideoDuration(premium.videoMaxSeconds)} par vidéo`
  },
  { icon: mdiBookshelf, title: 'Designs exclusifs', text: 'Des albums uniques, rien que pour vous' }
])

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const formatGb = (mb: number) => `${(mb / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Go`

// Apparition au défilement : chaque bloc `.premium-reveal` prend la classe `is-visible` une fois à l'écran.
let revealObserver: IntersectionObserver | null = null

onMounted(async () => {
  await nextTick()
  const blocks = document.querySelectorAll('.premium-reveal')
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    blocks.forEach((el) => el.classList.add('is-visible'))
  } else {
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('is-visible')
          revealObserver?.unobserve(entry.target)
        })
      },
      { threshold: 0.15 }
    )
    blocks.forEach((el) => revealObserver?.observe(el))
  }
  try {
    await planStore.refresh()
  } finally {
    useLoaderStore().hide()
  }
})

onBeforeUnmount(() => revealObserver?.disconnect())
</script>

<style scoped>
.premium-page {
  max-width: 820px;
  margin: 0 auto;
  padding: 24px 20px 64px;
}

.premium-hero {
  position: relative;
  overflow: hidden;
  padding: 36px 28px 30px;
  border-radius: var(--pm-radius-xl);
  text-align: center;
  color: rgb(var(--v-theme-pmWhite));
  background:
    radial-gradient(120% 140% at 0% 0%, rgba(var(--v-theme-pmWhite), var(--pm-alpha-12)) 0%, transparent 55%),
    linear-gradient(
      135deg,
      rgb(var(--v-theme-pmForest)) 0%,
      rgb(var(--v-theme-primary)) 55%,
      rgb(var(--v-theme-pmSage)) 100%
    );
  box-shadow: var(--pm-shadow-lg);
}

.premium-hero__glow {
  position: absolute;
  width: 280px;
  height: 280px;
  right: -80px;
  top: -110px;
  border-radius: 50%;
  background: rgba(var(--v-theme-pmHoney), var(--pm-alpha-25));
  filter: blur(40px);
  pointer-events: none;
  animation: premium-glow 9s ease-in-out infinite;
}

.premium-hero__glow--left {
  width: 220px;
  height: 220px;
  right: auto;
  left: -90px;
  top: auto;
  bottom: -100px;
  animation-delay: -4s;
  animation-direction: reverse;
}

@keyframes premium-glow {
  0%,
  100% {
    transform: translate(0, 0) scale(1);
  }
  50% {
    transform: translate(-30px, 24px) scale(1.2);
  }
}

/* Étincelles qui scintillent dans le héros. */
.premium-hero__twinkle {
  position: absolute;
  color: rgb(var(--v-theme-pmHoney));
  pointer-events: none;
  animation: premium-twinkle 3.2s ease-in-out infinite;
}

.premium-hero__twinkle--1 {
  top: 14%;
  left: 9%;
}

.premium-hero__twinkle--2 {
  top: 30%;
  right: 8%;
  animation-delay: -1s;
}

.premium-hero__twinkle--3 {
  bottom: 22%;
  left: 14%;
  animation-delay: -2s;
}

.premium-hero__twinkle--4 {
  bottom: 12%;
  right: 16%;
  animation-delay: -0.5s;
}

@keyframes premium-twinkle {
  0%,
  100% {
    opacity: 0.15;
    transform: scale(0.6) rotate(0deg);
  }
  50% {
    opacity: 1;
    transform: scale(1.2) rotate(45deg);
  }
}

/* Éventail de polaroïds. */
.premium-fan {
  position: relative;
  display: flex;
  justify-content: center;
  margin: 0 0 22px;
  padding-top: 8px;
}

.premium-fan__card {
  width: 118px;
  margin-left: -34px;
  transform: translateY(var(--y)) rotate(var(--r));
  animation: premium-fan-in 0.9s cubic-bezier(0.2, 0.9, 0.3, 1.2) both;
  animation-delay: calc(0.1s + var(--i) * 0.12s);
}

.premium-fan__card:first-child {
  margin-left: 0;
}

.premium-fan__inner {
  position: relative;
  padding: 6px 6px 22px;
  border-radius: var(--pm-radius-xs);
  background: rgb(var(--v-theme-pmWhite));
  box-shadow: var(--pm-shadow-lg);
  animation: premium-float 5s ease-in-out infinite;
  animation-delay: calc(var(--i) * -1.1s);
}

.premium-fan__img {
  display: block;
  width: 100%;
  aspect-ratio: 4 / 5;
  object-fit: cover;
  border-radius: 2px;
}

.premium-fan__pin {
  position: absolute;
  right: -8px;
  top: -16px;
  color: rgb(var(--v-theme-pmGoldLight));
  filter: drop-shadow(0 2px 3px rgba(var(--v-theme-pmBlack), var(--pm-alpha-35)));
}

@keyframes premium-fan-in {
  from {
    opacity: 0;
    transform: translateY(40px) rotate(0deg) scale(0.7);
  }
  to {
    opacity: 1;
    transform: translateY(var(--y)) rotate(var(--r)) scale(1);
  }
}

@keyframes premium-float {
  0%,
  100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-6px);
  }
}

/* Apparition en cascade du texte du héros. */
.premium-rise {
  animation: premium-rise 0.7s ease-out both;
  animation-delay: var(--d, 0s);
}

@keyframes premium-rise {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

/* Reflet qui traverse l'élément en diagonale. */
.premium-shine {
  overflow: hidden;
}

.premium-shine::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: -60%;
  width: 40%;
  background: linear-gradient(100deg, transparent, rgba(var(--v-theme-pmWhite), 0.55), transparent);
  transform: skewX(-20deg);
  animation: premium-shine 4.5s ease-in-out infinite;
  pointer-events: none;
}

@keyframes premium-shine {
  0%,
  55% {
    left: -60%;
  }
  100% {
    left: 130%;
  }
}

.premium-hero__crown {
  animation: premium-float 3s ease-in-out infinite;
}

.premium-hero__eyebrow {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 12px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.premium-hero__title {
  position: relative;
  margin: 14px 0 8px;
  font-size: clamp(1.6rem, 4vw, 2.3rem);
  font-weight: 800;
  line-height: 1.15;
}

.premium-hero__subtitle {
  position: relative;
  max-width: 520px;
  margin: 0 auto;
  font-size: var(--pm-text-lg);
  opacity: var(--pm-alpha-90);
}

.premium-hero__price {
  position: relative;
  margin: 20px 0 18px;
}

.premium-hero__amount {
  font-size: 2.6rem;
  font-weight: 800;
}

.premium-hero__period {
  margin-left: 4px;
  font-size: var(--pm-text-lg);
  opacity: var(--pm-alpha-90);
}

.premium-cta {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 12px 26px;
  border: none;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-pmWhite));
  color: rgb(var(--v-theme-primary));
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

.premium-cta:disabled {
  opacity: var(--pm-alpha-75);
  cursor: not-allowed;
}

.premium-hero__note {
  position: relative;
  margin: 10px 0 0;
  font-size: var(--pm-text-sm);
  opacity: var(--pm-alpha-75);
}

.premium-status {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 18px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  font-weight: 700;
}

.premium-warning {
  display: flex;
  gap: 14px;
  margin-top: 18px;
  padding: 16px 18px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-error), var(--pm-alpha-8));
  border: 1px solid rgba(var(--v-theme-error), var(--pm-alpha-35));
  color: rgb(var(--v-theme-on-surface));
}

.premium-warning .v-icon {
  color: rgb(var(--v-theme-error));
  flex-shrink: 0;
}

.premium-warning__title {
  font-weight: 800;
}

.premium-warning__text {
  margin-top: 4px;
  font-size: var(--pm-text-md);
  line-height: 1.45;
}

/* Blocs « ce que ça change ». */
.premium-benefits {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 12px;
  margin-top: 24px;
}

.premium-benefit {
  padding: 18px 14px;
  border-radius: var(--pm-radius-lg);
  border: 1px solid rgba(var(--v-border-color), 0.15);
  background: rgb(var(--v-theme-surface));
  text-align: center;
  transition:
    transform 0.25s ease,
    box-shadow 0.25s ease,
    border-color 0.25s ease;
}

.premium-benefit:hover {
  transform: translateY(-4px);
  box-shadow: var(--pm-shadow-md);
  border-color: rgba(var(--v-theme-pmGold), var(--pm-alpha-50));
}

.premium-benefit__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 48px;
  height: 48px;
  margin-bottom: 10px;
  border-radius: 50%;
  color: rgb(var(--v-theme-pmGold));
  background: rgba(var(--v-theme-pmGold), var(--pm-alpha-12));
}

.premium-benefit__title {
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

.premium-benefit__text {
  margin-top: 4px;
  font-size: var(--pm-text-sm);
  line-height: 1.35;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

/* Apparition au défilement (la classe is-visible est posée par l'observer). */
.premium-reveal {
  opacity: 0;
  transform: translateY(18px);
  transition:
    opacity 0.6s ease,
    transform 0.6s cubic-bezier(0.2, 0.8, 0.3, 1),
    box-shadow 0.25s ease,
    border-color 0.25s ease,
    background-color 0.2s ease;
  transition-delay: calc(var(--i, 0) * 70ms);
}

.premium-reveal.is-visible {
  opacity: 1;
  transform: none;
}

.premium-benefit.premium-reveal.is-visible:hover {
  transform: translateY(-4px);
  transition-delay: 0s;
}

.premium-compare {
  position: relative;
  margin-top: 24px;
  border-radius: var(--pm-radius-xl);
  border: 1px solid rgba(var(--v-border-color), 0.15);
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
}

.premium-compare__head,
.premium-compare__row {
  position: relative;
  display: grid;
  grid-template-columns: 1.6fr 1fr 1.2fr;
  align-items: center;
  column-gap: 10px;
  row-gap: 0;
  padding: 12px 18px;
}

.premium-compare__row:hover {
  background-color: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.premium-compare__head > *,
.premium-compare__row > * {
  position: relative;
}

/* Placement explicite : chaque cellule a sa place fixe pour que la grille reste stable (même si une
   précision occupe une 2e ligne). */
.premium-compare__head > :nth-child(1),
.premium-compare__label {
  grid-area: 1 / 1;
}

.premium-compare__head > :nth-child(2),
.premium-compare__value {
  grid-area: 1 / 2;
}

.premium-compare__head > :nth-child(3),
.premium-compare__value--premium {
  grid-area: 1 / 3;
}

.premium-compare__badge {
  margin-left: 4px;
  padding: 1px 8px;
  border-radius: var(--pm-radius-pill);
  background: rgb(var(--v-theme-pmGold));
  color: rgb(var(--v-theme-pmWhite));
  font-size: var(--pm-text-2xs);
  letter-spacing: 0.04em;
}

.premium-compare__times {
  margin-left: 6px;
  padding: 1px 7px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-pmGold), var(--pm-alpha-25));
  font-size: var(--pm-text-xs);
}

.premium-compare__head {
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-4));
}

.premium-compare__row + .premium-compare__row {
  border-top: 1px solid rgba(var(--v-border-color), 0.1);
}

.premium-compare__plan {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.premium-compare__plan--premium {
  color: rgb(var(--v-theme-primary));
}

.premium-compare__label {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: var(--pm-text-md);
  font-weight: 600;
}

/* Précision sous une ligne (ex : qualité d'origine au téléchargement) : discrète, plus petite que
   le libellé, sur une seule ligne qui occupe les 3 colonnes. */
.premium-compare__hint {
  grid-area: 2 / 1 / auto / -1;
  margin: 2px 0 -8px;
  font-size: var(--pm-text-2xs);
  line-height: 1.3;
  white-space: nowrap;
}

.premium-compare__value {
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.premium-compare__value--premium {
  font-weight: 800;
  color: rgb(var(--v-theme-primary));
}

.premium-footnote {
  margin: 16px 4px 0;
  font-size: var(--pm-text-xs);
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

@media (max-width: 559px) {
  .premium-benefits {
    grid-template-columns: repeat(2, 1fr);
  }

  .premium-fan__card {
    width: 84px;
    margin-left: -24px;
  }

  .premium-compare__badge {
    display: none;
  }

  .premium-compare__head,
  .premium-compare__row {
    grid-template-columns: minmax(0, 1fr) clamp(52px, 16vw, 60px) clamp(64px, 24vw, 92px);
    column-gap: 8px;
    padding: 10px 12px;
  }

  .premium-compare__label {
    gap: 6px;
    font-size: var(--pm-text-sm);
    line-height: 1.25;
  }

  /* La précision passe à la ligne (elle était coupée), sous le libellé. */
  .premium-compare__hint {
    margin: 4px 0 -4px;
    font-size: 0.65rem;
    white-space: normal;
  }

  .premium-compare__value {
    font-size: var(--pm-text-sm);
  }

  .premium-compare__plan {
    letter-spacing: 0.02em;
  }

  .premium-compare__times {
    margin-left: 4px;
    padding: 0 5px;
  }
}

/* Moins d'animations : tout est affiché tel quel. */
@media (prefers-reduced-motion: reduce) {
  .premium-hero__glow,
  .premium-hero__twinkle,
  .premium-fan__card,
  .premium-fan__inner,
  .premium-rise,
  .premium-shine::after,
  .premium-hero__crown {
    animation: none;
  }

  .premium-reveal {
    opacity: 1;
    transform: none;
    transition: none;
  }
}
</style>
