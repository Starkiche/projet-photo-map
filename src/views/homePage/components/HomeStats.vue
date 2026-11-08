<template>
  <div class="stats-page" :class="{ 'stats-page--ready': isReady, 'stats-page--embedded': embedded }">
    <!-- En-tête : à qui sont ces statistiques + chiffres clés (compteurs animés). Onglet du profil :
         chiffres seuls, l'identité est déjà dans l'en-tête du profil. -->
    <section class="stats-hero">
      <div class="stats-hero__glow stats-hero__glow--a" />
      <div class="stats-hero__glow stats-hero__glow--b" />

      <div v-if="!embedded" class="stats-hero__identity">
        <v-avatar size="64" color="primary" class="stats-hero__avatar">
          <v-img v-if="profile?.avatarUrl" :src="profile.avatarUrl" :alt="displayName" cover />
          <span v-else class="pm-text-2xl font-weight-bold text-white">{{ initial }}</span>
        </v-avatar>
        <div class="stats-hero__titles">
          <div class="stats-hero__eyebrow">
            <v-icon :icon="mdiChartBox" size="14" />
            Statistiques
          </div>
          <h1 class="stats-hero__title">{{ pageTitle }}</h1>
        </div>
      </div>

      <div v-if="kpis.length" class="stats-hero__kpis">
        <div v-for="(kpi, index) in kpis" :key="kpi.label" class="stats-kpi" :style="{ animationDelay: `${120 + index * 70}ms` }">
          <v-icon :icon="kpi.icon" size="20" class="stats-kpi__icon" />
          <div class="stats-kpi__value">{{ formatNumber(animatedKpis[index] ?? 0) }}</div>
          <div class="stats-kpi__label">{{ kpi.label }}</div>
        </div>
      </div>
    </section>

    <div v-if="isLoading" class="d-flex justify-center py-12">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <EmptyState
      v-else-if="isEmpty"
      :icon="mdiChartBoxOutline"
      title="Pas encore de statistiques"
      :subtitle="
        isOwnProfile
          ? 'Ajoutez des albums, des photos ou des adresses pour voir vos statistiques apparaître ici.'
          : 'Pas encore assez de contenu visible pour générer des statistiques.'
      "
    />

    <template v-else-if="stats">
      <!-- Les "records" : une info forte par carte, mise en scène en grand. -->
      <div v-if="highlights.length" class="stats-highlights">
        <div
          v-for="(h, index) in highlights"
          :key="h.label"
          class="stats-highlight"
          :style="{ animationDelay: `${200 + index * 80}ms` }"
        >
          <div class="stats-highlight__visual">
            <img v-if="h.flag" :src="h.flag" alt="" class="stats-highlight__flag" />
            <v-icon v-else :icon="h.icon" size="24" />
          </div>
          <div class="stats-highlight__text">
            <div class="stats-highlight__label">{{ h.label }}</div>
            <div class="stats-highlight__value">{{ h.value }}</div>
            <div class="stats-highlight__detail">{{ h.detail }}</div>
          </div>
        </div>
      </div>

      <!-- ===== Photos ===== -->
      <div class="stats-section-title">
        <span class="stats-section-title__icon"><v-icon :icon="mdiCameraOutline" size="20" /></span>
        <div>
          <div class="stats-section-title__text">Photos & albums</div>
          <div class="stats-section-title__hint">Où et comment {{ isOwnProfile ? 'vous photographiez' : 'cette personne photographie' }}</div>
        </div>
      </div>

      <div class="stats-grid stats-grid--two">
        <!-- Pays les plus photographiés : classement avec rang, drapeau, barre. -->
        <article v-if="stats.topCountries.length" class="stats-card stats-card--wide">
          <header class="stats-card__header">
            <h3 class="stats-card__title">Pays les plus photographiés</h3>
            <span class="stats-card__badge">{{ stats.totalCountriesVisited }} pays au total</span>
          </header>
          <ol class="stats-ranking">
            <li v-for="(c, index) in stats.topCountries" :key="c.name" class="stats-ranking__row">
              <span class="stats-ranking__rank" :class="`stats-ranking__rank--${index + 1}`">{{ index + 1 }}</span>
              <img v-if="flagFor(c.name)" :src="flagFor(c.name)" width="24" height="18" class="stats-ranking__flag" alt="" />
              <span v-else class="stats-ranking__flag stats-ranking__flag--empty" />
              <div class="stats-ranking__body">
                <div class="stats-ranking__line">
                  <span class="stats-ranking__name">{{ c.name }}</span>
                  <span class="stats-ranking__count">{{ formatNumber(c.photoCount) }} photo{{ c.photoCount > 1 ? 's' : '' }}</span>
                </div>
                <div class="stats-bar">
                  <div class="stats-bar__fill" :style="barStyle(barPct(c.photoCount, maxCountryPhotos), index)" />
                </div>
              </div>
            </li>
          </ol>
        </article>

        <!-- Cadrage : barre empilée + formes proportionnelles. -->
        <article class="stats-card">
          <header class="stats-card__header">
            <h3 class="stats-card__title">Style de cadrage</h3>
          </header>
          <div class="stats-framing">
            <div v-for="f in framings" :key="f.label" class="stats-framing__item" :class="{ 'stats-framing__item--top': f.isTop }">
              <div class="stats-framing__shape-box">
                <div class="stats-framing__shape" :style="{ width: `${f.w}px`, height: `${f.h}px` }" />
              </div>
              <div class="stats-framing__pct">{{ f.pct }}%</div>
              <div class="stats-framing__label">{{ f.label }}</div>
            </div>
          </div>
          <div class="stats-stack">
            <div
              v-for="(f, index) in framings"
              :key="f.label"
              class="stats-stack__segment"
              :style="{ width: isReady ? `${f.pct}%` : '0%', opacity: 1 - index * 0.28 }"
            />
          </div>
        </article>

        <!-- Appareils : liste avec part relative. -->
        <article v-if="stats.topCameraModels.length" class="stats-card">
          <header class="stats-card__header">
            <h3 class="stats-card__title">Appareils les plus utilisés</h3>
          </header>
          <ul class="stats-devices">
            <li v-for="(m, index) in stats.topCameraModels" :key="m.model" class="stats-devices__row">
              <span class="stats-devices__icon" :class="{ 'stats-devices__icon--top': index === 0 }">
                <v-icon :icon="isSmartphoneModel(m.model) ? mdiCellphone : mdiCamera" size="18" />
              </span>
              <div class="stats-devices__body">
                <div class="stats-ranking__line">
                  <span class="stats-devices__name">{{ m.model }}</span>
                  <span class="stats-ranking__count">{{ formatNumber(m.count) }}</span>
                </div>
                <div class="stats-bar stats-bar--thin">
                  <div class="stats-bar__fill" :style="barStyle(barPct(m.count, maxCameraCount), index)" />
                </div>
              </div>
            </li>
          </ul>
        </article>

        <!-- Style photographique (EXIF) : une tuile par réglage, valeur phare en grand. -->
        <article class="stats-card stats-card--full">
          <header class="stats-card__header">
            <h3 class="stats-card__title">Style photographique</h3>
            <span v-if="stats.exif.hasEnoughExifData" class="stats-card__badge">
              d'après {{ formatNumber(stats.exif.sampleSize) }} photo{{ stats.exif.sampleSize > 1 ? 's' : '' }}
            </span>
          </header>
          <p v-if="!stats.exif.hasEnoughExifData" class="stats-card__empty">
            Pas encore assez de données techniques (ISO, ouverture, focale) — elles apparaîtront au fil des prochaines photos
            ajoutées.
          </p>
          <div v-else class="stats-exif">
            <div v-for="e in exifTiles" :key="e.key" class="stats-exif__tile">
              <div class="stats-exif__head">
                <span class="stats-exif__icon"><v-icon :icon="e.icon" size="18" /></span>
                <span class="stats-exif__name">{{ e.name }}</span>
                <v-menu location="top" max-width="1000" content-class="exif-info-tooltip" :close-on-content-click="false">
                  <template #activator="{ props: menuProps }">
                    <button v-bind="menuProps" type="button" class="stats-exif__info" :aria-label="`À propos : ${e.name}`">
                      <v-icon :icon="mdiInformationOutline" size="16" />
                    </button>
                  </template>
                  <div class="exif-tooltip-content">
                    <BaseTypography :text="e.help" :variant="ITypographyVariant.caption" />
                    <img :src="explicationsImg" alt="Schéma : sensibilité ISO, focale, vitesse d'obturation, ouverture" class="exif-tooltip-img" />
                  </div>
                </v-menu>
              </div>
              <div class="stats-exif__headline">{{ e.headline }}</div>
              <div class="stats-exif__caption">{{ e.caption }}</div>
              <div v-if="e.buckets" class="stats-exif__buckets">
                <div
                  v-for="b in e.buckets"
                  :key="b.label"
                  class="stats-exif__bucket"
                  :class="{ 'stats-exif__bucket--top': b.pct === e.topPct && b.pct > 0 }"
                >
                  <span class="stats-exif__bucket-label">{{ b.label }}</span>
                  <div class="stats-bar stats-bar--thin">
                    <div class="stats-bar__fill" :style="barStyle(b.pct, 0)" />
                  </div>
                  <span class="stats-exif__bucket-pct">{{ b.pct }}%</span>
                </div>
              </div>
              <div v-else class="stats-exif__aperture">
                <span v-for="n in 5" :key="n" class="stats-exif__blade" :style="{ transform: `rotate(${n * 72}deg)` }" />
              </div>
            </div>
          </div>
        </article>
      </div>

      <!-- ===== Adresses ===== -->
      <template v-if="stats.addressStats.totalAddresses > 0">
        <div class="stats-section-title">
          <span class="stats-section-title__icon"><v-icon :icon="mdiSilverwareForkKnife" size="20" /></span>
          <div>
            <div class="stats-section-title__text">Adresses</div>
            <div class="stats-section-title__hint">
              {{ formatNumber(stats.addressStats.totalAddresses) }} adresse{{ stats.addressStats.totalAddresses > 1 ? 's' : '' }}
              enregistrée{{ stats.addressStats.totalAddresses > 1 ? 's' : '' }}
            </div>
          </div>
        </div>

        <div class="stats-grid">
          <article v-if="stats.addressStats.topCountries.length" class="stats-card">
            <header class="stats-card__header">
              <h3 class="stats-card__title">Pays les plus enregistrés</h3>
            </header>
            <ol class="stats-ranking">
              <li v-for="(c, index) in stats.addressStats.topCountries" :key="c.name" class="stats-ranking__row">
                <span class="stats-ranking__rank" :class="`stats-ranking__rank--${index + 1}`">{{ index + 1 }}</span>
                <img v-if="flagFor(c.name)" :src="flagFor(c.name)" width="24" height="18" class="stats-ranking__flag" alt="" />
                <span v-else class="stats-ranking__flag stats-ranking__flag--empty" />
                <div class="stats-ranking__body">
                  <div class="stats-ranking__line">
                    <span class="stats-ranking__name">{{ c.name }}</span>
                    <span class="stats-ranking__count">{{ c.count }}</span>
                  </div>
                  <div class="stats-bar stats-bar--thin">
                    <div class="stats-bar__fill" :style="barStyle(barPct(c.count, maxAddressCountryCount), index)" />
                  </div>
                </div>
              </li>
            </ol>
          </article>

          <article v-if="stats.addressStats.topCities.length" class="stats-card">
            <header class="stats-card__header">
              <h3 class="stats-card__title">Villes les plus enregistrées</h3>
            </header>
            <ol class="stats-ranking">
              <li v-for="(c, index) in stats.addressStats.topCities" :key="c.name" class="stats-ranking__row">
                <span class="stats-ranking__rank" :class="`stats-ranking__rank--${index + 1}`">{{ index + 1 }}</span>
                <div class="stats-ranking__body">
                  <div class="stats-ranking__line">
                    <span class="stats-ranking__name">{{ c.name }}</span>
                    <span class="stats-ranking__count">{{ c.count }}</span>
                  </div>
                  <div class="stats-bar stats-bar--thin">
                    <div class="stats-bar__fill" :style="barStyle(barPct(c.count, maxAddressCityCount), index)" />
                  </div>
                </div>
              </li>
            </ol>
          </article>

          <!-- Types de lieux : tuiles colorées (couleur du type), taille du chiffre selon le poids. -->
          <article v-if="stats.addressStats.topTypes.length" class="stats-card">
            <header class="stats-card__header">
              <h3 class="stats-card__title">Types de lieux</h3>
            </header>
            <div class="stats-types">
              <div v-for="t in stats.addressStats.topTypes" :key="t.type" class="stats-types__tile">
                <v-avatar size="36" :color="getAdresseTypeConfig(t.type as IAdresseType).vuetifyColor" variant="tonal">
                  <v-icon :icon="getAdresseTypeConfig(t.type as IAdresseType).icon" size="18" />
                </v-avatar>
                <div class="stats-types__text">
                  <span class="stats-types__count">{{ t.count }}</span>
                  <span class="stats-types__name">{{ t.type }}</span>
                </div>
              </div>
            </div>
          </article>
        </div>
      </template>
    </template>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import EmptyState from '@/components/app/EmptyState.vue'
