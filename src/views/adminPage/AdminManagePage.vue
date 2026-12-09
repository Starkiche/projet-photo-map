<template>
  <!-- Admin › Gestion : comptes (recherche, suppression), photos signalées, inscriptions, défi du jour,
       centre d'aide. -->
  <AdminLayout title="Gestion" subtitle="Comptes, signalements, inscriptions, défi du jour et centre d'aide." :icon="mdiCogOutline">
    <div class="manage-grid">
      <!-- Comptes -->
      <section class="admin-card manage-accounts">
        <div class="admin-card__head">
          <span class="admin-card__icon"><v-icon :icon="mdiAccountGroupOutline" size="20" /></span>
          <div class="flex-grow-1">
            <h2 class="admin-card__title">Comptes</h2>
            <div class="admin-card__subtitle">{{ formatNumber(totalUsers) }} utilisateur{{ totalUsers > 1 ? 's' : '' }}</div>
          </div>
        </div>
        <v-text-field
          v-model="userSearch"
          :prepend-inner-icon="mdiMagnify"
          placeholder="Rechercher (nom, pseudo, email)"
          variant="solo-filled"
          rounded="pill"
          flat
          density="comfortable"
          hide-details
          clearable
          class="mb-3"
        />
        <div v-if="usersLoading" class="d-flex justify-center py-6">
          <v-progress-circular indeterminate color="primary" size="26" />
        </div>
        <div v-else-if="!managedUsers.length" class="manage-empty">Aucun utilisateur trouvé.</div>
        <div v-else class="manage-users">
          <!-- Une ligne par compte : avatar | infos (nom, email, dates, puis pastilles) | actions, toujours
               alignées à droite sur une seule ligne (jamais renvoyées sous l'utilisateur). -->
          <div v-for="u in managedUsers" :key="u.username" class="manage-user">
            <router-link :to="{ name: RouteName.USER_PROFILE, params: { username: u.username } }" class="manage-user__avatar" tabindex="-1">
              <v-avatar size="40" color="primary">
                <v-img alt="" v-if="u.avatarUrl" :src="u.avatarUrl" cover />
                <span v-else class="font-weight-bold text-white">{{ (u.displayName || u.username).charAt(0).toUpperCase() }}</span>
              </v-avatar>
            </router-link>
            <div class="manage-user__body">
              <router-link :to="{ name: RouteName.USER_PROFILE, params: { username: u.username } }" class="manage-user__link">
                <span class="manage-user__name">{{ u.displayName || u.username }}</span>
                <span class="manage-user__username">@{{ u.username }}</span>
              </router-link>
              <span v-if="u.email" class="manage-user__meta manage-user__email">{{ u.email }}</span>
              <span class="manage-user__meta">
                Inscrit le {{ formatDay(u.createdAt) }} · Dernière connexion : {{ u.lastSeenAt ? formatDayTime(u.lastSeenAt) : '—' }}
              </span>
              <div v-if="u.isAdmin || u.isPremium || u.appOpenedAt || u.pushDevices.length" class="manage-user__pills">
                <span v-if="u.isAdmin" class="admin-pill admin-pill--ok">Admin</span>
                <span v-if="u.isPremium" class="admin-pill admin-pill--premium" :title="u.premiumUntil ? `Jusqu'au ${formatDay(u.premiumUntil)}` : 'Sans date de fin'">
                  <v-icon :icon="mdiCrown" size="12" />
                  Premium<template v-if="u.premiumUntil"> · {{ formatDay(u.premiumUntil) }}</template>
                </span>
                <!-- App installée (déjà ouverte depuis l'écran d'accueil). -->
                <span v-if="u.appOpenedAt" class="admin-pill admin-pill--device" :title="`App installée · dernière ouverture : ${formatDayTime(u.appOpenedAt)}`">
                  <v-icon :icon="mdiCellphone" size="12" />
                  App
                </span>
                <!-- Notifications : un abonnement par navigateur (survol : la liste des appareils). -->
                <span v-if="u.pushDevices.length" class="admin-pill admin-pill--device" :title="pushDevicesTitle(u)">
                  <v-icon :icon="mdiBellRingOutline" size="12" />
                  Notifs<template v-if="u.pushDevices.length > 1"> · {{ u.pushDevices.length }}</template>
                </span>
              </div>
            </div>
            <div class="manage-user__actions">
              <!-- Offre Premium : activée à la main tant que le paiement n'existe pas (PUT /api/admin/users/:username/plan). -->
              <v-menu location="bottom end">
                <template #activator="{ props: menuProps }">
                  <PmIconBtn v-bind="menuProps" :icon="mdiCrownOutline" label="Offre Premium" :loading="planLoading === u.username" />
                </template>
                <v-list density="compact">
                  <v-list-item v-for="option in PREMIUM_OPTIONS" :key="option.label" :title="option.label" @click="setPlan(u, 'premium', option.months)" />
                  <v-list-item v-if="u.isPremium" title="Retirer le Premium" base-color="error" @click="setPlan(u, 'free')" />
                </v-list>
              </v-menu>
              <PmIconBtn :icon="mdiBellRingOutline" label="Envoyer une notification" @click="openMessage(u)" />
              <!-- Un admin ne se supprime pas d'ici : place gardée pour aligner les colonnes. -->
              <PmIconBtn v-if="!u.isAdmin" :icon="mdiDeleteOutline" label="Supprimer le compte" tone="danger" @click="confirmDeleteUser(u.username)" />
              <span v-else class="manage-user__action-spacer" aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>

      <div class="manage-side">
        <!-- Photos signalées par les utilisateurs : classer sans suite, ou supprimer la photo (son
             propriétaire reçoit une notification « supprimée par un administrateur »). -->
        <section class="admin-card">
          <div class="admin-card__head">
            <span class="admin-card__icon"><v-icon :icon="mdiFlagOutline" size="20" /></span>
            <div class="flex-grow-1">
              <h2 class="admin-card__title">Photos signalées</h2>
              <div class="admin-card__subtitle">
                {{ reportedPhotos.length ? `${reportedPhotos.length} photo${reportedPhotos.length > 1 ? 's' : ''} à traiter.` : 'Aucun signalement en attente.' }}
                Supprimer prévient son propriétaire ; classer garde la photo.
              </div>
            </div>
          </div>
          <div v-if="reportedPhotos.length" class="manage-requests">
            <div v-for="r in reportedPhotos" :key="r.photoId" class="manage-request align-start">
              <router-link :to="{ name: RouteName.VOYAGE_CONSULT, params: { folder: r.folder } }" class="flex-shrink-0">
                <v-img :src="r.thumb" :alt="`Voir l'album de la photo « ${r.title || 'Sans titre'} »`" width="64" height="64" cover rounded="lg" />
              </router-link>
              <div class="manage-request__who">
                <span class="manage-user__name">{{ r.title || 'Sans titre' }}</span>
                <span class="manage-user__username">
                  Album « {{ r.albumTitle }} »<template v-if="r.ownerUsername"> · @{{ r.ownerUsername }}</template>
                </span>
                <span class="manage-user__meta font-weight-bold text-error">
                  {{ r.reports.length }} signalement{{ r.reports.length > 1 ? 's' : '' }}
                </span>
                <span v-for="(report, i) in r.reports" :key="i" class="manage-user__meta">
                  {{ PHOTO_REPORT_REASON_LABELS[report.reason] ?? report.reason }}
                  <template v-if="report.comment"> : « {{ report.comment }} »</template>
                  — {{ report.reporterUsername ? `@${report.reporterUsername}` : 'compte supprimé' }}, {{ formatDateTime(report.createdAt) }}
                </span>
              </div>
              <div class="manage-request__actions">
                <PmBtn variant="outline" size="sm" text="Classer" :disabled="reportLoading !== null" @click="dismissReport(r)" />
                <v-menu location="bottom end">
                  <template #activator="{ props: menuProps }">
                    <PmBtn tone="danger" size="sm" v-bind="menuProps" text="Supprimer" :loading="reportLoading === r.photoId" :disabled="reportLoading !== null" />
                  </template>
                  <v-list density="compact">
                    <v-list-item title="Supprimer définitivement la photo" base-color="error" :prepend-icon="mdiDeleteOutline" @click="deleteReportedPhoto(r)" />
                  </v-list>
                </v-menu>
              </div>
            </div>
          </div>
        </section>

        <!-- Demandes d'inscription : l'email de confirmation ne part qu'une fois la demande validée. -->
        <section class="admin-card">
          <div class="admin-card__head">
            <span class="admin-card__icon"><v-icon :icon="mdiAccountClockOutline" size="20" /></span>
            <div class="flex-grow-1">
              <h2 class="admin-card__title">Demandes d'inscription</h2>
              <div class="admin-card__subtitle">
                {{ registrationRequests.length ? `${registrationRequests.length} en attente` : 'Aucune demande en attente.' }}
                Valider envoie l'email de confirmation ; refuser supprime la demande, sans prévenir la personne.
              </div>
            </div>
          </div>
          <div v-if="registrationRequests.length" class="manage-requests">
            <div v-for="r in registrationRequests" :key="r.id" class="manage-request">
              <div class="manage-request__who">
                <span class="manage-user__name">{{ r.firstName }} {{ r.lastName }} <span class="manage-user__username">@{{ r.username }}</span></span>
                <a :href="`mailto:${r.email}`" class="manage-request__email">{{ r.email }}</a>
                <span class="manage-user__username">Demandé le {{ formatDateTime(r.createdAt) }}</span>
              </div>
              <div class="manage-request__actions">
                <PmBtn size="sm" text="Valider" :loading="requestLoading === r.id" :disabled="requestLoading !== null" @click="answerRequest(r, true)" />
                <PmBtn variant="outline" size="sm" text="Refuser" :disabled="requestLoading !== null" @click="answerRequest(r, false)" />
              </div>
            </div>
          </div>
        </section>

        <!-- Inscriptions -->
        <!-- Deux réglages alignés, même mise en page : inscriptions ouvertes, puis validation par un
             admin (désactivée : tout le monde peut s'inscrire directement). -->
        <section class="admin-card">
          <div class="admin-card__head mb-0">
            <span class="admin-card__icon"><v-icon :icon="mdiAccountPlusOutline" size="20" /></span>
            <h2 class="admin-card__title">Inscriptions</h2>
          </div>
          <div class="manage-option">
            <div class="flex-grow-1">
              <div class="manage-option__title">Inscriptions ouvertes</div>
              <div class="admin-card__subtitle">
                {{ registrationsEnabled ? 'Oui : tout le monde peut demander un compte.' : 'Non : plus aucune inscription possible, même via l\'API.' }}
              </div>
            </div>
            <v-switch
              v-model="registrationsEnabled"
              color="primary"
              hide-details
              inset
              :loading="registrationsToggleLoading"
              @update:model-value="onToggleRegistrations"
            />
          </div>
          <div class="manage-option">
            <div class="flex-grow-1">
              <div class="manage-option__title">Sur validation</div>
              <div class="admin-card__subtitle">
                {{
                  approvalRequired
                    ? 'Oui : chaque demande vous est notifiée, l\'email de confirmation ne part qu\'une fois validée.'
                    : 'Non : l\'email de confirmation part dès l\'inscription, sans notification.'
                }}
              </div>
            </div>
            <v-switch
              v-model="approvalRequired"
              color="primary"
              hide-details
              inset
              :disabled="!registrationsEnabled"
              :loading="approvalToggleLoading"
              @update:model-value="onToggleApproval"
            />
          </div>
        </section>

        <!-- Centre d'aide -->
        <section class="admin-card">
          <div class="admin-card__head">
            <span class="admin-card__icon"><v-icon :icon="mdiLifebuoy" size="20" /></span>
            <div class="flex-grow-1">
              <h2 class="admin-card__title">Centre d'aide</h2>
              <div class="admin-card__subtitle">Géré directement sur la page Aide, avec le « Mode édition ».</div>
            </div>
          </div>
          <div class="manage-help-stats">
            <div><strong>{{ helpStats.categories }}</strong><span>catégories</span></div>
            <div><strong>{{ helpStats.published }}</strong><span>sujets publiés</span></div>
            <div><strong>{{ helpStats.drafts }}</strong><span>brouillons</span></div>
          </div>
          <PmBtn variant="outline" text="Ouvrir l'aide" block class="mt-3" :icon="mdiArrowRight" :to="{ name: RouteName.HELP }" />
        </section>

        <!-- Défi du jour -->
        <section class="admin-card">
          <div class="admin-card__head">
            <span class="admin-card__icon"><v-icon :icon="mdiMapMarkerQuestionOutline" size="20" /></span>
            <div class="flex-grow-1">
              <h2 class="admin-card__title">Défi du jour</h2>
              <div class="admin-card__subtitle">Désactiver un jour (photos inadaptées…) avec un message pour tous.</div>
            </div>
          </div>
          <AdminChallengeCard class="manage-challenge" />
        </section>
      </div>
    </div>
  </AdminLayout>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import ModalAdminDeleteUser from '@/components/app/ModalAdminDeleteUser.vue'
import ModalAdminMessageUser from '@/components/app/ModalAdminMessageUser.vue'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { authService, extractAuthErrorReason, translateAuthErrorReason, type RegistrationRequest } from '@/services/authService'
import { helpService } from '@/services/helpService'
import { PHOTO_REPORT_REASON_LABELS, photoReportsService, type ReportedPhoto } from '@/services/photoReportsService'
import { usersService, type AdminUserSummary } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import useToast from '@/composables/utils/useToast'
import { useNotificationsStore } from '@/stores/notificationsStore'
import {
  mdiAccountClockOutline,
  mdiAccountGroupOutline,
  mdiAccountPlusOutline,
  mdiArrowRight,
  mdiBellRingOutline,
  mdiCellphone,
  mdiCogOutline,
  mdiCrown,
  mdiCrownOutline,
  mdiDeleteOutline,
  mdiFlagOutline,
  mdiLifebuoy,
  mdiMagnify,
  mdiMapMarkerQuestionOutline
} from '@mdi/js'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { formatNumber } from './adminFormat'
import AdminChallengeCard from './components/AdminChallengeCard.vue'
import AdminLayout from './components/AdminLayout.vue'

const authStore = useAuthStore()
const modalStore = useModalStore()
const toast = useToast()
const notificationsStore = useNotificationsStore()
const { homeRoute } = useHomeRoute()
const API_BASE = import.meta.env.VITE_API_URL || '/api'

// ─── Inscriptions ───
const registrationsEnabled = ref(true)
const registrationsToggleLoading = ref(false)

async function loadRegistrationsEnabled() {
  const res = await fetch(`${API_BASE}/settings/registrations-enabled`)
  const data = await res.json()
  registrationsEnabled.value = data.enabled !== false
}

async function onToggleRegistrations(value: boolean | null) {
  registrationsToggleLoading.value = true
  try {
    const token = localStorage.getItem('authToken')
    await fetch(`${API_BASE}/admin/registrations-enabled`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ enabled: value === true })
    })
  } finally {
    registrationsToggleLoading.value = false
  }
}

