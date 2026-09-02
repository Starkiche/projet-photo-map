<template>
  <div class="landing-page">
    <!-- Hero : la vraie capture de la carte d'adresses en fond (seul visuel authentique dispo
         pour l'instant) plutôt qu'un aplat de couleur — donne tout de suite une idée du produit
         avant même la première section. -->
    <div class="landing-hero">
      <div class="landing-hero__bg" :style="{ backgroundImage: `url(${mapScreenshot})` }" />
      <div class="landing-hero__overlay" />
      <div class="landing-hero__content pa-6 pa-md-10 text-center">
        <BaseTypography :variant="ITypographyVariant.h1" text="Photo Map" class="font-weight-bold d-block mb-4 landing-hero__title" />
        <BaseTypography
          :variant="ITypographyVariant.h2"
          text="Cartographiez vos voyages, partagez vos photos et vos bonnes adresses."
          class="d-block mb-8 landing-hero__subtitle"
        />
        <div class="d-flex justify-center ga-4 flex-wrap">
          <BaseBtnPrimary text="Se connecter" size="large" @click="openAuthModal" />
          <BaseBtnPrimary text="S'inscrire" variant="outlined" size="large" class="landing-hero__btn-outlined" @click="goToRegister" />
        </div>
      </div>
    </div>

    <!-- Fonctionnalités : une section par grand pilier de l'app, alternée gauche/droite pour
         casser la monotonie d'une simple liste — capture réelle quand elle existe (adresses),
         emplacement clairement marqué "à venir" sinon (cf. LandingFeatureShot). -->
    <div class="landing-features pa-6 pa-md-10">
      <div v-for="(feature, index) in features" :key="feature.title" class="feature-row" :class="{ 'feature-row--reverse': index % 2 === 1 }">
        <div class="feature-row__text">
          <div class="feature-row__icon">
            <v-icon :icon="feature.icon" size="22" color="primary" />
          </div>
          <BaseTypography :variant="ITypographyVariant.h3" :text="feature.title" class="font-weight-bold d-block mb-3" />
          <BaseTypography :variant="ITypographyVariant.body1" :text="feature.description" class="text-medium-emphasis" />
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

    <!-- Récap en un coup d'œil (mêmes cartes que sur le profil) : pont visuel entre les
         sections détaillées ci-dessus et l'appel à l'action final. -->
    <HomeMenuCards disable-links title="Tout ce dont vous avez besoin, au même endroit" />

    <div class="landing-cta pa-6 pa-md-10 text-center">
      <BaseTypography :variant="ITypographyVariant.h3" text="Prêt à cartographier vos souvenirs ?" class="font-weight-bold d-block mb-2" />
      <BaseTypography
        :variant="ITypographyVariant.body2"
        text="Gratuit, sans publicité. Créez votre compte en moins d'une minute."
        class="text-medium-emphasis mb-5"
      />
      <BaseBtnPrimary text="Créer un compte" size="large" @click="goToRegister" />
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import HomeMenuCards from '@/views/homePage/components/HomeMenuCards.vue'
import LandingFeatureShot from './components/LandingFeatureShot.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import useModalStore from '@/stores/modalStore'
import { useLoaderStore } from '@/stores/loaderStore'
import mapScreenshot from '@/assets/images/map-adresses-short.png'
import {
  mdiAccountGroup,
  mdiEarth,
  mdiMapMarkerMultipleOutline,
  mdiMapMarkerPath,
  mdiPanoramaVariantOutline,
  mdiSilverwareForkKnife
} from '@mdi/js'
import { onMounted } from 'vue'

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
const features = [
  {
    icon: mdiPanoramaVariantOutline,
    title: 'Créez facilement vos albums',
    description:
      "Un album par voyage, créé en quelques clics : retrouvez-y toutes vos photos automatiquement triées. Filtrez votre bibliothèque d'albums par date, destination ou mot-clé pour retomber en un instant sur le bon souvenir.",
    imageSrc: undefined,
    sectionIndex: 0
  },
  {
    icon: mdiMapMarkerPath,
    title: 'Vos voyages sur une carte',
    description:
      "Chaque voyage devient un album illustré et une carte interactive : lieux visités, photos géolocalisées, notes de route. Revivez vos souvenirs comme si vous y étiez.",
    imageSrc: undefined,
    sectionIndex: 1
  },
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
      "Toutes vos photos géolocalisées prennent vie sur un globe interactif. Zoomez, tournez, et retrouvez chaque cliché exactement là où il a été pris.",
    imageSrc: undefined,
    sectionIndex: 3
  },
  {
    icon: mdiAccountGroup,
    title: 'Une communauté de voyageurs',
    description:
      "Suivez vos amis et d'autres voyageurs, likez et commentez leurs albums, et laissez-vous inspirer pour votre prochaine destination.",
    imageSrc: undefined,
    sectionIndex: undefined
  },
  {
    icon: mdiMapMarkerMultipleOutline,
    title: 'Des listes d\'adresses à partager',
    description:
      "Regroupez vos bonnes adresses par thème (bons petits restos, spots secrets, itinéraire clé en main...) et partagez-les avec la communauté — ou piochez dans celles des autres voyageurs pour préparer votre prochain séjour.",
    imageSrc: undefined,
    sectionIndex: undefined
  }
]
</script>

<style scoped>
.landing-page {
  max-width: 1300px;
  margin: 0 auto;
}

.landing-hero {
  position: relative;
  overflow: hidden;
  border-radius: 0 0 24px 24px;
}

.landing-hero__bg {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  transform: scale(1.05);
  filter: saturate(1.1);
}

.landing-hero__overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(var(--v-theme-primary), 0.88) 0%,
    rgba(var(--v-theme-primary), 0.82) 55%,
    rgba(var(--v-theme-primary), 0.92) 100%
  );
}

.landing-hero__content {
  position: relative;
  padding-top: 5rem;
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