import { buildCountryCodeLookup, getFlagUrl } from '@/helpers/Flag.helper'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { getAllPays } from '@/services/paysService'
import { usersService, type ProfileStats, type PublicProfile } from '@/services/usersService'
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import type { IAdresseType } from '@/views/adressesPage/interfaces/IAdresseType'
import explicationsImg from '@/assets/images/explications_appareil_photo.png'
import {
  mdiBagSuitcaseOutline,
  mdiCalendarStar,
  mdiCamera,
  mdiCameraIris,
  mdiCameraOutline,
  mdiCellphone,
  mdiChartBox,
  mdiChartBoxOutline,
  mdiEarth,
  mdiImageMultipleOutline,
  mdiInformationOutline,
  mdiMagnify,
  mdiSilverwareForkKnife,
  mdiTimerOutline,
  mdiWeatherSunny
} from '@mdi/js'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

// Page dédiée /u/:username/stats (entrée "Statistiques" du menu du profil), et onglet Statistiques
// du profil (`embedded`, HomePage.vue).
const { username, embedded = false } = defineProps<{ username: string; embedded?: boolean }>()

const authStore = useAuthStore()
const isOwnProfile = computed(() => authStore.currentUsername === username)

// Profil chargé à part (avatar, nom d'affichage, compteurs photos/albums) : la page s'affiche même
// s'il échoue (repli sur le username, KPI correspondants masqués).
const profile = ref<PublicProfile | null>(null)
const displayName = computed(() => profile.value?.displayName || profile.value?.username || username)
const initial = computed(() => (displayName.value || '?').charAt(0).toUpperCase())
const pageTitle = computed(() => (isOwnProfile.value ? 'Mes statistiques' : `Statistiques de ${displayName.value}`))

