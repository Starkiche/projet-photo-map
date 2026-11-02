<template>
  <!-- Section « Communauté » de /bienvenue (inspirée de cloudflare.com, « Ce que Cloudflare peut vous
       apporter ») : bandeau vert qui porte les 6 cartes blanches (illustration animée — l'animation
       complète pour les listes — ; au clic, la page « En savoir plus ») et ne se termine en arc qu'après elles, puis un texte sur
       l'intérêt de la communauté. -->
  <section id="communaute" class="community">
    <div class="community__band">
      <span class="community__eyebrow">Communauté</span>
      <h2 class="community__title">Une communauté de voyageurs</h2>
      <p class="community__lead">
        Suivez vos amis et d'autres voyageurs, piochez dans leurs adresses, et laissez-vous inspirer par leurs photos
        pour votre prochaine destination.
      </p>

      <div class="community__cards">
        <router-link
          v-for="card in landingCommunityCards"
          :id="card.kind === 'lists' ? card.slug : undefined"
          :key="card.kind"
          :to="{
            name: RouteName.LANDING_FEATURE,
            params: { slug: card.slug },
            hash: card.anchor ? `#${card.anchor}` : undefined
          }"
          class="community-card"
        >
          <span class="community-card__visual">
            <LandingListsAnim v-if="card.kind === 'lists'" />
            <LandingCommunityIllustration v-else :kind="card.kind" />
          </span>
          <span class="community-card__title">
            <v-icon :icon="card.icon" size="20" />
            {{ card.title }}
          </span>
          <span class="community-card__text">{{ card.text }}</span>
          <span class="community-card__more">
            En savoir plus
            <v-icon :icon="mdiArrowRight" size="18" />
          </span>
        </router-link>
      </div>
    </div>

    <div class="community__why">
      <h2 class="community__why-title">Voyager, c'est encore mieux à plusieurs</h2>
      <p class="community__why-text">
        Les meilleurs souvenirs se racontent, les meilleures adresses se transmettent. Sur PhotoMap, chaque voyageur
        enrichit le monde des autres : un album publié devient l'inspiration de quelqu'un, une adresse partagée devient
        le coup de cœur d'un autre. Suivez vos amis, découvrez des inconnus qui voyagent comme vous, et jouez chaque
        jour avec leurs photos.
      </p>
      <div class="community__wall">
        <img
          v-for="(src, i) in wall"
          :key="i"
          :src="src"
          alt=""
          class="community__wall-photo"
          :style="{ rotate: `${(i % 2 ? 1 : -1) * (3 + (i % 3) * 2)}deg` }"
        />
      </div>
      <p class="community__wall-caption">Chaque photo publique nourrit l'inspiration de tous.</p>
      <BaseBtnPrimary
        text="Rejoindre la communauté"
        size="large"
        :append-icon="mdiArrowRight"
        @click="emit('register')"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
import RouteName from '@/router/RouteName'
import { mdiArrowRight } from '@mdi/js'
import { landingCommunityCards } from '../landingFeatures'
import { landingThumb } from './landingAnim'
import LandingCommunityIllustration from './LandingCommunityIllustration.vue'
import LandingListsAnim from './LandingListsAnim.vue'

const emit = defineEmits<{ register: [] }>()

const wall = Array.from({ length: 9 }, (_, i) => landingThumb(i * 3 + 1))
</script>

<style scoped>
.community {
  margin-top: 48px;
}

/* ---------- Bandeau ---------- */
.community__band {
  padding: 72px 24px clamp(90px, 11vw, 170px);
  border-radius: 0 0 50% 50% / 0 0 clamp(70px, 12vw, 180px) clamp(70px, 12vw, 180px);
  background:
    radial-gradient(circle at 20% 0%, rgba(255, 255, 255, 0.12), transparent 45%), rgb(var(--v-theme-primary));
  color: #fff;
  text-align: center;
}

