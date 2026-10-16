<template>
  <!-- Écran dédié au réveil du serveur (Render en veille) : plein écran opaque aux couleurs du thème,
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

        <h1 class="cold-start__title">Le serveur se réveille…</h1>
        <p class="cold-start__text">
          Photo Map se met en veille après 15 minutes sans visite. Le réveil prend en général 30 à 50 secondes :
          votre page s'affichera toute seule.
        </p>

        <div class="cold-start__progress">
          <v-progress-linear :model-value="progress" color="primary" height="8" rounded />
          <div class="cold-start__elapsed">{{ elapsedSeconds }} s</div>
        </div>

        <!-- Au-delà d'une minute : on rassure et on propose de recharger. -->
        <template v-if="elapsedSeconds >= LONG_WAIT_SECONDS">
          <p class="cold-start__late">C'est plus long que d'habitude, merci de votre patience.</p>
          <BaseBtnPrimary text="Recharger la page" variant="outlined" :prepend-icon="mdiRefresh" @click="retryNow()" />
        </template>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import logoImage from '@/assets/images/app_logo/logo.png'
import { useColdStartStore } from '@/stores/coldStartStore'
import { mdiRefresh } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { computed } from 'vue'

const EXPECTED_SECONDS = 45
const LONG_WAIT_SECONDS = 60

const coldStartStore = useColdStartStore()
const { isWakingUp, elapsedSeconds } = storeToRefs(coldStartStore)
const { retryNow } = coldStartStore

// Progression indicative (durée habituelle d'un réveil), plafonnée tant que le serveur n'a pas répondu.
const progress = computed(() => Math.min(95, (elapsedSeconds.value / EXPECTED_SECONDS) * 100))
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
  max-width: 420px;
  text-align: center;
}

.cold-start__logo-wrap {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 120px;
  height: 120px;
  margin-bottom: 28px;
}

.cold-start__logo {
  position: relative;
  z-index: 1;
  width: 84px;
  height: 84px;
  object-fit: contain;
}

/* Ondes autour du logo, comme un signal qu'on envoie au serveur. */
.cold-start__pulse {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  background: rgba(var(--v-theme-primary), 0.18);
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

.cold-start__title {
  margin: 0 0 10px;
  font-size: 1.5rem;
  font-weight: 800;
}

.cold-start__text {
  margin: 0 0 24px;
  font-size: 0.95rem;
  line-height: 1.5;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.cold-start__progress {
  width: 100%;
  max-width: 320px;
}

.cold-start__elapsed {
  margin-top: 8px;
  font-size: 0.85rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.cold-start__late {
  margin: 20px 0 12px;
  font-size: 0.9rem;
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