const isLoading = ref(true)
// Passe à vrai juste après le premier rendu des données : déclenche les animations (barres qui se
// remplissent, compteurs).
const isReady = ref(false)
const stats = ref<ProfileStats>()
// Code drapeau d'un nom de pays (correspondance tolérante : « Etats-Unis », « Écosse »…).
const countryCodeOf = ref<(name?: string) => string | undefined>(() => undefined)

const isEmpty = computed(
  () =>
    !stats.value ||
    (stats.value.topCountries.length === 0 &&
      stats.value.topCameraModels.length === 0 &&
      stats.value.mostActiveYear === null &&
      stats.value.addressStats.totalAddresses === 0)
)

const formatNumber = (n: number) => Math.round(n).toLocaleString('fr-FR')

// --- Chiffres clés de l'en-tête ---
const kpis = computed(() => {
  const list: { label: string; value: number; icon: string }[] = []
  if (profile.value) {
    list.push({ label: 'Photos', value: profile.value.photoCount, icon: mdiImageMultipleOutline })
    list.push({ label: 'Albums', value: profile.value.voyageCount, icon: mdiBagSuitcaseOutline })
  }
  if (stats.value) {
    list.push({ label: 'Pays', value: stats.value.totalCountriesVisited, icon: mdiEarth })
    list.push({ label: 'Adresses', value: stats.value.addressStats.totalAddresses, icon: mdiSilverwareForkKnife })
  }
  return list
})

