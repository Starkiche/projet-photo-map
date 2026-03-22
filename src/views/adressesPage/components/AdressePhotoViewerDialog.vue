<template>
  <v-dialog :model-value="modelValue" fullscreen scrim="rgba(0,0,0,0.85)" @update:model-value="emit('update:modelValue', $event)">
    <div
      class="adresse-pic-viewer"
      @touchstart.passive="handleTouchStart"
      @touchend.passive="handleTouchEnd"
    >
      <v-btn v-show="hasPrevious" :icon="mdiChevronLeft" variant="text" class="nav-btn left" @click="previous" />
      <Transition :name="isNavigating ? slideDirection : ''" mode="out-in">
        <div :key="currentIndex" class="adresse-pic-content">
          <div class="adresse-pic-frame position-relative">
            <img :src="pics[currentIndex]" class="adresse-pic-img" />
            <div class="close-icon" @click="emit('update:modelValue', false)">
              <v-icon :icon="mdiClose" color="white" size="24" />
            </div>
          </div>
        </div>
      </Transition>
      <v-btn v-show="hasNext" :icon="mdiChevronRight" variant="text" class="nav-btn right" @click="next" />
    </div>
  </v-dialog>
</template>

<script setup lang="ts">
import { mdiChevronLeft, mdiChevronRight, mdiClose } from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'

const props = defineProps<{ modelValue: boolean; pics: string[]; startIndex?: number }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()

const currentIndex = ref(props.startIndex ?? 0)
const slideDirection = ref<'slide-next' | 'slide-prev'>('slide-next')
const isNavigating = ref(false)

const hasPrevious = computed(() => currentIndex.value > 0)
const hasNext = computed(() => currentIndex.value < props.pics.length - 1)

const previous = () => {
  if (!hasPrevious.value) { return }
  isNavigating.value = true
  slideDirection.value = 'slide-prev'
  currentIndex.value--
}

const next = () => {
  if (!hasNext.value) { return }
  isNavigating.value = true
  slideDirection.value = 'slide-next'
  currentIndex.value++
}

const touchStartX = ref(0)

const handleTouchStart = (e: TouchEvent) => {
  touchStartX.value = e.touches[0]?.clientX ?? 0
}

const handleTouchEnd = (e: TouchEvent) => {
  const deltaX = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.value
  if (deltaX < -50) { next() } else if (deltaX > 50) { previous() }
}

const onKeydown = (e: KeyboardEvent) => {
  if (!props.modelValue) { return }
  if (e.key === 'ArrowRight') { next() }
  if (e.key === 'ArrowLeft') { previous() }
  if (e.key === 'Escape') { emit('update:modelValue', false) }
}

watch(
  () => props.modelValue,
  (val) => {
    if (val) {
      currentIndex.value = props.startIndex ?? 0
      isNavigating.value = false
    }
  }
)

watch(
  () => props.startIndex,
  (val) => {
    currentIndex.value = val ?? 0
  }
)

onMounted(() => window.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown))
</script>

<style scoped>
.adresse-pic-viewer {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100vw;
  height: 100vh;
}

.adresse-pic-content {
  display: flex;
  align-items: center;
  justify-content: center;
}

.adresse-pic-frame {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 12px;
  background: rgb(var(--v-theme-primary));
  border-radius: 6px;
}

.adresse-pic-img {
  max-width: 80vw;
  max-height: 85vh;
  object-fit: contain;
  display: block;
}

.close-icon {
  position: absolute;
  top: 0;
  right: 0;
  z-index: 10;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(var(--v-theme-error));
  border-radius: 50%;
  cursor: pointer;
}

.nav-btn {
  position: fixed;
  top: 50%;
  transform: translateY(-50%);
  z-index: 10;
}

.nav-btn.left {
  left: 16px;
}

.nav-btn.right {
  right: 16px;
}

.slide-next-enter-active,
.slide-next-leave-active,
.slide-prev-enter-active,
.slide-prev-leave-active {
  transition:
    transform 0.2s ease,
    opacity 0.2s ease;
}

.slide-next-enter-from {
  opacity: 0;
  transform: translateX(60px);
}

.slide-next-leave-to {
  opacity: 0;
  transform: translateX(-60px);
}

.slide-prev-enter-from {
  opacity: 0;
  transform: translateX(-60px);
}

.slide-prev-leave-to {
  opacity: 0;
  transform: translateX(60px);
}
</style>
