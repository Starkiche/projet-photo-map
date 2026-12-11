import { PLAN_LIMITS, type IPlanLimits, type IUserPlan } from '@/constants/plans'
import { usersService } from '@/services/usersService'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

// Offre du compte connecté (GET /api/users/me/plan) : limites à afficher, statut premium, période
// de grâce après la fin d'un premium. Limites gratuites tant qu'elle n'est pas chargée (le serveur
// applique de toute façon les vraies limites).
export const usePlanStore = defineStore('plan', () => {
  const plan = ref<IUserPlan | null>(null)
  let loading: Promise<void> | null = null

  const limits = computed<IPlanLimits>(() => plan.value?.limits ?? PLAN_LIMITS.free)
  const isPremium = computed(() => !!plan.value?.isPremium)
  // Premium terminé et stockage au-dessus du gratuit : des photos seront supprimées à `deletionAt`.
  const deletionPending = computed(
    () => !!plan.value?.deletionAt && plan.value.usedMb > PLAN_LIMITS.free.storageMb
  )

  const refresh = async () => {
    loading = usersService
      .getMePlan()
      .then((p) => {
        plan.value = p
      })
      .catch(() => {
        // Hors ligne / non connecté : on garde les limites gratuites.
      })
      .finally(() => {
        loading = null
      })
    return loading
  }

  // Charge l'offre une fois (appels suivants : rien, ou attente du chargement en cours).
  const ensureLoaded = () => (plan.value ? Promise.resolve() : (loading ?? refresh()))

  const reset = () => {
    plan.value = null
  }

  // Stockage utilisé changé (photo ou vidéo ajoutée / supprimée, album supprimé) : la jauge
  // (SettingsStorageBar.vue) se recharge quand ce compteur change. Regroupé : un envoi en lots ou
  // une suppression en série ne recharge qu'une fois, peu après la dernière opération.
  const storageVersion = ref(0)
  let storageTimer: ReturnType<typeof setTimeout> | undefined
  const markStorageChanged = () => {
    clearTimeout(storageTimer)
    storageTimer = setTimeout(() => {
      storageVersion.value++
      void refresh()
    }, 800)
  }

  return { plan, limits, isPremium, deletionPending, refresh, ensureLoaded, reset, storageVersion, markStorageChanged }
})