// Compteurs animés (0 → valeur, easing out) une fois les données reçues.
const animatedKpis = ref<number[]>([])
let rafId = 0
const animateKpis = () => {
  const targets = kpis.value.map((k) => k.value)
  const duration = 1100
  const start = performance.now()
  const step = (now: number) => {
    const t = Math.min(1, (now - start) / duration)
    const eased = 1 - Math.pow(1 - t, 3)
    animatedKpis.value = targets.map((v) => v * eased)
    if (t < 1) rafId = requestAnimationFrame(step)
  }
  cancelAnimationFrame(rafId)
  rafId = requestAnimationFrame(step)
}
onBeforeUnmount(() => cancelAnimationFrame(rafId))

// --- Records ---
const highlights = computed(() => {
  const s = stats.value
  if (!s) return []
  const list: { label: string; value: string; detail: string; icon: string; flag?: string }[] = []
  const topCountry = s.topCountries[0]
  if (topCountry) {
    const code = countryCodeOf.value(topCountry.name)
    list.push({
      label: 'Pays le plus photographié',
      value: topCountry.name,
      detail: `${formatNumber(topCountry.photoCount)} photo${topCountry.photoCount > 1 ? 's' : ''}`,
      icon: mdiEarth,
      flag: code ? `https://flagcdn.com/w80/${code.toLowerCase()}.png` : undefined
    })
  }
  if (s.mostActiveYear) {
    list.push({
      label: 'Année la plus active',
      value: String(s.mostActiveYear.year),
      detail: `${formatNumber(s.mostActiveYear.photoCount)} photo${s.mostActiveYear.photoCount > 1 ? 's' : ''}`,
      icon: mdiCalendarStar
    })
  }
  const topCamera = s.topCameraModels[0]
  if (topCamera) {
    list.push({
      label: 'Appareil fétiche',
      value: topCamera.model,
      detail: `${formatNumber(topCamera.count)} photo${topCamera.count > 1 ? 's' : ''}`,
      icon: isSmartphoneModel(topCamera.model) ? mdiCellphone : mdiCamera
    })
  }
  return list
})

// --- Barres ---
const maxOf = (values: number[]) => Math.max(1, ...values)
const maxCountryPhotos = computed(() => maxOf(stats.value?.topCountries.map((c) => c.photoCount) ?? []))
const maxCameraCount = computed(() => maxOf(stats.value?.topCameraModels.map((m) => m.count) ?? []))
const maxAddressCountryCount = computed(() => maxOf(stats.value?.addressStats.topCountries.map((c) => c.count) ?? []))
const maxAddressCityCount = computed(() => maxOf(stats.value?.addressStats.topCities.map((c) => c.count) ?? []))
const barPct = (value: number, max: number) => Math.round((value / max) * 100)
// Largeur à 0 avant `isReady` (transition CSS), léger décalage par rang pour un remplissage en cascade.
const barStyle = (pct: number, index: number) => ({
  width: isReady.value ? `${pct}%` : '0%',
  transitionDelay: `${index * 60}ms`
})

