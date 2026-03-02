<template>
  <div class="dark-mode-toggle">
    <v-icon :icon="mdiWhiteBalanceSunny" size="small" class="icon" />
    <BaseInputSwitch v-model="darkMode" color="primary" class="toggle-switch" hide-details density="compact" />
    <v-icon :icon="mdiBrightness2" size="small" class="icon" />
  </div>
</template>

<script setup lang="ts">
import { useThemeStore } from '@/stores/themeStore'
import { mdiBrightness2, mdiWhiteBalanceSunny } from '@mdi/js'
import { storeToRefs } from 'pinia'
import { ref, watch } from 'vue'

const { isDarkMode } = storeToRefs(useThemeStore())
const { toggleTheme } = useThemeStore()

const darkMode = ref(isDarkMode.value)

watch(
  () => darkMode.value,
  (newVal) => {
    if (newVal !== isDarkMode.value) {
      toggleTheme()
    }
  }
)
</script>

<style scoped lang="scss">
.dark-mode-toggle {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 1px 1px;
  // border: 1px solid rgba(0, 0, 0, 0.2);
  // border-radius: 24px;
  // background-color: rgba(255, 255, 255, 0.05);

  .icon {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 20px;
    flex-shrink: 0;
  }

  :deep(.v-switch) {
    height: auto;
    min-height: auto;
    width: auto;
    margin: 0 !important;
    padding: 0 !important;
  }

  :deep(.v-input) {
    height: auto;
    min-height: auto;
  }

  :deep(.v-input__control) {
    height: auto;
    min-height: auto;
  }

  :deep(.v-selection-control) {
    min-height: auto;
  }

  :deep(.v-selection-control__wrapper) {
    height: auto;
    min-height: auto;
  }

  :deep(.v-switch__control) {
    height: 20px;
    width: 36px;
  }

  :deep(.v-switch__track) {
    opacity: 0.7;
    height: 14px;
  }

  :deep(.v-switch__thumb) {
    width: 12px;
    height: 12px;
  }

  :deep(.v-icon) {
    font-size: 18px;
  }
}
</style>
