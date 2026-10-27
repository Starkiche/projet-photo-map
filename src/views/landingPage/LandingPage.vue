<template>
  <div class="landing-page">
    <LandingNav @open-login="openAuthModal" @open-register="goToRegister" />

    <!-- Hero : photo de couverture fournie par l'utilisateur (assets/images/welcomePage) en fond,
         plutôt qu'un aplat de couleur — donne tout de suite une idée du produit avant même la
         première section. La nav (sticky, sibling au-dessus) chevauche ce bloc via
         `margin-top` négatif : elle doit rester en dehors de `.landing-hero__frame` (qui a son
         propre `overflow: hidden` pour le fond zoomé/arrondi) sans quoi `position: sticky` sur la
         nav serait cassé par ce conteneur — un ancêtre `overflow: hidden` empêche un sticky
         descendant de fonctionner. -->
    <div class="landing-hero">
      <div class="landing-hero__frame">
        <div class="landing-hero__bg" :style="{ backgroundImage: `url(${heroCoverImage})` }" />
        <div class="landing-hero__overlay" />
        <div class="landing-hero__content pa-6 pa-md-10 text-center">
          <BaseTypography
            :variant="ITypographyVariant.h1"
            text="Photo Map"
            class="font-weight-bold d-block mb-4 landing-hero__title"
          />
          <BaseTypography
            :variant="ITypographyVariant.h2"
            text="Cartographiez vos voyages, partagez vos photos et vos bonnes adresses."
            class="d-block mb-8 landing-hero__subtitle"
          />
          <div class="d-flex justify-center ga-4 flex-wrap">
            <BaseBtnPrimary text="Se connecter" size="large" @click="openAuthModal" />
            <BaseBtnPrimary
              text="S'inscrire"
              variant="outlined"
              size="large"
              class="landing-hero__btn-outlined"
              @click="goToRegister"
            />
          </div>
        </div>
      </div>
    </div>

    <DevNoticeBanner class="landing-dev-notice" />

    <!-- Fonctionnalités regroupées en 3 chapitres avec un onglet sticky par chapitre (mis en avant
         au scroll via IntersectionObserver) — chaque chapitre garde le motif alterné gauche/droite
         déjà en place. Capture réelle quand elle existe, emplacement "à venir" sinon (cf.
         LandingFeatureShot). -->
    <div class="landing-phases">
      <div class="landing-phase-tabs-wrapper">
        <div class="landing-phase-tabs">
          <button
            v-for="(phase, pi) in phases"
            :key="phase.label"
            type="button"
            class="landing-phase-tabs__btn"
            :class="{ 'landing-phase-tabs__btn--active': activePhase === pi }"
            @click="scrollToPhase(pi)"
          >
            {{ phase.label }}
          </button>
        </div>
      </div>

      <div v-for="(phase, pi) in phases" :key="phase.label" :ref="(el) => setPhaseRef(el, pi)" class="landing-features">
        <div
          v-for="(feature, index) in phase.features"
          :key="feature.title"
          class="feature-row"
          :class="{ 'feature-row--reverse': index % 2 === 1 }"
        >
          <div class="feature-row__text">
            <div class="feature-row__icon">
              <v-icon :icon="feature.icon" size="22" color="primary" />
            </div>
            <BaseTypography
              :variant="ITypographyVariant.h3"
              :text="feature.title"
              class="font-weight-bold d-block mb-3"
            />
            <BaseTypography
              :variant="ITypographyVariant.body1"
              :text="feature.description"
              class="text-medium-emphasis"
            />
          </div>
          <div class="feature-row__shot">
            <LandingFeatureShot
              :icon="feature.icon"
              :label="feature.title"
              :image-src="feature.imageSrc"
              :section-index="feature.sectionIndex"
            />
          </div>
        </div>
      </div>
    </div>

    <div class="pa-6 pa-md-10 d-flex flex-column ga-5">
      <LandingStatCard
        :icon="mdiLockOutline"
        title="Confidentialité optimale"
        subtitle="Vous choisissez qui a accès à chaque album : public, réservé à vos abonnés, ou entièrement privé. Album par album, le contrôle vous revient toujours"
        :pills="privacyPills"
      />
      <LandingStatCard
        :icon="mdiBagSuitcaseOutline"
        tone="blue"
        title="De la place pour toutes vos aventures"
        subtitle="Créez autant d'albums que vous voulez, et stockez jusqu'à 10 Go de photos gratuitement — soit environ 30 000 photos"
        :pills="storagePills"
      />

      <div class="landing-mini-row">
        <LandingStatCard
          :icon="mdiAdvertisementsOff"
          tone="red"
          compact
          title="0 publicité"
          subtitle="Ni bannière, ni pub sponsorisée, nulle part sur le site — vos souvenirs ne sont jamais interrompus par une pub"
        />
        <LandingStatCard
          :icon="mdiDatabaseLockOutline"
          tone="green"
          compact
          title="Vos données restent chez vous"
          subtitle="Vos photos et vos informations ne sont ni revendues ni réutilisées par des tiers : tout reste sur PhotoMap"
        />
      </div>
    </div>

    <ScrollToTopButton />
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import ScrollToTopButton from '@/components/app/ScrollToTopButton.vue'
import DevNoticeBanner from '@/components/app/DevNoticeBanner.vue'
import LandingFeatureShot from './components/LandingFeatureShot.vue'
import LandingNav from './components/LandingNav.vue'
import LandingStatCard from './components/LandingStatCard.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import heroCoverImage from '@/assets/images/welcomePage/couverture_welcome.webp'
import {
  mdiAccountGroup,
  mdiAdvertisementsOff,
  mdiBagSuitcaseOutline,
  mdiCloudOutline,
  mdiDatabaseLockOutline,
  mdiEarth,
  mdiImageMultipleOutline,
  mdiInfinity,
  mdiLockOutline,
  mdiMapMarkerMultipleOutline,
  mdiMapMarkerPath,
  mdiPanoramaVariantOutline,
  mdiSilverwareForkKnife
} from '@mdi/js'
import { onBeforeUnmount, onMounted, ref, type ComponentPublicInstance } from 'vue'