// --- Cadrage : formes à l'échelle (le plus fréquent en premier) ---
const framings = computed(() => {
  const o = stats.value?.orientation
  if (!o) return []
  const list = [
    { label: 'Paysage', pct: o.landscapePct, w: 46, h: 32 },
    { label: 'Portrait', pct: o.portraitPct, w: 30, h: 44 },
    { label: 'Carré', pct: o.squarePct, w: 36, h: 36 }
  ].filter((f) => f.label !== 'Carré' || f.pct > 0)
  const top = Math.max(...list.map((f) => f.pct))
  return list.sort((a, b) => b.pct - a.pct).map((f) => ({ ...f, isTop: f.pct === top && top > 0 }))
})

// --- EXIF ---
const dominant = (buckets: { label: string; pct: number }[]) => buckets.reduce((a, b) => (b.pct > a.pct ? b : a), buckets[0]!)
const exifTiles = computed(() => {
  const e = stats.value?.exif
  if (!e) return []
  const tiles: {
    key: string
    name: string
    icon: string
    help: string
    headline: string
    caption: string
    buckets?: { label: string; pct: number }[]
    topPct?: number
  }[] = []
  if (e.iso) {
    tiles.push({
      key: 'iso',
      name: 'Sensibilité ISO',
      icon: mdiWeatherSunny,
      help: "L'ISO détermine la sensibilité du capteur à la lumière : plus il est élevé, plus l'image est lumineuse — mais plus il y a de bruit numérique.",
      headline: `ISO ${formatNumber(e.iso.avg)}`,
      caption: 'en moyenne',
      buckets: e.iso.buckets,
      topPct: dominant(e.iso.buckets).pct
    })
  }
  if (e.focalLength) {
    tiles.push({
      key: 'focal',
      name: 'Focale',
      icon: mdiMagnify,
      help: "La focale détermine l'angle de champ et le niveau de zoom, en millimètres (mm) : une focale courte donne un angle large, une focale longue rapproche le sujet (zoom).",
      headline: `${formatNumber(e.focalLength.avg)} mm`,
      caption: 'en moyenne',
      buckets: e.focalLength.buckets,
      topPct: dominant(e.focalLength.buckets).pct
    })
  }
  if (e.shutterSpeed) {
    const top = dominant(e.shutterSpeed.buckets)
    tiles.push({
      key: 'shutter',
      name: "Vitesse d'obturation",
      icon: mdiTimerOutline,
      help: "La vitesse d'obturation détermine combien de temps le capteur est exposé à la lumière : rapide fige le mouvement, lente le floute (mais capte plus de lumière).",
      headline: top.label,
      caption: 'le plus souvent',
      buckets: e.shutterSpeed.buckets,
      topPct: top.pct
    })
  }
  if (e.aperture) {
    tiles.push({
      key: 'aperture',
      name: 'Ouverture',
      icon: mdiCameraIris,
      help: "L'ouverture du diaphragme détermine la quantité de lumière qui entre dans l'objectif, en f/ : plus le chiffre est petit, plus l'ouverture est grande (flou d'arrière-plan).",
      headline: `f/${e.aperture.mostCommon}`,
      caption: 'la plus fréquente'
    })
  }
  return tiles
})

const flagFor = (countryName: string): string | undefined => {
  const code = countryCodeOf.value(countryName)
  return code ? getFlagUrl(code) : undefined
}

// Heuristique sur le tag EXIF "Model" (seule info dispo — le fabricant n'est pas extrait/stocké
// séparément) : reconnaît les marques/gammes de smartphones les plus courantes pour choisir la
// bonne icône. Best-effort par nature (un boîtier au nom inconnu retombe sur l'icône appareil
// photo), pas une détection garantie à 100%.
const SMARTPHONE_MODEL_PATTERN =
  /iphone|ipad|pixel|galaxy|sm-[a-z0-9]|redmi|xiaomi|poco|oneplus|huawei|honor|realme|oppo|find x|vivo|nokia|moto g|motorola|xperia/i

const isSmartphoneModel = (model: string): boolean => SMARTPHONE_MODEL_PATTERN.test(model)

onMounted(async () => {
  try {
    const [statsResult, pays, profileResult] = await Promise.all([
      usersService.getStats(username),
      getAllPays(),
      usersService.getByUsername(username).catch(() => null)
    ])
    stats.value = statsResult
    countryCodeOf.value = buildCountryCodeLookup(pays)
    profile.value = profileResult
  } finally {
    isLoading.value = false
    // Loader global affiché par le routeur à chaque navigation : à chaque page de le masquer.
    useLoaderStore().hide()
  }
  // Deux frames : laisser le navigateur peindre l'état "vide" avant de lancer les transitions.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      isReady.value = true
      animateKpis()
    })
  )
})
</script>

<style scoped>
.stats-page {
  --stats-radius: 20px;
  --stats-border: rgba(var(--v-border-color), var(--v-border-opacity));
  --stats-muted: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
  --stats-track: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  --stats-tint: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  max-width: 1120px;
  margin: 0 auto;
  padding: 24px 20px 64px;
}