// ─── Validation des inscriptions ───
const approvalRequired = ref(true)
const approvalToggleLoading = ref(false)

async function loadApprovalRequired() {
  approvalRequired.value = (await authService.adminGetRegistrationsApproval()).required
}

async function onToggleApproval(value: boolean | null) {
  approvalToggleLoading.value = true
  try {
    await authService.adminSetRegistrationsApproval(value === true)
  } catch {
    approvalRequired.value = value !== true
    toast.displayError({ message: 'Réglage non enregistré, réessayez.' })
  } finally {
    approvalToggleLoading.value = false
  }
}

// ─── Demandes d'inscription ───
const registrationRequests = ref<RegistrationRequest[]>([])
const requestLoading = ref<number | null>(null)

async function loadRegistrationRequests() {
  registrationRequests.value = await authService.adminListRegistrationRequests()
}

async function answerRequest(request: RegistrationRequest, approve: boolean) {
  requestLoading.value = request.id
  try {
    if (approve) await authService.adminApproveRegistrationRequest(request.id)
    else await authService.adminRejectRegistrationRequest(request.id)
    toast.displaySuccess({
      message: approve ? `Email de confirmation envoyé à ${request.email}.` : `Demande de ${request.email} refusée.`,
      hideCloseButton: true
    })
  } catch (err) {
    toast.displayError({ message: translateAuthErrorReason(extractAuthErrorReason(err), 'Action impossible, réessayez.') })
  } finally {
    requestLoading.value = null
    // Demande traitée (ou déjà traitée / pseudo pris entre-temps) : liste et notifications relues.
    await loadRegistrationRequests().catch(() => undefined)
    await notificationsStore.fetchList().catch(() => undefined)
  }
}

