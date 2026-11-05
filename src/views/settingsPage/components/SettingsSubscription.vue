<template>
  <section class="settings-section">
    <!-- Paramètres › Abonnement : statut de l'offre Premium (depuis quand, prochain paiement, fin),
         résiliation à la fin de la période en cours. Le paiement en ligne n'est pas encore branché :
         aucun prélèvement réel, le premium est activé depuis l'administration. Styles :
         settingsSections.scss. -->
    <header class="settings-section__header">
      <span class="settings-section__icon subscription__header-icon"><v-icon :icon="mdiCrownOutline" size="24" /></span>
      <div>
        <h2 class="settings-section__title">Abonnement</h2>
        <p class="settings-section__subtitle">Votre offre Photo Map et son renouvellement.</p>
      </div>
    </header>

    <div v-if="!plan" class="d-flex justify-center py-6">
      <v-progress-circular indeterminate color="primary" size="26" />
    </div>

    <template v-else-if="plan.isPremium">
      <div class="settings-card-label">Mon offre</div>
      <div class="settings-card">
        <div class="settings-item">
          <span class="settings-item__icon subscription__gold-icon"><v-icon :icon="mdiCrown" size="20" /></span>
          <span class="settings-item__text">
            <span class="settings-item__label">Premium</span>
            <span class="settings-item__hint">{{ plan.priceEurPerMonth }} € / mois</span>
          </span>
          <span class="subscription__status" :class="{ 'subscription__status--ending': plan.cancelAtPeriodEnd }">
            {{ plan.cancelAtPeriodEnd ? 'Résilié' : 'Actif' }}
          </span>
        </div>
        <div v-if="plan.premiumSince" class="settings-item">
          <span class="settings-item__icon"><v-icon :icon="mdiCalendarCheckOutline" size="20" /></span>
          <span class="settings-item__text">
            <span class="settings-item__label">Abonné depuis le</span>
            <span class="settings-item__value">{{ formatDate(plan.premiumSince) }}</span>
          </span>
        </div>
        <div v-if="plan.nextPaymentAt" class="settings-item">
          <span class="settings-item__icon"><v-icon :icon="mdiCreditCardOutline" size="20" /></span>
          <span class="settings-item__text">
            <span class="settings-item__label">Prochain paiement</span>
            <span class="settings-item__value">{{ plan.priceEurPerMonth }} € le {{ formatDate(plan.nextPaymentAt) }}</span>
          </span>
        </div>
        <div v-else-if="plan.cancelAtPeriodEnd && plan.premiumUntil" class="settings-item">
          <span class="settings-item__icon"><v-icon :icon="mdiCalendarRemoveOutline" size="20" /></span>
          <span class="settings-item__text">
            <span class="settings-item__label">Premium jusqu'au</span>
            <span class="settings-item__value">{{ formatDate(plan.premiumUntil) }}</span>
            <span class="settings-item__hint">Aucun nouveau paiement. Votre compte repassera ensuite à l'offre gratuite.</span>
          </span>
        </div>
        <div v-else-if="!plan.premiumUntil" class="settings-item">
          <span class="settings-item__icon"><v-icon :icon="mdiGiftOutline" size="20" /></span>
          <span class="settings-item__text">
            <span class="settings-item__label">Premium offert</span>
            <span class="settings-item__hint">Sans date de fin, aucun paiement.</span>
          </span>
        </div>
        <RouterLink :to="{ name: RouteName.PREMIUM }" class="settings-item subscription__link">
          <span class="settings-item__icon"><v-icon :icon="mdiStarFourPointsOutline" size="20" /></span>
          <span class="settings-item__text">
            <span class="settings-item__label">Mes avantages Premium</span>
          </span>
          <v-icon :icon="mdiChevronRight" size="20" class="settings-item__chevron" />
        </RouterLink>
      </div>

      <!-- Résiliation (ou retour en arrière) : seulement pour un abonnement avec une date de fin. -->
      <template v-if="plan.premiumUntil">
        <div v-if="!plan.cancelAtPeriodEnd" class="settings-card-label">Résiliation</div>
        <div v-if="!plan.cancelAtPeriodEnd" class="settings-card settings-card--danger">
          <div class="settings-item">
            <span class="settings-item__icon"><v-icon :icon="mdiCloseCircleOutline" size="20" /></span>
            <span class="settings-item__text">
              <span class="settings-item__label">Résilier mon abonnement</span>
              <span class="settings-item__hint">
                Vous restez Premium jusqu'au {{ formatDate(plan.premiumUntil) }}, sans nouveau paiement.
              </span>
            </span>
          </div>
          <div class="px-4 pb-4">
            <BaseBtnPrimary text="Résilier mon abonnement" color="error" variant="outlined" block :loading="isSaving" @click="openCancel" />
          </div>
        </div>
        <BaseBtnPrimary
          v-else
          text="Reprendre mon abonnement"
          :prepend-icon="mdiRestore"
          block
          :loading="isSaving"
          @click="resume"
        />
      </template>
    </template>

    <!-- Offre gratuite -->
    <template v-else>
      <div class="settings-card-label">Mon offre</div>
      <div class="settings-card">
        <div class="settings-item">
          <span class="settings-item__icon"><v-icon :icon="mdiAccountOutline" size="20" /></span>
          <span class="settings-item__text">
            <span class="settings-item__label">Offre gratuite</span>
            <span class="settings-item__hint">{{ formatStorage(PLAN_LIMITS.free.storageMb) }} de stockage, sans engagement.</span>
          </span>
        </div>
        <div v-if="plan.deletionAt" class="settings-item">
          <span class="settings-item__icon subscription__warning-icon"><v-icon :icon="mdiAlertOutline" size="20" /></span>
          <span class="settings-item__text">
            <span class="settings-item__label">Premium terminé</span>
            <span class="settings-item__hint">
              Au-delà de {{ formatStorage(PLAN_LIMITS.free.storageMb) }}, vos photos les plus récentes seront supprimées le
              {{ formatDate(plan.deletionAt) }}.
            </span>
          </span>
        </div>
      </div>
      <RouterLink :to="{ name: RouteName.PREMIUM }" class="subscription__cta">
        <v-icon :icon="mdiCrownOutline" size="18" />
        Découvrir Premium · {{ plan.priceEurPerMonth }} € / mois
      </RouterLink>
    </template>

    <p class="subscription__note">Le paiement en ligne n'est pas encore ouvert : aucun prélèvement n'est effectué pour l'instant.</p>
  </section>
