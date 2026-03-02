<template>
  <Transition name="loader">
    <div v-if="loaderStore.isLoading" class="app-loader">
      <div class="loader-content">
        <img
          src="@/assets/images/logophotomapcolored.png"
          alt="Photo Map"
          class="loader-logo"
        />
        <div class="loader-dots">
          <span></span>
          <span></span>
          <span></span>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { useLoaderStore } from '@/stores/loaderStore'

const loaderStore = useLoaderStore()
</script>

<style scoped lang="scss">
.app-loader {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background-color: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
}

.loader-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2rem;
}

.loader-logo {
  height: 100px;
  object-fit: contain;
}

.loader-dots {
  display: flex;
  gap: 10px;

  span {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background-color: #ca0631;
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
    opacity: 0.15;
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