const modalStore = useModalStore()

onMounted(() => {
  useLoaderStore().hide()
})

const openAuthModal = async () => {
  const AuthModal = (await import('@/components/app/AuthModal.vue')).default
  modalStore.open({ component: AuthModal })
}

const goToRegister = () => {
  router.push({ name: RouteName.REGISTER })
}

// `sectionIndex: N` pioche automatiquement toutes les images `welcomeN-*.png` (PC ou SmartPhone
// selon l'appareil, cf. LandingFeatureShot) pour en faire un carrousel — convention définie avec
// l'utilisateur, un dossier par capture ajoutée au fur et à mesure. `imageSrc` reste utilisable
// pour une image statique unique (legacy, ex. la carte des adresses). Ni l'un ni l'autre = la
// section affiche un emplacement "capture à venir".
const phases = [
  {
    label: 'Créez',
    features: [
      {
        icon: mdiPanoramaVariantOutline,
        title: 'Créez facilement vos albums',
        description:
          "Créez un album en quelques clics : retrouvez-y toutes vos photos automatiquement triées. Filtrez votre bibliothèque d'albums par date, destination ou mot-clé pour retomber en un instant sur le bon souvenir.",
        imageSrc: undefined,
        sectionIndex: 0
      },
      {
        icon: mdiMapMarkerPath,
        title: 'Vos albums sur une carte',
        description:
          "Chaque album devient une carte interactive : lieux visités, photos géolocalisées, notes de route. Qu'il s'agisse d'un tour du monde ou d'une simple balade, revivez chaque souvenir comme si vous y étiez.",
        imageSrc: undefined,
        sectionIndex: 1
      }
    ]
  },
  {
    label: 'Explorez',
    features: [
      {
        icon: mdiSilverwareForkKnife,
        title: 'Vos bonnes adresses, toujours sous la main',
        description:
          'Restaurants, bars, spots secrets… gardez une trace de tous les lieux qui valent le détour, notés et localisés sur votre propre carte du monde.',
        imageSrc: undefined,
        sectionIndex: 2
      },
      {
        icon: mdiEarth,
        title: 'Explorez votre monde en 3D',
        description:
          'Toutes vos photos géolocalisées prennent vie sur un globe interactif. Zoomez, tournez, et retrouvez chaque cliché exactement là où il a été pris.',
        imageSrc: undefined,
        sectionIndex: 3
      }
    ]
  },
  {
    label: 'Partagez',
    features: [
      {
        icon: mdiAccountGroup,
        title: 'Une communauté de voyageurs',
        description:
          "Suivez vos amis et d'autres voyageurs, likez et commentez leurs albums, et laissez-vous inspirer pour votre prochaine destination.",
        imageSrc: undefined,
        sectionIndex: 4
      },
      {
        icon: mdiMapMarkerMultipleOutline,
        title: "Des listes d'adresses à partager",
        description:
          'Regroupez vos bonnes adresses par thème (bons petits restos, spots secrets, itinéraire clé en main...) et partagez-les avec la communauté — ou piochez dans celles des autres voyageurs pour préparer votre prochain séjour.',
        imageSrc: undefined,
        sectionIndex: 5
      }
    ]
  }
]

