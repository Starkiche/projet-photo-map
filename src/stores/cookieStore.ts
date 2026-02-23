import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

type ConsentStatus = 'accepted' | 'refused' | null

export const useCookieStore = defineStore('cookieStore', () => {
  const consent = ref<ConsentStatus>(null)

  const init = () => {
    const storedConsent = localStorage.getItem('cookie_consent') as ConsentStatus
    if (storedConsent) {
      consent.value = storedConsent
    }
  }

  const accept = () => {
    consent.value = 'accepted'
    localStorage.setItem('cookie_consent', 'accepted')
  }

  const refuse = () => {
    consent.value = 'refused'
    localStorage.setItem('cookie_consent', 'refused')
  }

  const reset = () => {
    consent.value = null
    localStorage.removeItem('cookie_consent')
  }

  const hasConsented = computed(() => consent.value === 'accepted')
  const hasRefused = computed(() => consent.value === 'refused')
  const hasAnswered = computed(() => consent.value !== null)

  init()

  return {
    consent,
    accept,
    refuse,
    reset,
    hasConsented,
    hasRefused,
    hasAnswered
  }
})
