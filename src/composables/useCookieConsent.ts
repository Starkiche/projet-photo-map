import { ref } from 'vue'

type ConsentStatus = 'accepted' | 'refused' | null

const consent = ref<ConsentStatus>(localStorage.getItem('cookie_consent') as ConsentStatus)

export function useCookieConsent() {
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

  return {
    consent,
    accept,
    refuse,
    reset,
    hasConsented: () => consent.value === 'accepted',
    hasRefused: () => consent.value === 'refused',
    hasAnswered: () => consent.value !== null
  }
}