// ─── Photos signalées ───
const reportedPhotos = ref<ReportedPhoto[]>([])
const reportLoading = ref<number | null>(null)

async function loadReportedPhotos() {
  reportedPhotos.value = await photoReportsService.adminList()
}

async function handleReport(report: ReportedPhoto, action: () => Promise<void>, successMessage: string) {
  reportLoading.value = report.photoId
  try {
    await action()
    toast.displaySuccess({ message: successMessage, hideCloseButton: true })
  } catch {
    toast.displayError({ message: 'Action impossible, réessayez.' })
  } finally {
    reportLoading.value = null
    // Signalement traité : liste et notifications (« photo signalée ») relues.
    await loadReportedPhotos().catch(() => undefined)
    await notificationsStore.fetchList().catch(() => undefined)
  }
}

const dismissReport = (report: ReportedPhoto) =>
  handleReport(report, () => photoReportsService.adminDismiss(report.photoId), 'Signalement classé, la photo est conservée.')

const deleteReportedPhoto = (report: ReportedPhoto) =>
  handleReport(
    report,
    () => photoReportsService.adminDeletePhoto(report.photoId),
    report.ownerUsername ? `Photo supprimée, @${report.ownerUsername} a été prévenu·e.` : 'Photo supprimée.'
  )

const formatDateTime = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