</template>

<script setup lang="ts">
import ModalConfirmCancelPremium from '@/components/app/ModalConfirmCancelPremium.vue'
import useToast from '@/composables/utils/useToast'
import { formatStorage, PLAN_LIMITS } from '@/constants/plans'
import RouteName from '@/router/RouteName'
import { usersService } from '@/services/usersService'
import useModalStore from '@/stores/modalStore'
import { usePlanStore } from '@/stores/planStore'
import {
  mdiAccountOutline,
  mdiAlertOutline,
  mdiCalendarCheckOutline,
  mdiCalendarRemoveOutline,
  mdiChevronRight,
  mdiCloseCircleOutline,
  mdiCreditCardOutline,
  mdiCrown,
  mdiCrownOutline,
  mdiGiftOutline,
  mdiRestore,
  mdiStarFourPointsOutline
} from '@mdi/js'
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'

const planStore = usePlanStore()
const modalStore = useModalStore()
const toast = useToast()
const plan = computed(() => planStore.plan)
const isSaving = ref(false)

const formatDate = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

const save = async (action: () => Promise<typeof planStore.plan>, success: string) => {
  isSaving.value = true
  try {
    planStore.plan = await action()
    toast.displaySuccess({ message: success, hideCloseButton: true })
  } catch {
    toast.displayError({ message: "Impossible de modifier votre abonnement pour l'instant." })
  } finally {
    isSaving.value = false
  }
}

const openCancel = () => {
  if (!plan.value?.premiumUntil) return
  modalStore.open({
    component: ModalConfirmCancelPremium,
    componentProps: {
      premiumUntil: plan.value.premiumUntil,
      onConfirmed: () => save(usersService.cancelMyPremium, 'Abonnement résilié. Vous restez Premium jusqu’à la fin de la période.')
    }
  })
}

const resume = () => save(usersService.resumeMyPremium, 'Abonnement repris.')

onMounted(() => {
  void planStore.refresh()
})
</script>

<style scoped>
.subscription__header-icon {
  background: linear-gradient(135deg, rgb(var(--v-theme-pmGold)), rgb(var(--v-theme-pmGoldLight)));
  color: rgb(var(--v-theme-pmUmber));
  box-shadow: var(--pm-shadow-strong);
}

.subscription__gold-icon {
  background: linear-gradient(135deg, rgb(var(--v-theme-pmGold)), rgb(var(--v-theme-pmGoldLight))) !important;
  color: rgb(var(--v-theme-pmUmber)) !important;
}

.subscription__warning-icon {
  color: rgb(var(--v-theme-error)) !important;
  background: rgba(var(--v-theme-error), var(--pm-alpha-12)) !important;
}

.subscription__status {
  flex-shrink: 0;
  padding: 3px 10px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-xs);
  font-weight: 800;
  background: rgba(var(--v-theme-success), var(--pm-alpha-12));
  color: rgb(var(--v-theme-success));
}

.subscription__status--ending {
  background: rgba(var(--v-theme-warning), var(--pm-alpha-18));
  color: rgb(var(--v-theme-warning));
}

.subscription__link {
  color: inherit;
  text-decoration: none;
}

.subscription__cta {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 12px 18px;
  border-radius: var(--pm-radius-pill);
  background: linear-gradient(135deg, rgb(var(--v-theme-pmGold)), rgb(var(--v-theme-pmGoldLight)));
  color: rgb(var(--v-theme-pmUmber));
  font-weight: 800;
  text-decoration: none;
  box-shadow: var(--pm-shadow-strong);
}

.subscription__note {
  margin: 0 4px;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}
</style>
