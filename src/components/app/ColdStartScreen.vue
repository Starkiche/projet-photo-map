<template>
  <!-- Écran dédié au redémarrage du serveur (Render) : plein écran opaque aux couleurs du thème,
       à la place de la page à moitié chargée. Se ferme tout seul dès que le serveur répond, et l'on
       retrouve la page demandée (cf. coldStartStore.ts). -->
  <Transition name="cold-start-fade">
    <div v-if="isWakingUp" class="cold-start" role="status" aria-live="polite">
      <div class="cold-start__content">
        <div class="cold-start__logo-wrap">
          <span class="cold-start__pulse" />
          <span class="cold-start__pulse cold-start__pulse--late" />
          <img :src="logoImage" alt="Photo Map" class="cold-start__logo" />
        </div>

        <!-- Carte animée (celle de l'ancien écran de chargement) : trajet parcouru par une pastille.
             Visible en entière (4:3), bornée en largeur et en hauteur. -->
        <AppLoaderMapBackground fit width="min(100%, 560px, calc(46vh * 4 / 3))" class="cold-start__map" />

        <h1 class="cold-start__title">Le serveur est en cours de démarrage</h1>
        <!-- Affiché seulement si le serveur ne répond pas à l'ouverture de l'app (redémarrage après une
             mise à jour ou un incident) : il est maintenu éveillé par un ping régulier. -->
        <p class="cold-start__subtitle">
          Le serveur redémarre, par exemple après une mise à jour. Cela prend en général une trentaine de secondes.
        </p>

        <div class="cold-start__progress">
          <v-progress-linear :model-value="progress" color="primary" height="8" rounded />
          <div class="cold-start__percent">{{ Math.floor(progress) }} %</div>
        </div>

        <!-- Au-delà d'une minute : on rassure et on propose de recharger. -->
        <template v-if="elapsedSeconds >= LONG_WAIT_SECONDS">
          <p class="cold-start__late">C'est plus long que d'habitude, merci de votre patience.</p>
          <PmBtn variant="outline" text="Recharger la page" :icon="mdiRefresh" @click="retryNow()" />
        </template>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import logoImage from '@/assets/images/app_logo/logo.png'
import AppLoaderMapBackground from '@/components/app/AppLoaderMapBackground.vue'
import { useColdStartStore } from '@/stores/coldStartStore'
import { mdiRefresh } from '@mdi/js'
import { storeToRefs } from 'pinia'

const LONG_WAIT_SECONDS = 60

const coldStartStore = useColdStartStore()
const { isWakingUp, elapsedSeconds, progress } = storeToRefs(coldStartStore)
const { retryNow } = coldStartStore

</script>

<style scoped>
.cold-start {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgb(var(--v-theme-surface));
  color: rgb(var(--v-theme-on-surface));
}

.cold-start__content {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  max-width: 680px;
  text-align: center;
}

.cold-start__logo-wrap {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 96px;
  margin-bottom: 18px;
}

.cold-start__logo {
  position: relative;
  z-index: 1;
  width: 66px;
  height: 66px;
  object-fit: contain;
}

/* Ondes autour du logo, comme un signal qu'on envoie au serveur. */
.cold-start__pulse {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), var(--pm-alpha-18));
  animation: cold-start-pulse 2.4s ease-out infinite;
}

.cold-start__pulse--late {
  animation-delay: 1.2s;
}

@keyframes cold-start-pulse {
  from {
    transform: scale(0.6);
    opacity: 1;
  }
  to {
    transform: scale(1.4);
    opacity: 0;
  }
}

.cold-start__map {
  margin-bottom: 22px;
}

.cold-start__title {
  margin: 0 0 8px;
  font-size: var(--pm-text-2xl);
  font-weight: 800;
}

.cold-start__subtitle {
  max-width: 360px;
  margin: 0 0 24px;
  font-size: var(--pm-text-md);
  line-height: 1.45;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.cold-start__progress {
  width: 100%;
  max-width: 320px;
}

.cold-start__percent {
  margin-top: 8px;
  font-size: var(--pm-text-md);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.cold-start__late {
  margin: 20px 0 12px;
  font-size: var(--pm-text-md);
  font-weight: 600;
}

.cold-start-fade-enter-active,
.cold-start-fade-leave-active {
  transition: opacity 0.3s ease;
}

.cold-start-fade-enter-from,
.cold-start-fade-leave-to {
  opacity: 0;
}
</style>