.community__eyebrow {
  display: inline-block;
  padding: 4px 14px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.16);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.community__title {
  margin: 14px auto 0;
  max-width: 760px;
  font-size: 2.4rem;
  font-weight: 800;
  line-height: 1.15;
}

.community__lead {
  max-width: 640px;
  margin: 14px auto 0;
  font-size: 1.1rem;
  line-height: 1.6;
  opacity: 0.88;
}

/* ---------- Cartes ---------- */
.community__cards {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 24px;
  max-width: 1200px;
  margin: 48px auto 0;
}

.community-card {
  display: flex;
  text-decoration: none;
  flex-direction: column;
  gap: 10px;
  padding: 16px 16px 20px;
  border: none;
  border-radius: 20px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
  text-align: left;
  box-shadow:
    0 0 0 1px rgba(0, 0, 0, 0.04),
    0 14px 36px rgba(0, 0, 0, 0.12);
  cursor: pointer;
  transition:
    translate 0.2s ease,
    box-shadow 0.2s ease;
}

.community-card:hover {
  translate: 0 -4px;
  box-shadow:
    0 0 0 1px rgba(0, 0, 0, 0.04),
    0 20px 44px rgba(0, 0, 0, 0.16);
}

.community-card__visual {
  display: grid;
  place-items: center;
  padding: 14px 18px;
  border-radius: 14px;
  background: rgba(var(--v-theme-primary), 0.07);
}

.community-card__visual :deep(svg) {
  max-width: 260px;
}

/* Même hauteur d'illustration partout (celle de l'animation des listes) : titres alignés sur une ligne. */
@media (min-width: 601px) {
  .community-card__visual {
    aspect-ratio: 16 / 11;
  }

  .community-card__visual > * {
    width: 100%;
  }
}

.community-card__title {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-size: 1.1rem;
  font-weight: 800;
}

.community-card__title .v-icon {
  color: rgb(var(--v-theme-primary));
}

.community-card__text {
  font-size: 0.92rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), 0.68);
}

.community-card__more {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: auto;
  padding-top: 4px;
  font-size: 0.9rem;
  font-weight: 700;
}

.community-card__more .v-icon {
  color: rgb(var(--v-theme-primary));
  transition: translate 0.2s ease;
}

.community-card:hover .community-card__more .v-icon {
  translate: 4px 0;
}

/* ---------- Pourquoi la communauté ---------- */
.community__why {
  max-width: 820px;
  margin: 0 auto;
  padding: 64px 24px 24px;
  text-align: center;
}

.community__why-title {
  font-size: 2rem;
  font-weight: 800;
  line-height: 1.2;
}

.community__why-text {
  margin: 16px auto 0;
  max-width: 700px;
  font-size: 1.05rem;
  line-height: 1.7;
  color: rgba(var(--v-theme-on-surface), 0.72);
}

.community__wall {
  display: flex;
  justify-content: center;
  margin: 36px 0 10px;
}

.community__wall-photo {
  width: 72px;
  height: 72px;
  margin: 0 -8px;
  object-fit: cover;
  border: 3px solid #fff;
  border-radius: 14px;
  box-shadow: 0 8px 20px rgba(0, 0, 0, 0.18);
  transition: translate 0.2s ease;
}

.community__wall-photo:hover {
  translate: 0 -6px;
}

.community__wall-caption {
  margin: 14px 0 24px;
  font-size: 0.92rem;
  font-weight: 600;
  color: rgba(var(--v-theme-on-surface), 0.6);
}

@media (max-width: 960px) {
  .community__cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 600px) {
  .community__band {
    padding: 56px 16px 80px;
  }

  .community__title {
    font-size: 1.8rem;
  }

  .community__lead {
    font-size: 1rem;
  }

  .community__cards {
    grid-template-columns: 1fr;
    gap: 16px;
    margin-top: 32px;
  }

  .community__why {
    padding-top: 56px;
  }

  .community__why-title {
    font-size: 1.55rem;
  }

  .community__wall-photo {
    width: 52px;
    height: 52px;
    margin: 0 -7px;
  }
}
</style>
