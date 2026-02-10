import { defineStore } from 'pinia'
import { ref, type Ref } from 'vue'

interface VuetifyInstance {
  theme?: {
    global?: {
      name?: {
        value?: string
      }
    }
  }
}

let vuetifyInstance: VuetifyInstance | null = null

export const setVuetifyInstance = (instance: Record<string, unknown>): void => {
  vuetifyInstance = instance as VuetifyInstance
}

export const useThemeStore = defineStore('themeStore', () => {
  const isDarkMode: Ref<boolean> = ref(false)

  // Load theme preference from localStorage
  const loadTheme = (): void => {
    const savedTheme = localStorage.getItem('photomap-theme')

    if (savedTheme) {
      isDarkMode.value = savedTheme === 'dark'
      applyTheme()
    }
  }

  // Apply theme
  const applyTheme = (): void => {
    const themeName = isDarkMode.value ? 'locamDarkTheme' : 'locamLightTheme'
    localStorage.setItem('photomap-theme', isDarkMode.value ? 'dark' : 'light')

    if (vuetifyInstance?.theme?.global?.name) {
      vuetifyInstance.theme.global.name.value = themeName
    }
  }

  // Toggle theme
  const toggleTheme = (): void => {
    isDarkMode.value = !isDarkMode.value
    applyTheme()
  }

  // Set theme explicitly
  const setDarkMode = (value: boolean): void => {
    isDarkMode.value = value
    applyTheme()
  }

  return {
    isDarkMode,
    loadTheme,
    toggleTheme,
    setDarkMode,
    applyTheme
  }
})
