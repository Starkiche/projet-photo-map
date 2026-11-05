<template>
  <div class="premium-page">
    <!-- Offre Premium : présentation, comparaison avec l'offre gratuite et statut du compte. Le
         paiement n'est pas encore branché (bouton « Bientôt disponible ») : le premium est activé à la
         main depuis l'administration. -->
    <section class="premium-hero">
      <div class="premium-hero__glow" />
      <div class="premium-hero__eyebrow">
        <v-icon :icon="mdiCrownOutline" size="16" />
        Photo Map Premium
      </div>
      <h1 class="premium-hero__title">Plus de place pour vos voyages</h1>
      <p class="premium-hero__subtitle">
        5 fois plus de stockage, des photos en haute qualité, des vidéos plus longues et des designs d'album exclusifs.
      </p>
      <div class="premium-hero__price">
        <span class="premium-hero__amount">{{ PREMIUM_PRICE_EUR_PER_MONTH }} €</span>
        <span class="premium-hero__period">/ mois</span>
      </div>

      <!-- Statut du compte -->
      <div v-if="planStore.isPremium" class="premium-status premium-status--active">
        <v-icon :icon="mdiCheckDecagram" size="20" />
        <span>
          Vous êtes Premium
          <template v-if="planStore.plan?.premiumUntil">jusqu'au {{ formatDate(planStore.plan.premiumUntil) }}</template>
        </span>
      </div>
      <template v-else>
        <button type="button" class="premium-cta" disabled>
          <v-icon :icon="mdiClockOutline" size="18" />
          Bientôt disponible
        </button>
        <p class="premium-hero__note">Le paiement en ligne arrive prochainement.</p>
      </template>
    </section>

    <!-- Fin de premium : photos qui seront supprimées -->
    <div v-if="planStore.deletionPending && planStore.plan?.deletionAt" class="premium-warning">
      <v-icon :icon="mdiAlertOutline" size="20" />
      <div>
        <div class="premium-warning__title">Votre offre Premium est terminée</div>
        <div class="premium-warning__text">
          Vous utilisez {{ formatGb(planStore.plan.usedMb) }} sur les {{ formatStorage(PLAN_LIMITS.free.storageMb) }} de l'offre gratuite.
          Le <strong>{{ formatDate(planStore.plan.deletionAt) }}</strong>, vos photos les plus récentes seront supprimées (en
          commençant par vos derniers albums) jusqu'à repasser sous la limite. Téléchargez vos albums ou supprimez des photos
          pour garder celles de votre choix.
        </div>
      </div>
    </div>

    <!-- Comparaison -->
    <section class="premium-compare">
      <div class="premium-compare__head">
        <span />
        <span class="premium-compare__plan">Gratuit</span>
        <span class="premium-compare__plan premium-compare__plan--premium">
          <v-icon :icon="mdiCrownOutline" size="14" />
          Premium
        </span>
      </div>
      <div v-for="row in rows" :key="row.label" class="premium-compare__row">
        <span class="premium-compare__label">
          <v-icon :icon="row.icon" size="18" />
          {{ row.label }}
        </span>
        <span class="premium-compare__value">{{ row.free }}</span>
        <span class="premium-compare__value premium-compare__value--premium">{{ row.premium }}</span>
        <!-- Précision en italique : sous la ligne, sur toute la largeur des 3 colonnes. -->
        <span v-if="row.hint" class="premium-compare__hint font-italic text-medium-emphasis">{{ row.hint }}</span>
      </div>
    </section>

    <p class="premium-footnote">
      Si votre offre Premium prend fin, vos photos restent visibles. Si votre stockage dépasse alors {{ formatStorage(PLAN_LIMITS.free.storageMb) }},
      vous aurez {{ PREMIUM_GRACE_DAYS }} jours pour faire de la place ou repasser Premium avant que vos photos les plus récentes ne
      soient supprimées. Les albums aux designs Premium reprennent leur design Classique, et retrouvent le leur si vous redevenez Premium.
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
  mdiSilverwareForkKnife,
  mdiStarOutline,
  mdiVideoOutline
} from '@mdi/js'
import { computed, onMounted } from 'vue'
import { useDisplay } from 'vuetify'

const planStore = usePlanStore()
const { mobile } = useDisplay()

const { free, premium } = PLAN_LIMITS
// « sur l'app » sur mobile seulement. `hint` : précision en italique sous la ligne.
const rows = computed<{ label: string; hint?: string; icon: string; free: string; premium: string }[]>(() => [
  { label: 'Stockage', icon: mdiCloudOutline, free: formatStorage(free.storageMb), premium: formatStorage(premium.storageMb) },
  {
    label: `Qualité des photos affichées${mobile.value ? " sur l'app" : ''}`,
    hint: "Au téléchargement, vous les récupérez en qualité d'origine.",
    icon: mdiImageFilterHdr,
    free: `${free.photoMaxSide} px`,
    premium: `${premium.photoMaxSide} px`
  },
  { label: 'Durée des vidéos', icon: mdiVideoOutline, free: formatVideoDuration(free.videoMaxSeconds), premium: formatVideoDuration(premium.videoMaxSeconds) },
  { label: 'Photos & vidéos par album', icon: mdiImageMultipleOutline, free: String(free.photosPerAlbum), premium: String(premium.photosPerAlbum) },
  { label: 'Photos en vitrine', icon: mdiStarOutline, free: String(free.featuredPhotos), premium: String(premium.featuredPhotos) },
  { label: 'Adresses en vitrine', icon: mdiSilverwareForkKnife, free: String(free.topAddresses), premium: String(premium.topAddresses) },
  { label: "Designs d'album exclusifs", icon: mdiBookshelf, free: '—', premium: 'Oui' },
  { label: 'Badge Premium sur le profil', icon: mdiCrownOutline, free: '—', premium: 'Oui' }
])

const formatDate = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const formatGb = (mb: number) => `${(mb / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Go`

onMounted(async () => {
  try {
    await planStore.refresh()
  } finally {
    useLoaderStore().hide()
  }
})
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
    linear-gradient(135deg, rgb(var(--v-theme-pmForest)) 0%, rgb(var(--v-theme-primary)) 55%, rgb(var(--v-theme-pmSage)) 100%);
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

.premium-compare {
  margin-top: 24px;
  border-radius: var(--pm-radius-xl);
  border: 1px solid rgba(var(--v-border-color), 0.15);
  overflow: hidden;
  background: rgb(var(--v-theme-surface));
}

.premium-compare__head,
.premium-compare__row {
  display: grid;
  grid-template-columns: 1.6fr 1fr 1.2fr;
  align-items: center;
  gap: 10px;
  padding: 12px 18px;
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
  grid-column: 1 / -1;
  margin-top: -4px;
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

@media (max-width: 600px) {
  .premium-compare__head,
  .premium-compare__row {
    grid-template-columns: 1.4fr 0.8fr 1fr;
    padding: 10px 12px;
  }

  .premium-compare__label {
    font-size: var(--pm-text-sm);
  }

  .premium-compare__hint {
    font-size: 0.65rem;
  }

  .premium-compare__value {
    font-size: var(--pm-text-sm);
  }
}
</style>