// ─── Comptes ───
const userSearch = ref<string | null>('')
const managedUsers = ref<AdminUserSummary[]>([])
const totalUsers = ref(0)
const usersLoading = ref(false)
let userSearchTimeout: ReturnType<typeof setTimeout> | null = null

async function loadManagedUsers() {
  usersLoading.value = true
  try {
    const result = await usersService.adminListUsers({ q: userSearch.value || undefined, limit: 50 })
    managedUsers.value = result.users
    if (!userSearch.value) totalUsers.value = result.total
  } finally {
    usersLoading.value = false
  }
}

watch(userSearch, () => {
  if (userSearchTimeout) clearTimeout(userSearchTimeout)
  userSearchTimeout = setTimeout(loadManagedUsers, 300)
})
onBeforeUnmount(() => {
  if (userSearchTimeout) clearTimeout(userSearchTimeout)
})

// ─── Offre Premium ───
const PREMIUM_OPTIONS = [
  { label: 'Premium 1 mois', months: 1 },
  { label: 'Premium 1 an', months: 12 },
  { label: 'Premium sans date de fin', months: null }
]
const planLoading = ref<string | null>(null)
const formatDay = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
const formatDayTime = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })

async function setPlan(user: AdminUserSummary, plan: 'free' | 'premium', months?: number | null) {
  let until: string | null = null
  if (plan === 'premium' && months) {
    const date = new Date()
    date.setMonth(date.getMonth() + months)
    until = date.toISOString()
  }
  planLoading.value = user.username
  try {
    const result = await usersService.adminSetPlan(user.username, plan, until)
    user.isPremium = result.isPremium
    user.premiumUntil = result.premiumUntil
    toast.displaySuccess({
      message: plan === 'premium' ? `@${user.username} est Premium.` : `@${user.username} repasse à l'offre gratuite.`,
      hideCloseButton: true
    })
  } catch {
    toast.displayError({ message: "Impossible de modifier l'offre de ce compte." })
  } finally {
    planLoading.value = null
  }
}