/* Onglet du profil : la colonne du profil a déjà ses marges ; chiffres clés sans l'identité. */
.stats-page.stats-page--embedded {
  padding: 0 0 24px;
}

.stats-page--embedded .stats-hero__kpis {
  margin-top: 0;
}

/* ---------- En-tête ---------- */
.stats-hero {
  position: relative;
  overflow: hidden;
  border-radius: var(--pm-radius-xl);
  padding: 28px;
  color: rgb(var(--v-theme-pmWhite));
  background:
    radial-gradient(120% 140% at 0% 0%, rgba(var(--v-theme-pmWhite), var(--pm-alpha-12)) 0%, transparent 55%),
    linear-gradient(135deg, rgb(var(--v-theme-pmForest)) 0%, rgb(var(--v-theme-primary)) 55%, rgb(var(--v-theme-pmSage)) 100%);
  box-shadow: var(--pm-shadow-lg);
}

.stats-hero__glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(40px);
  pointer-events: none;
}

.stats-hero__glow--a {
  width: 260px;
  height: 260px;
  right: -60px;
  top: -90px;
  background: rgba(var(--v-theme-pmMint), var(--pm-alpha-35));
}

.stats-hero__glow--b {
  width: 200px;
  height: 200px;
  left: 30%;
  bottom: -120px;
  background: rgba(var(--v-theme-pmHoney), var(--pm-alpha-18));
}

.stats-hero__identity {
  position: relative;
  display: flex;
  align-items: center;
  gap: 16px;
}

.stats-hero__avatar {
  border: 3px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-90));
  box-shadow: var(--pm-shadow-strong);
  flex-shrink: 0;
}

.stats-hero__titles {
  min-width: 0;
}

.stats-hero__eyebrow {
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

.stats-hero__title {
  margin: 6px 0 2px;
  font-size: clamp(1.5rem, 3.4vw, 2.1rem);
  font-weight: 800;
  line-height: 1.15;
  letter-spacing: -0.01em;
  overflow-wrap: anywhere;
}

.stats-hero__kpis {
  position: relative;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 12px;
  margin-top: 24px;
}

.stats-kpi {
  padding: 14px 16px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-pmWhite), var(--pm-alpha-12));
  border: 1px solid rgba(var(--v-theme-pmWhite), var(--pm-alpha-18));
  backdrop-filter: blur(6px);
  animation: stats-rise 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.stats-kpi__icon {
  opacity: var(--pm-alpha-75);
}

.stats-kpi__value {
  margin-top: 6px;
  font-size: var(--pm-text-3xl);
  font-weight: 800;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.stats-kpi__label {
  margin-top: 4px;
  font-size: var(--pm-text-xs);
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: var(--pm-alpha-75);
}

/* ---------- Records ---------- */
.stats-highlights {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
  gap: 14px;
  margin-top: 18px;
}

.stats-highlight {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 18px;
  border-radius: var(--stats-radius);
  border: 1px solid var(--stats-border);
  background: rgb(var(--v-theme-surface));
  animation: stats-rise 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.stats-highlight__visual {
  width: 56px;
  height: 56px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: var(--pm-radius-lg);
  background: var(--stats-tint);
  color: rgb(var(--v-theme-primary));
  overflow: hidden;
}

.stats-highlight__flag {
  width: 40px;
  height: auto;
  border-radius: var(--pm-radius-xs);
  box-shadow: var(--pm-shadow-sm);
}

.stats-highlight__text {
  min-width: 0;
}

.stats-highlight__label {
  font-size: var(--pm-text-2xs);
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--stats-muted);
}

.stats-highlight__value {
  font-size: var(--pm-text-xl);
  font-weight: 800;
  line-height: 1.2;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stats-highlight__detail {
  font-size: var(--pm-text-sm);
  color: var(--stats-muted);
}

/* ---------- Titres de section ---------- */
.stats-section-title {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 40px 0 16px;
}

.stats-section-title__icon {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border-radius: var(--pm-radius-md);
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  flex-shrink: 0;
}

.stats-section-title__text {
  font-size: var(--pm-text-2xl);
  font-weight: 800;
  line-height: 1.2;
}

.stats-section-title__hint {
  font-size: var(--pm-text-md);
  color: var(--stats-muted);
}

/* ---------- Cartes ---------- */
.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(300px, 100%), 1fr));
  gap: 16px;
}

/* Section Photos : 2 colonnes fixes (jamais 3, même en très large), 1 sur mobile. */
.stats-grid--two {
  grid-template-columns: minmax(0, 1fr);
}

