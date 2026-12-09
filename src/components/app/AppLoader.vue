<template>
  <Transition name="loader">
    <div v-if="loaderStore.isLoading" class="app-loader">
      <div class="loader-brand">
        <!-- Fond blanc même en mode sombre : logo dans ses couleurs normales. -->
        <AppLogoMark tone="dark" class="loader-logo" />
        <span class="loader-title">PhotoMap</span>
        <div class="loader-dots">
          <span></span>
          <span></span>
          <span></span>
        </div>
      </div>
      <AppLoaderMapBackground />
    </div>
  </Transition>
</template>

<script setup lang="ts">
import '@fontsource-variable/outfit'
import AppLogoMark from '@/components/app/AppLogoMark.vue'
import { useLoaderStore } from '@/stores/loaderStore'
import AppLoaderMapBackground from './AppLoaderMapBackground.vue'

const loaderStore = useLoaderStore()
</script>

<style scoped lang="scss">
.app-loader {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background-color: rgb(var(--v-theme-pmWhite));
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1.5rem;
  overflow: hidden;
  padding: 2rem 1rem;
}

.loader-brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}

.loader-logo {
  width: 72px;
  height: 72px;
}

.loader-title {
  font-family: 'Outfit Variable', 'Outfit', system-ui, sans-serif;
  font-size: var(--pm-text-2xl);
  font-weight: 700;
  color: rgb(var(--v-theme-primaryText));
  letter-spacing: 0.02em;
}

.loader-dots {
  display: flex;
  gap: 10px;
  margin-top: 0.5rem;

  span {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background-color: rgb(var(--v-theme-primary));
    animation: blink 1.2s infinite ease-in-out;

    &:nth-child(2) {
      animation-delay: 0.2s;
    }

    &:nth-child(3) {
      animation-delay: 0.4s;
    }
  }
}

@keyframes blink {
  0%,
  80%,
  100% {
    opacity: var(--pm-alpha-18);
    transform: scale(0.8);
  }
  40% {
    opacity: 1;
    transform: scale(1);
  }
}

.loader-enter-active,
.loader-leave-active {
  transition: opacity 0.4s ease;
}

.loader-enter-from,
.loader-leave-to {
  opacity: 0;
}
</style>