// Survol de la pastille « Notifs » : chaque appareil abonné, avec sa date d'abonnement.
const pushDevicesTitle = (user: AdminUserSummary) =>
  ['Notifications activées sur :', ...user.pushDevices.map((d) => `• ${d.label} (depuis le ${formatDay(d.since)})`)].join('\n')

function openMessage(user: AdminUserSummary) {
  modalStore.open({ component: ModalAdminMessageUser, componentProps: { username: user.username, name: user.displayName || user.username } })
}

function confirmDeleteUser(username: string) {
  modalStore.open({ component: ModalAdminDeleteUser, componentProps: { username, onDeleted: loadManagedUsers } })
}

// ─── Centre d'aide ───
const helpStats = ref({ categories: 0, published: 0, drafts: 0 })
async function loadHelpStats() {
  const categories = await helpService.list()
  const topics = categories.flatMap((c) => c.topics)
  helpStats.value = {
    categories: categories.length,
    published: topics.filter((t) => t.published).length,
    drafts: topics.filter((t) => !t.published).length
  }
}

onMounted(async () => {
  if (!authStore.isAdmin) {
    router.push(homeRoute())
    return
  }
  await Promise.all([
    loadRegistrationsEnabled().catch(() => undefined),
    loadManagedUsers().catch(() => undefined),
    loadRegistrationRequests().catch(() => undefined),
    loadReportedPhotos().catch(() => undefined),
    loadApprovalRequired().catch(() => undefined),
    loadHelpStats().catch(() => undefined)
  ])
  useLoaderStore().hide()
})
</script>