@media (min-width: 560px) {
  .stats-grid--two {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.stats-card {
  padding: 20px;
  border-radius: var(--stats-radius);
  border: 1px solid var(--stats-border);
  background: rgb(var(--v-theme-surface));
  min-width: 0;
  transition:
    box-shadow 0.25s ease,
    transform 0.25s ease;
}

.stats-card:hover {
  box-shadow: var(--pm-shadow-lg);
}

/* "Pays les plus photographiés" et "Style photographique" toujours seuls sur leur ligne ;
   cadrage + appareils se partagent la ligne du milieu (2 colonnes dès que la place le permet). */
.stats-card--full,
.stats-card--wide {
  grid-column: 1 / -1;
}

.stats-card__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.stats-card__title {
  margin: 0;
  font-size: var(--pm-text-lg);
  font-weight: 700;
}

.stats-card__badge {
  padding: 3px 10px;
  border-radius: var(--pm-radius-pill);
  background: var(--stats-tint);
  color: rgb(var(--v-theme-primary));
  font-size: var(--pm-text-xs);
  font-weight: 700;
}

.stats-card__empty {
  margin: 0;
  font-size: var(--pm-text-md);
  font-style: italic;
  color: var(--stats-muted);
}

/* ---------- Barres ---------- */
.stats-bar {
  height: 8px;
  border-radius: var(--pm-radius-pill);
  background: var(--stats-track);
  overflow: hidden;
}

.stats-bar--thin {
  height: 6px;
}

.stats-bar__fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, rgba(var(--v-theme-primary), var(--pm-alpha-60)), rgb(var(--v-theme-primary)));
  transition: width 0.9s cubic-bezier(0.2, 0.8, 0.2, 1);
}

/* ---------- Classements ---------- */
.stats-ranking {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.stats-ranking__row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stats-ranking__rank {
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 50%;
  font-size: var(--pm-text-xs);
  font-weight: 800;
  background: var(--stats-track);
  color: var(--stats-muted);
}

/* Podium : or / argent / bronze. */
.stats-ranking__rank--1 {
  background: linear-gradient(135deg, rgb(var(--v-theme-pmGoldLight)), rgb(var(--v-theme-pmYellow)));
  color: rgb(var(--v-theme-pmUmber));
}

.stats-ranking__rank--2 {
  background: linear-gradient(135deg, rgb(var(--v-theme-pmMist)), rgb(var(--v-theme-pmSilver)));
  color: rgb(var(--v-theme-pmGraphite));
}

.stats-ranking__rank--3 {
  background: linear-gradient(135deg, rgb(var(--v-theme-pmTan)), rgb(var(--v-theme-pmRust)));
  color: rgb(var(--v-theme-pmUmber));
}

.stats-ranking__flag {
  width: 24px;
  height: 18px;
  flex-shrink: 0;
  border-radius: var(--pm-radius-xs);
  object-fit: cover;
  box-shadow: var(--pm-shadow-sm);
}

.stats-ranking__flag--empty {
  background: var(--stats-track);
  box-shadow: none;
}

.stats-ranking__body {
  flex: 1;
  min-width: 0;
}

.stats-ranking__line {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}

.stats-ranking__name {
  font-weight: 600;
  font-size: var(--pm-text-md);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stats-ranking__count {
  flex-shrink: 0;
  font-size: var(--pm-text-sm);
  font-weight: 600;
  color: var(--stats-muted);
  font-variant-numeric: tabular-nums;
}

/* ---------- Cadrage ---------- */
.stats-framing {
  display: flex;
  justify-content: space-around;
  gap: 8px;
  text-align: center;
}

.stats-framing__shape-box {
  height: 52px;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  margin-bottom: 8px;
}

.stats-framing__shape {
  border-radius: var(--pm-radius-sm);
  border: 2px solid rgba(var(--v-theme-primary), var(--pm-alpha-50));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.stats-framing__item--top .stats-framing__shape {
  border-color: rgb(var(--v-theme-primary));
  background: linear-gradient(160deg, rgba(var(--v-theme-primary), var(--pm-alpha-90)), rgb(var(--v-theme-primary)));
  box-shadow: var(--pm-shadow-primary);
}

.stats-framing__pct {
  font-size: var(--pm-text-2xl);
  font-weight: 800;
  line-height: 1.1;
  color: var(--stats-muted);
}

.stats-framing__item--top .stats-framing__pct {
  color: rgb(var(--v-theme-primary));
}

.stats-framing__label {
  font-size: var(--pm-text-xs);
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--stats-muted);
}

.stats-stack {
  display: flex;
  height: 10px;
  margin-top: 18px;
  border-radius: var(--pm-radius-pill);
  overflow: hidden;
  background: var(--stats-track);
}

.stats-stack__segment {
  height: 100%;
  background: rgb(var(--v-theme-primary));
  transition: width 0.9s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.stats-stack__segment + .stats-stack__segment {
  border-left: 2px solid rgb(var(--v-theme-surface));
}

/* ---------- Appareils ---------- */
.stats-devices {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.stats-devices__row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stats-devices__icon {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: var(--pm-radius-md);
  background: var(--stats-track);
  color: var(--stats-muted);
}

.stats-devices__icon--top {
  background: var(--stats-tint);
  color: rgb(var(--v-theme-primary));
}

.stats-devices__body {
  flex: 1;
  min-width: 0;
}

.stats-devices__name {
  font-weight: 600;
  font-size: var(--pm-text-md);
  overflow-wrap: anywhere;
}

/* ---------- EXIF ---------- */
.stats-exif {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(230px, 100%), 1fr));
  gap: 14px;
}

.stats-exif__tile {
  position: relative;
  padding: 16px;
  border-radius: var(--pm-radius-lg);
  background: linear-gradient(180deg, var(--stats-tint), transparent 70%);
  border: 1px solid var(--stats-border);
  overflow: hidden;
}

.stats-exif__head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.stats-exif__icon {
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border-radius: var(--pm-radius-sm);
  background: rgb(var(--v-theme-primary));
  color: rgb(var(--v-theme-pmWhite));
  flex-shrink: 0;
}

.stats-exif__name {
  flex: 1;
  font-size: var(--pm-text-sm);
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--stats-muted);
}

.stats-exif__info {
  display: grid;
  place-items: center;
  padding: 0;
  border: none;
  background: none;
  color: var(--stats-muted);
  cursor: pointer;
}

.stats-exif__info:hover {
  color: rgb(var(--v-theme-primary));
}

.stats-exif__headline {
  margin-top: 14px;
  font-size: var(--pm-text-3xl);
  font-weight: 800;
  line-height: 1.1;
  color: rgb(var(--v-theme-primary));
}

.stats-exif__caption {
  font-size: var(--pm-text-xs);
  color: var(--stats-muted);
  margin-bottom: 12px;
}

.stats-exif__buckets {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.stats-exif__bucket {
  display: grid;
  grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr) 38px;
  align-items: center;
  gap: 8px;
  font-size: var(--pm-text-xs);
  color: var(--stats-muted);
}

.stats-exif__bucket--top {
  color: rgb(var(--v-theme-on-surface));
  font-weight: 700;
}

.stats-exif__bucket-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stats-exif__bucket-pct {
  text-align: right;
  font-variant-numeric: tabular-nums;
}

/* Diaphragme décoratif pour la tuile Ouverture (pas de répartition à afficher). */
.stats-exif__aperture {
  position: relative;
  width: 84px;
  height: 84px;
  margin: 4px auto 0;
  border-radius: 50%;
  border: 3px solid rgba(var(--v-theme-primary), var(--pm-alpha-35));
  overflow: hidden;
}

.stats-exif__blade {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 60px;
  height: 60px;
  margin: -60px 0 0 -8px;
  transform-origin: 8px 60px;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-25));
  border-right: 2px solid rgba(var(--v-theme-primary), var(--pm-alpha-50));
}