const privacyPills = [
  { label: 'Public', icon: mdiEarth },
  { label: 'Abonnés uniquement', icon: mdiAccountGroup },
  { label: 'Privé (vous uniquement)', icon: mdiLockOutline, highlight: true }
]

// 10 Go de photos, resize max 1400px + compression WebP qualité 82 (cf. backend/src/lib/storage.ts)
// : ~300 Ko par photo en moyenne à ce réglage, d'où l'estimation ~30 000 photos.
const storagePills = [
  { label: 'Albums illimités', icon: mdiInfinity },
  { label: '10 Go offerts', icon: mdiCloudOutline },
  { label: '~30 000 photos', icon: mdiImageMultipleOutline, highlight: true }
]

const activePhase = ref(0)
const phaseEls: (Element | null)[] = []
let observer: IntersectionObserver | null = null

const setPhaseRef = (el: Element | ComponentPublicInstance | null, index: number) => {
  phaseEls[index] = el as Element | null
}

const scrollToPhase = (index: number) => {
  const el = phaseEls[index]
  if (!el) return
  const main = document.getElementById('main')
  const top = (el as HTMLElement).getBoundingClientRect().top + (main?.scrollTop ?? window.scrollY) - 96
  main?.scrollTo({ top, behavior: 'smooth' })
}

onMounted(() => {
  const main = document.getElementById('main')
  observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        const index = phaseEls.findIndex((el) => el === entry.target)
        if (index !== -1) activePhase.value = index
      })
    },
    { root: main, rootMargin: '-45% 0px -45% 0px', threshold: 0 }
  )
  phaseEls.forEach((el) => el && observer?.observe(el))
})

onBeforeUnmount(() => {
  observer?.disconnect()
})
</script>

<style scoped>
.landing-page {
  max-width: 1300px;
  margin: 0 auto;
}

.landing-dev-notice {
  max-width: 760px;
  margin: 24px auto 0;
}

@media (max-width: 800px) {
  .landing-dev-notice {
    margin: 16px 16px 0;
  }
}

.landing-mini-row {
  display: flex;
  gap: 20px;
}

.landing-mini-row > * {
  flex: 1 1 0;
  min-width: 0;
}

@media (max-width: 900px) {
  .landing-mini-row {
    flex-direction: column;
  }
}

.landing-hero {
  position: relative;
  /* Plein écran (demande explicite), casse volontairement le `max-width: 1300px` de
     `.landing-page` — seule la nav (propre max-width interne) reste dans la colonne de lecture. */
  width: 100vw;
  margin-left: calc(50% - 50vw);
  margin-right: calc(50% - 50vw);
}

.landing-hero__frame {
  position: relative;
  overflow: hidden;
  border-radius: 0 0 24px 24px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  /* Plancher (pas une hauteur fixe) : grandit encore si le contenu (titre très long, etc.) en a
     besoin, plutôt que de le laisser déborder. */
  min-height: 720px;
  /* Remonte sous la nav (sticky, sibling précédent hors de ce conteneur `overflow: hidden` — voir
     commentaire template) pour qu'elle paraisse flotter sur la couverture plutôt que d'avoir un
     bandeau vide au-dessus. Valeur = hauteur réelle mesurée de `.landing-nav-wrapper`. */
  margin-top: -92px;
}

