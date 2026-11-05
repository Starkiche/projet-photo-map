<template>
  <div v-if="visible" class="grace-banner" role="alert">
    <!-- Fin d'un premium avec un stockage au-dessus du gratuit : rappel en haut de chaque page pendant
         les 15 jours avant la suppression des photos les plus récentes (cf. lib/plans.ts côté serveur).
         Masquable pour la session en cours. -->
    <v-icon :icon="mdiAlertOutline" size="20" class="grace-banner__icon" />
    <div class="grace-banner__text">
      Votre offre Premium est terminée et vous dépassez les {{ formatStorage(PLAN_LIMITS.free.storageMb) }} gratuits : vos photos les
      plus récentes seront supprimées le <strong>{{ deletionLabel }}</strong>.
      <RouterLink :to="{ name: RouteName.PREMIUM }" class="grace-banner__link">En savoir plus</RouterLink>
    </div>
    <button type="button" class="grace-banner__close" aria-label="Masquer" @click="dismiss">
      <v-icon :icon="mdiClose" size="18" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { formatStorage, PLAN_LIMITS } from '@/constants/plans'
import RouteName from '@/router/RouteName'
import { usePlanStore } from '@/stores/planStore'
import { mdiAlertOutline, mdiClose } from '@mdi/js'
import { computed, ref } from 'vue'
import { RouterLink, useRoute } from 'vue-router'

const DISMISS_KEY = 'premium-grace-banner-dismissed'

const planStore = usePlanStore()
const route = useRoute()

const readDismissed = () => {
  try {
    return sessionStorage.getItem(DISMISS_KEY) === planStore.plan?.deletionAt
  } catch {
    return false
  }
}
const dismissed = ref(false)

const visible = computed(
  () => planStore.deletionPending && !dismissed.value && !readDismissed() && route.name !== RouteName.PREMIUM
)
const deletionLabel = computed(() =>
  planStore.plan?.deletionAt
    ? new Date(planStore.plan.deletionAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
    : ''
)

const dismiss = () => {
  dismissed.value = true
  try {
    sessionStorage.setItem(DISMISS_KEY, planStore.plan?.deletionAt ?? '')
  } catch {
    // Stockage indisponible : masqué jusqu'au rechargement.
  }
}
</script>

<style scoped>
.grace-banner {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  margin: 12px 16px 0;
  padding: 12px 14px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-error), var(--pm-alpha-8));
  border: 1px solid rgba(var(--v-theme-error), var(--pm-alpha-35));
  color: rgb(var(--v-theme-on-surface));
  font-size: var(--pm-text-md);
  line-height: 1.4;
}

.grace-banner__icon {
  color: rgb(var(--v-theme-error));
  flex-shrink: 0;
  margin-top: 1px;
}

.grace-banner__text {
  flex: 1;
}

.grace-banner__link {
  margin-left: 4px;
  font-weight: 700;
  color: rgb(var(--v-theme-error));
}

.grace-banner__close {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 50%;
  background: none;
  color: inherit;
  cursor: pointer;
}
</style>