/* ---------- Types de lieux ---------- */
.stats-types {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
  gap: 10px;
}

.stats-types__tile {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border-radius: var(--pm-radius-lg);
  border: 1px solid var(--stats-border);
}

.stats-types__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.stats-types__count {
  font-size: var(--pm-text-xl);
  font-weight: 800;
  line-height: 1.1;
}

.stats-types__name {
  font-size: var(--pm-text-xs);
  color: var(--stats-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ---------- Animations ---------- */
@keyframes stats-rise {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .stats-kpi,
  .stats-highlight {
    animation: none;
  }

  .stats-bar__fill,
  .stats-stack__segment {
    transition: none;
  }
}

@media (max-width: 559px) {
  .stats-page {
    padding: 12px 12px 48px;
  }

  .stats-hero {
    padding: 20px;
    border-radius: var(--pm-radius-xl);
  }

  .stats-hero__kpis {
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;
  }

  .stats-kpi__value {
    font-size: var(--pm-text-3xl);
  }

  .stats-card {
    padding: 16px;
  }
}
</style>

<!-- Non scoped : le contenu d'un v-menu Vuetify est téléporté hors de cet arbre de composant,
     les styles `scoped` ci-dessus ne peuvent donc pas l'atteindre (même contrainte que
     `.tooltip-white` dans BaseToolTip.vue). Fond blanc plutôt que le fond sombre par défaut de
     Vuetify : nécessaire pour que le schéma (image) et le texte restent lisibles. -->
<style>
.exif-info-tooltip {
  background: white !important;
  padding: 0 !important;
  box-shadow: var(--pm-shadow-md) !important;
  border: 1px solid rgba(var(--v-theme-pmBlack), var(--pm-alpha-8)) !important;
}

.exif-tooltip-content {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  /* Largeur forcée (pas juste `max-width` côté v-menu) : sans elle, le contenu se cale sur la
     largeur du texte (court) et le schéma en hérite via `width: 100%`, illisible en pratique. */
  width: min(960px, 95vw);
}

.exif-tooltip-img {
  width: 100%;
  display: block;
  border-radius: var(--pm-radius-sm);
}
</style>
