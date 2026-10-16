import { useAuthStore } from '@/stores/authStore'
import { computed, ref } from 'vue'

// Pastille "NEW" sur l'onglet Défi : affichée dès qu'un nouveau défi est disponible (minuit, heure de
// Paris), jusqu'à ce que l'utilisateur ouvre l'onglet ce jour-là. Mémorisé dans le navigateur
// (dernier jour où l'onglet a été ouvert) : simple confort d'affichage, pas une donnée à garantir.
const STORAGE_KEY = 'photomap-challenge-seen'

export const challengeTodayParis = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

const readSeen = () => {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

// État partagé par la barre du bas, la navigation PC et la page Défi.
const seenDate = ref<string | null>(readSeen())
const today = ref(challengeTodayParis())
// Passage de minuit sans recharger la page : la date du jour est relue chaque minute.
setInterval(() => (today.value = challengeTodayParis()), 60_000)

export const useChallengeNewBadge = () => {
  const authStore = useAuthStore()
  const showNewBadge = computed(() => authStore.isAuthenticated && seenDate.value !== today.value)

  const markChallengeSeen = () => {
    seenDate.value = today.value
    try {
      localStorage.setItem(STORAGE_KEY, today.value)
    } catch {
      // Stockage indisponible : la pastille reviendra au prochain chargement, sans conséquence.
    }
  }

  return { showNewBadge, markChallengeSeen }
}
