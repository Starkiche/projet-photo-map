<template>
  <Teleport to="body">
    <div class="book-overlay" :class="{ 'book-overlay--visible': visible }" :style="colorVars">
      <div class="book-scene" :class="{ 'book-scene--entered': entered }">
        <!-- Spine fixe -->
        <div class="book-scene__spine" />

        <!-- Zone perspective -->
        <div class="book-scene__perspective">
          <!-- Page intérieure (visible quand la couverture s'ouvre) -->
          <div class="book-inner">
            <div class="book-inner__content">
              <div class="book-inner__title">{{ title }}</div>
              <div class="book-inner__country">{{ country }}</div>
              <v-progress-circular indeterminate color="primary" size="36" class="mt-6" />
            </div>
          </div>

          <!-- Couverture rotative -->
          <div class="book-cover" :class="{ 'book-cover--open': isOpen }">
            <!-- Face avant (photo) -->
            <div class="book-cover__front">
              <img :src="picture" class="book-cover__img" :alt="title" />
              <div class="book-cover__front-overlay">
                <span class="book-cover__country-chip">{{ country }}</span>
                <div class="book-cover__bottom">
                  <div class="book-cover__title">{{ title }}</div>
                  <div class="book-cover__dates">{{ dates }}</div>
                </div>
              </div>
              <!-- Pli de reliure -->
              <div class="book-cover__fold" />
            </div>
            <!-- Face arrière (blanc) -->
            <div class="book-cover__back" />
          </div>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

const props = defineProps<{
  picture: string
  title: string
  country: string
  dates?: string
  spineColor?: string
}>()

const colorVars = computed(() => ({
  '--book-spine-color': props.spineColor || 'var(--book-spine-color)'
}))

const emit = defineEmits<{ done: [] }>()

const visible = ref(false)
const entered = ref(false)
const isOpen = ref(false)

onMounted(() => {
  requestAnimationFrame(() => {
    visible.value = true
    setTimeout(() => { entered.value = true }, 50)
    setTimeout(() => { isOpen.value = true }, 350)
    setTimeout(() => { emit('done') }, 350 + 1300 + 250)
  })
})
</script>

<style scoped>
/* ── Backdrop ────────────────────────────────────── */
.book-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(0, 0, 0, 0);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: background 0.3s ease;
  pointer-events: none;
}

.book-overlay--visible {
  background: rgba(0, 0, 0, 0.82);
  pointer-events: auto;
}

/* ── Scène (le livre en entier) ──────────────────── */
.book-scene {
  display: flex;
  align-items: stretch;
  width: 68vw;
  height: 76vh;
  max-width: 960px;
  opacity: 0;
  transform: scale(0.88);
  transition:
    opacity 0.35s ease,
    transform 0.35s ease;
  filter: drop-shadow(0 24px 48px rgba(0, 0, 0, 0.6));
}

.book-scene--entered {
  opacity: 1;
  transform: scale(1);
}

/* ── Spine ───────────────────────────────────────── */
.book-scene__spine {
  width: 40px;
  flex-shrink: 0;
  border-radius: 8px 0 0 8px;
  background-color: var(--book-spine-color);
  background-image: linear-gradient(to right, rgba(0, 0, 0, 0.5), rgba(0, 0, 0, 0.08));
  z-index: 2;
}

/* ── Perspective wrapper ─────────────────────────── */
.book-scene__perspective {
  flex: 1;
  position: relative;
  perspective: 2800px;
  perspective-origin: left center;
}

/* ── Page intérieure ─────────────────────────────── */
.book-inner {
  position: absolute;
  inset: 0;
  background: #faf7f0;
  border-radius: 0 10px 10px 0;
  border: 2px solid var(--book-spine-color);
  border-left: none;
  display: flex;
  align-items: center;
  justify-content: center;
}

.book-inner__content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 32px;
  text-align: center;
}

.book-inner__title {
  font-size: 2rem;
  font-weight: 700;
  color: var(--book-spine-color);
  line-height: 1.2;
}

.book-inner__country {
  font-size: 1rem;
  font-weight: 500;
  color: rgba(0, 0, 0, 0.5);
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

/* ── Couverture rotative ─────────────────────────── */
.book-cover {
  position: absolute;
  inset: 0;
  transform-style: preserve-3d;
  transform-origin: left center;
  transform: rotateY(0deg);
  transition: transform 1.3s cubic-bezier(0.77, 0, 0.175, 1);
  z-index: 1;
}

.book-cover--open {
  transform: rotateY(-180deg);
}

/* Face avant */
.book-cover__front {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  border-radius: 0 10px 10px 0;
  overflow: hidden;
  border: 2px solid var(--book-spine-color);
  border-left: none;
}

.book-cover__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.book-cover__front-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, rgba(0,0,0,0.15) 0%, rgba(0,0,0,0) 35%, rgba(0,0,0,0.65) 100%);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 20px 24px;
}

.book-cover__country-chip {
  align-self: flex-start;
  background: rgba(255, 255, 255, 0.9);
  color: rgba(0, 0, 0, 0.7);
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  padding: 4px 10px;
  border-radius: 12px;
}

.book-cover__bottom {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.book-cover__title {
  font-size: 1.8rem;
  font-weight: 700;
  color: white;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
  line-height: 1.2;
}

.book-cover__dates {
  font-size: 0.95rem;
  color: rgba(255, 255, 255, 0.85);
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.4);
}

/* Pli de reliure sur la face avant */
.book-cover__fold {
  position: absolute;
  top: 0;
  left: 0;
  width: 28px;
  height: 100%;
  background: linear-gradient(to right, rgba(0, 0, 0, 0.28), transparent);
  pointer-events: none;
}

/* Face arrière */
.book-cover__back {
  position: absolute;
  inset: 0;
  background: #ede8dc;
  border-radius: 0 10px 10px 0;
  backface-visibility: hidden;
  transform: rotateY(180deg);
  border: 2px solid var(--book-spine-color);
  border-right: none;
}

@media (max-width: 600px) {
  .book-scene {
    width: 90vw;
    height: 400px;
  }

  .book-inner__title {
    font-size: 1.2rem;
  }

  .book-cover__title {
    font-size: 1.1rem;
  }

  .book-cover__dates {
    font-size: 0.8rem;
  }
}
</style>