<style scoped>
.manage-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
  align-items: start;
  gap: 16px;
}

/* minmax(0, 1fr) et non 1fr : une colonne 1fr ne descend pas sous la largeur de son contenu le plus
   large (email, ligne d'utilisateur…), ce qui élargissait toute la page sur mobile. */
@media (max-width: 1023px) {
  .manage-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

.manage-grid > * {
  min-width: 0;
}

.manage-side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.admin-card {
  padding: 20px;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-md);
}

.admin-card__head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 14px;
}

.admin-card__icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.admin-card__title {
  margin: 0;
  font-size: var(--pm-text-xl);
  font-weight: 800;
}

.admin-card__subtitle {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.manage-empty {
  padding: 24px 0;
  text-align: center;
  font-size: var(--pm-text-md);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.manage-option {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid rgba(var(--v-border-color), 0.12);
}

/* Interrupteurs de largeur fixe : alignés d'une ligne à l'autre. */
.manage-option :deep(.v-switch) {
  flex: 0 0 auto;
}

.manage-option__title {
  font-size: var(--pm-text-md);
  font-weight: 700;
}

.manage-requests {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.manage-request {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-4));
}

.manage-request__who {
  display: flex;
  flex: 1 1 180px;
  flex-direction: column;
  min-width: 0;
}

/* Un email n'a pas de point de coupure : sans ça, il impose sa largeur à la carte. */
.manage-request__email {
  font-size: var(--pm-text-sm);
  overflow-wrap: anywhere;
  color: rgb(var(--v-theme-primaryText));
}

.manage-request__actions {
  display: flex;
  gap: 8px;
}

.manage-users {
  display: flex;
  flex-direction: column;
  max-height: 620px;
  overflow-y: auto;
}

.manage-user {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 10px 8px;
  border-radius: var(--pm-radius-lg);
}

.manage-user + .manage-user {
  border-top: 1px solid rgba(var(--v-border-color), 0.08);
}

.manage-user:hover {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-4));
}

.manage-user__avatar {
  align-self: start;
}

.manage-user__body {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.manage-user__link {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  color: inherit;
  text-decoration: none;
}

.manage-user__link:hover .manage-user__name {
  text-decoration: underline;
}

.manage-user__link .manage-user__username {
  flex-shrink: 0;
}

.manage-user__pills {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 6px;
}

.manage-user__actions {
  display: flex;
  align-items: center;
  gap: 2px;
}

.manage-user__action-spacer {
  width: 36px;
}

/* Écran étroit : le pseudo passe sous le nom, les actions restent à droite. */
@media (max-width: 559px) {
  .manage-user {
    gap: 10px;
    padding: 10px 4px;
  }

  .manage-user__link {
    flex-direction: column;
    gap: 0;
  }
}

.manage-user__name {
  overflow: hidden;
  font-weight: 700;
  font-size: var(--pm-text-md);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.manage-user__username {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.manage-user__meta {
  font-size: var(--pm-text-2xs);
  overflow-wrap: anywhere;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.manage-user__email {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  user-select: all;
}

.admin-pill {
  padding: 2px 10px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-2xs);
  font-weight: 800;
}

.admin-pill--premium {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  background: linear-gradient(135deg, rgb(var(--v-theme-pmGold)), rgb(var(--v-theme-pmGoldLight)));
  color: rgb(var(--v-theme-pmUmber));
}

.admin-pill--ok {
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.admin-pill--device {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.manage-help-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.manage-help-stats > div {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 12px 6px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-8));
}

.manage-help-stats strong {
  font-size: var(--pm-text-2xl);
  font-weight: 800;
}

.manage-help-stats span {
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* La carte du défi garde son contenu, sans son propre cadre. */
.manage-challenge:deep(.v-card),
.manage-challenge {
  border: none !important;
  padding: 0 !important;
  box-shadow: none !important;
  background: transparent !important;
}
</style>
