import { challengeService } from '@/services/challengeService'
import { useAuthStore } from '@/stores/authStore'
import { computed, effectScope, ref, watch } from 'vue'

// Pastille "NEW" sur l'onglet Défi : affichée tant que l'utilisateur n'a pas commencé le défi du
// jour (heure de Paris), qu'il ait ouvert l'onglet ou non. L'état vient du serveur (statut du jour
// dans le calendrier du mois) : relu au chargement, à minuit, et mis à jour dès la première réponse.

export const challengeTodayParis = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())

// État partagé par la barre du bas, la navigation PC, la page Défi et la partie.
const today = ref(challengeTodayParis())
// Jour pour lequel le défi est commencé (ou terminé), et jour pour lequel le statut est connu.
const startedDate = ref<string | null>(null)
const knownDate = ref<string | null>(null)
let pending: Promise<void> | null = null

const refresh = () => {
  pending ??= challengeService
    .month()
    .then(({ today: serverToday, days }) => {
      const status = days.find((d) => d.date === serverToday)?.status
      knownDate.value = serverToday
      // Défi désactivé ce jour-là : rien à signaler non plus.
      startedDate.value = status && status !== 'playable' ? serverToday : null
    })
    .catch(() => {
      // Serveur injoignable : pas de pastille plutôt qu'une pastille erronée.
    })
    .finally(() => {
      pending = null
    })
  return pending
}

// Passage de minuit sans recharger la page : la date du jour est relue chaque minute.
setInterval(() => (today.value = challengeTodayParis()), 60_000)

let initialized = false

export const useChallengeNewBadge = () => {
  const authStore = useAuthStore()

  if (!initialized) {
    initialized = true
    // Portée détachée : le suivi continue même quand le composant qui l'a démarré disparaît.
    effectScope(true).run(() => {
      // Connexion, déconnexion ou nouveau jour : statut relu.
      watch(
        [() => authStore.isAuthenticated, today],
        ([isAuthenticated]) => {
          startedDate.value = null
          knownDate.value = null
          if (isAuthenticated) refresh()
        },
        { immediate: true }
      )
    })
  }

  const showNewBadge = computed(
    () => authStore.isAuthenticated && knownDate.value === today.value && startedDate.value !== today.value
  )

  // Première réponse donnée au défi du jour (ChallengeGamePage.vue) : la pastille disparaît.
  const markChallengeStarted = (date: string) => {
    if (date === today.value) startedDate.value = date
  }

  return { showNewBadge, markChallengeStarted, refreshChallengeBadge: refresh }
}