/* `background-attachment: fixed` (demande explicite, effet déjà utilisé par le passé sur la
   couverture du profil) : l'image reste ancrée au viewport pendant que le reste du contenu défile
   par-dessus, comme "avalée" au scroll — seule la fenêtre découpée par `.landing-hero__frame`
   (overflow: hidden) en révèle une portion à la fois. Ni `transform` ni `filter` ici : l'un ou
   l'autre sur CET élément (ou un ancêtre) créerait un nouveau contexte de positionnement et
   casserait l'ancrage au viewport — annule alors le zoom léger et le boost de saturation qu'ils
   apportaient. */
.landing-hero__bg {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  background-attachment: fixed;
}

/* Neutre (noir), pas teinté primary : la photo doit rester dans ses vraies couleurs — juste assez
   sombre en haut/bas pour que le texte blanc et la nav restent lisibles par-dessus. */
.landing-hero__overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.45) 0%, rgba(0, 0, 0, 0.15) 40%, rgba(0, 0, 0, 0.55) 100%);
}

.landing-hero__content {
  position: relative;
  padding-top: 7.5rem;
  padding-bottom: 4rem;
}

.landing-hero__title,
.landing-hero__subtitle {
  color: #fff !important;
  text-shadow: 0 2px 12px rgba(0, 0, 0, 0.25);
}

.landing-hero__subtitle {
  max-width: 640px;
  margin-left: auto;
  margin-right: auto;
  opacity: 0.95;
}

.landing-hero__btn-outlined {
  color: white !important;
  border-color: white !important;
}

.landing-phase-tabs-wrapper {
  position: sticky;
  top: 88px;
  z-index: 10;
  display: flex;
  justify-content: center;
  pointer-events: none;
  /* Espace avec la couverture juste au-dessus (demande explicite : les onglets étaient collés à
     l'image) — en haut seulement, `margin-bottom` négatif conservé pour rapprocher la 1ère
     section qui suit. */
  margin-top: 28px;
  margin-bottom: -8px;
}

.landing-phase-tabs {
  display: flex;
  gap: 6px;
  padding: 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(8px);
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1);
  pointer-events: auto;
}

.landing-phase-tabs__btn {
  border: none;
  background: transparent;
  padding: 8px 20px;
  border-radius: 999px;
  font-weight: 700;
  font-size: 0.85rem;
  color: rgb(var(--v-theme-black700));
  cursor: pointer;
  transition:
    background 0.2s ease,
    color 0.2s ease;
}

.landing-phase-tabs__btn--active {
  background: rgb(var(--v-theme-primary));
  color: white;
}

.landing-features {
  padding: 24px 24px 0;
}

.feature-row {
  display: flex;
  align-items: center;
  gap: 56px;
  padding: 40px 0;
}

.feature-row:not(:last-child) {
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
}

.feature-row--reverse {
  flex-direction: row-reverse;
}

/* Répartition volontairement inégale (demande explicite, encore resserrée sur une 2e demande) :
   le texte n'a besoin que de peu de largeur pour rester lisible, la capture profite du reste —
   plutôt qu'un 50/50 qui la rétrécissait sans raison. Cf. aussi `.landing-page` élargi (1100 →
   1300px) pour la même raison. */
.feature-row__text {
  flex: 0 0 24%;
  min-width: 0;
}

.feature-row__shot {
  flex: 1 1 0;
  min-width: 0;
}

.feature-row__icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: rgba(var(--v-theme-primary), 0.1);
  margin-bottom: 16px;
}

@media (max-width: 900px) {
  .landing-hero__frame {
    margin-top: -76px;
  }

  .landing-phase-tabs-wrapper {
    top: 72px;
  }

  .landing-phase-tabs__btn {
    padding: 6px 14px;
    font-size: 0.75rem;
  }

  .feature-row,
  .feature-row--reverse {
    flex-direction: column;
    gap: 24px;
    padding: 28px 0;
    text-align: center;
  }

  /* `flex: 0 0 30%` (desktop) porte sur la largeur en ligne, mais deviendrait une hauteur en
     colonne une fois empilé — remis à `auto` pour que le bloc texte garde sa hauteur naturelle. */
  .feature-row__text {
    flex-basis: auto;
  }

  .feature-row__icon {
    margin-left: auto;
    margin-right: auto;
  }
}
</style>
