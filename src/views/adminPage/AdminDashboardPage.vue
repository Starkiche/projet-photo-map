<template>
  <div class="profil-page pa-6 pa-md-10">
    <!-- Header -->
    <div class="d-flex align-center justify-space-between mb-10">
      <div class="d-flex align-center ga-4">
        <v-avatar color="primary" size="56">
          <v-icon :icon="mdiShieldAccount" size="32" color="white" />
        </v-avatar>
        <div>
          <BaseTypography :variant="ITypographyVariant.h3" text="Administration" class="font-weight-bold" />
          <BaseTypography :variant="ITypographyVariant.body2" :text="username" class="text-medium-emphasis" />
        </div>
      </div>
      <div class="d-flex flex-wrap ga-2">
        <BaseBtnPrimary
          text="Finances"
          color="primary"
          size="small"
          :prepend-icon="mdiWalletOutline"
          @click="router.push({ name: RouteName.ADMIN_FINANCES })"
        />
        <BaseBtnPrimary
          text="Retour au profil"
          variant="outlined"
          color="primary"
          size="small"
          :prepend-icon="mdiArrowLeft"
          @click="router.push(homeRoute())"
        />
      </div>
    </div>

    <template v-if="isLoading">
      <v-row>
        <v-col v-for="i in 4" :key="i" cols="6" sm="3">
          <v-skeleton-loader type="card" height="110" />
        </v-col>
      </v-row>
    </template>

    <template v-else-if="stats">
      <!-- R2 + Postgres + Analytics -->
      <BaseTypography
        :variant="ITypographyVariant.h2"
        text="Statistiques"
        class="font-weight-bold d-block my-4 text-center"
      />
      <v-row>
        <!-- R2 -->
        <v-col cols="12" md="4">
          <BaseTypography
            :variant="ITypographyVariant.overline"
            text="Stockage R2 (ce mois)"
            class="text-medium-emphasis d-block mb-3"
          />
          <v-card rounded="lg" flat border class="pa-6">
            <template v-if="stats.r2">
              <!-- Stockage -->
              <div class="mb-4">
                <div class="d-flex justify-space-between align-baseline mb-1">
                  <BaseTypography
                    :variant="ITypographyVariant.h4"
                    :text="formatBytes(stats.r2.payloadSizeBytes)"
                    class="font-weight-bold"
                  />
                  <BaseTypography
                    :variant="ITypographyVariant.caption"
                    text="/ 10 GB gratuits"
                    class="text-medium-emphasis"
                  />
                </div>
                <v-progress-linear
                  :model-value="storagePercent"
                  :color="storagePercent > 85 ? 'error' : storagePercent > 60 ? 'warning' : 'primary'"
                  bg-color="surface-variant"
                  rounded
                  height="6"
                />
                <BaseTypography :variant="ITypographyVariant.caption" text="Stockage" class="text-medium-emphasis" />
              </div>

              <v-divider class="mb-4" />
              <BaseTypography
                :variant="ITypographyVariant.caption"
                text="OPÉRATIONS CE MOIS"
                class="text-medium-emphasis d-block mb-3"
              />

              <!-- Class A -->
              <div class="mb-3">
                <div class="d-flex justify-space-between align-baseline mb-1">
                  <div class="d-flex align-center ga-1">
                    <v-icon :icon="mdiUpload" size="14" color="warning" />
                    <BaseTypography
                      :variant="ITypographyVariant.body2"
                      :text="formatNumber(stats.r2.classARequests)"
                      class="font-weight-semiBold"
                    />
                  </div>
                  <BaseTypography
                    :variant="ITypographyVariant.caption"
                    text="/ 1 M gratuits"
                    class="text-medium-emphasis"
                  />
                </div>
                <v-progress-linear
                  :model-value="classAPercent"
                  :color="classAPercent > 85 ? 'error' : classAPercent > 60 ? 'warning' : 'warning'"
                  bg-color="surface-variant"
                  rounded
                  height="5"
                />
                <BaseTypography
                  :variant="ITypographyVariant.caption"
                  text="Class A (writes)"
                  class="text-medium-emphasis"
                />
              </div>

              <!-- Class B -->
              <div>
                <div class="d-flex justify-space-between align-baseline mb-1">
                  <div class="d-flex align-center ga-1">
                    <v-icon :icon="mdiDownload" size="14" color="info" />
                    <BaseTypography
                      :variant="ITypographyVariant.body2"
                      :text="formatNumber(stats.r2.classBRequests)"
                      class="font-weight-semiBold"
                    />
                  </div>
                  <BaseTypography
                    :variant="ITypographyVariant.caption"
                    text="/ 10 M gratuits"
                    class="text-medium-emphasis"
                  />
                </div>
                <v-progress-linear
                  :model-value="classBPercent"
                  :color="classBPercent > 85 ? 'error' : classBPercent > 60 ? 'warning' : 'info'"
                  bg-color="surface-variant"
                  rounded
                  height="5"
                />
                <BaseTypography
                  :variant="ITypographyVariant.caption"
                  text="Class B (reads)"
                  class="text-medium-emphasis"
                />
              </div>
            </template>
            <template v-else>
              <v-alert
                type="info"
                variant="tonal"
                density="compact"
                rounded="lg"
                :text="
                  stats.cfConfigured
                    ? 'Données R2 non disponibles'
                    : 'Ajoutez CF_API_TOKEN dans le .env pour activer les stats R2'
                "
              />
            </template>
          </v-card>
        </v-col>

        <!-- PostgreSQL -->
        <v-col cols="12" md="4">
          <BaseTypography
            :variant="ITypographyVariant.overline"
            text="Base de données Neon (plan gratuit)"
            class="text-medium-emphasis d-block mb-3"
          />
          <v-card rounded="lg" flat border class="pa-6">
            <template v-if="stats.postgres">
              <div class="mb-4">
                <div class="d-flex justify-space-between align-baseline mb-1">
                  <BaseTypography
                    :variant="ITypographyVariant.h4"
                    :text="formatBytes(stats.postgres.dbSizeBytes)"
                    class="font-weight-bold"
                  />
                  <BaseTypography
                    :variant="ITypographyVariant.caption"
                    text="/ 512 MB gratuits"
                    class="text-medium-emphasis"
                  />
                </div>
                <v-progress-linear
                  :model-value="pgStoragePercent"
                  :color="pgStoragePercent > 85 ? 'error' : pgStoragePercent > 60 ? 'warning' : 'success'"
                  bg-color="surface-variant"
                  rounded
                  height="6"
                />
                <BaseTypography
                  :variant="ITypographyVariant.caption"
                  text="Stockage utilisé"
                  class="text-medium-emphasis"
                />
              </div>
              <v-divider class="mb-4" />
              <div class="d-flex flex-column ga-3">
                <div class="d-flex justify-space-between align-center">
                  <div class="d-flex align-center ga-1">
                    <v-icon :icon="mdiBagSuitcaseOutline" size="14" color="primary" />
                    <BaseTypography
                      :variant="ITypographyVariant.body2"
                      :text="formatNumber(stats.content.voyageCount)"
                      class="font-weight-semiBold"
                    />
                  </div>
                  <BaseTypography :variant="ITypographyVariant.caption" text="voyages" class="text-medium-emphasis" />
                </div>
                <div class="d-flex justify-space-between align-center">
                  <div class="d-flex align-center ga-1">
                    <v-icon :icon="mdiCamera" size="14" color="primary" />
                    <BaseTypography
                      :variant="ITypographyVariant.body2"
                      :text="formatNumber(stats.content.photoCount)"
                      class="font-weight-semiBold"
                    />
                  </div>
                  <BaseTypography :variant="ITypographyVariant.caption" text="photos" class="text-medium-emphasis" />
                </div>
                <div class="d-flex justify-space-between align-center">
                  <div class="d-flex align-center ga-1">
                    <v-icon :icon="mdiMapMarker" size="14" color="primary" />
                    <BaseTypography
                      :variant="ITypographyVariant.body2"
                      :text="formatNumber(stats.content.addressCount)"
                      class="font-weight-semiBold"
                    />
                  </div>
                  <BaseTypography :variant="ITypographyVariant.caption" text="adresses" class="text-medium-emphasis" />
                </div>
              </div>
            </template>
            <template v-else>
              <v-alert
                type="warning"
                variant="tonal"
                density="compact"
                rounded="lg"
                text="Stats PostgreSQL indisponibles"
              />
            </template>
          </v-card>
        </v-col>

        <!-- Analytics visites -->
        <v-col cols="12" md="4">
          <BaseTypography
            :variant="ITypographyVariant.overline"
            text="Visites (ce mois)"
            class="text-medium-emphasis d-block mb-3"
          />
          <v-card rounded="lg" flat border class="pa-6">
            <template v-if="stats.analytics">
              <!-- Totaux -->
              <div class="mb-4">
                <div class="d-flex justify-space-between align-baseline mb-1">
                  <BaseTypography
                    :variant="ITypographyVariant.h4"
                    :text="formatNumber(stats.analytics.totalVisits)"
                    class="font-weight-bold"
                  />
                  <BaseTypography :variant="ITypographyVariant.caption" text="ce mois" class="text-medium-emphasis" />
                </div>
                <BaseTypography :variant="ITypographyVariant.caption" text="Pages vues" class="text-medium-emphasis" />
              </div>
              <div class="mb-4">
                <BaseTypography
                  :variant="ITypographyVariant.h4"
                  :text="formatNumber(stats.analytics.totalPageViews)"
                  class="font-weight-bold"
                />
                <BaseTypography
                  :variant="ITypographyVariant.caption"
                  text="Pages vues au total"
                  class="text-medium-emphasis"
                />
              </div>

              <v-divider class="mb-4" />

              <!-- Top pages -->
              <BaseTypography
                :variant="ITypographyVariant.caption"
                text="TOP PAGES CE MOIS"
                class="text-medium-emphasis d-block mb-2"
              />
              <div class="d-flex flex-column ga-1">
                <div
                  v-for="page in stats.analytics.topPages"
                  :key="page.path"
                  class="d-flex justify-space-between align-center"
                >
                  <BaseTypography
                    :variant="ITypographyVariant.body2"
                    :text="page.path"
                    class="text-truncate mr-4"
                    style="max-width: 160px"
                  />
                  <v-chip size="x-small" variant="tonal" color="primary">{{ formatNumber(page.views) }}</v-chip>
                </div>
              </div>

              <!-- Pays -->
              <template v-if="stats.analytics.topCountries?.length">
                <v-divider class="my-4" />
                <BaseTypography
                  :variant="ITypographyVariant.caption"
                  text="PAYS CE MOIS"
                  class="text-medium-emphasis d-block mb-2"
                />
                <div class="d-flex flex-column ga-1 mb-4">
                  <div
                    v-for="c in stats.analytics.topCountries"
                    :key="c.country"
                    class="d-flex justify-space-between align-center"
                  >
                    <BaseTypography :variant="ITypographyVariant.body2" :text="c.country" />
                    <v-chip size="x-small" variant="tonal" color="primary">{{ formatNumber(c.visits) }}</v-chip>
                  </div>
                </div>
              </template>

              <!-- Villes -->
              <template v-if="stats.analytics.topCities?.length">
                <BaseTypography
                  :variant="ITypographyVariant.caption"
                  text="VILLES CE MOIS"
                  class="text-medium-emphasis d-block mb-2"
                />
                <div class="d-flex flex-column ga-1">
                  <div
                    v-for="c in stats.analytics.topCities"
                    :key="`${c.city}-${c.country}`"
                    class="d-flex justify-space-between align-center"
                  >
                    <BaseTypography
                      :variant="ITypographyVariant.body2"
                      :text="`${c.city}, ${c.country}`"
                      class="text-truncate mr-2"
                      style="max-width: 140px"
                    />
                    <v-chip size="x-small" variant="tonal" color="primary">{{ formatNumber(c.visits) }}</v-chip>
                  </div>
                </div>
              </template>

              <BaseTypography
                :variant="ITypographyVariant.caption"
                :text="stats.analytics.period"
                class="text-medium-emphasis d-block mt-4"
              />
            </template>
            <template v-else>
              <v-alert
                type="warning"
                variant="tonal"
                density="compact"
                rounded="lg"
                text="Stats de visites indisponibles"
              />
            </template>
          </v-card>
        </v-col>
      </v-row>

      <!-- Inscriptions -->
      <div class="mt-10">
        <BaseTypography
          :variant="ITypographyVariant.h2"
          text="Inscriptions"
          class="font-weight-bold d-block mb-4 text-center"
        />
        <v-card rounded="lg" flat border class="pa-6">
          <div class="d-flex align-center justify-space-between">
            <div>
              <BaseTypography
                :variant="ITypographyVariant.body1"
                text="Inscriptions ouvertes"
                class="font-weight-semiBold"
              />
              <BaseTypography
                :variant="ITypographyVariant.body2"
                text="Autorise n'importe qui à créer un compte (avec confirmation par email). Une fois fermées, aucune nouvelle inscription n'est acceptée, même via l'API."
                class="text-medium-emphasis"
                style="max-width: 480px"
              />
            </div>
            <v-switch
              v-model="registrationsEnabled"
              color="primary"
              hide-details
              :loading="registrationsToggleLoading"
              @update:model-value="onToggleRegistrations"
            />
          </div>
        </v-card>
      </div>

      <!-- Défi quotidien : désactivation d'un jour -->
      <div class="mt-10">
        <BaseTypography
          :variant="ITypographyVariant.h2"
          text="Défi quotidien"
          class="font-weight-bold d-block mb-4 text-center"
        />
        <AdminChallengeCard />
      </div>

      <!-- Gestion des comptes -->
      <div class="mt-10">
        <BaseTypography
          :variant="ITypographyVariant.h2"
          text="Gestion des comptes"
          class="font-weight-bold d-block mb-4 text-center"
        />
        <v-card rounded="lg" flat border class="pa-6">
          <BaseInputTextFields
            v-model="userSearch"
            label="Rechercher un utilisateur"
            variant="outlined"
            density="compact"
            hide-details
            :prepend-inner-icon="mdiMagnify"
            class="mb-4"
          />

          <div v-if="usersLoading" class="d-flex justify-center py-4">
            <v-progress-circular indeterminate color="primary" size="24" />
          </div>
          <div v-else-if="!managedUsers.length" class="py-4 text-center">
            <BaseTypography
              text="Aucun utilisateur trouvé."
              :variant="ITypographyVariant.body2"
              class="text-medium-emphasis"
            />
          </div>
          <div v-else class="d-flex flex-column ga-1">
            <div
              v-for="u in managedUsers"
              :key="u.username"
              class="d-flex align-center justify-space-between py-2 px-1 account-row"
            >
              <div class="d-flex align-center ga-3">
                <v-avatar size="36" color="grey300">
                  <v-img v-if="u.avatarUrl" :src="u.avatarUrl" cover />
                  <v-icon v-else :icon="mdiAccountCircleOutline" />
                </v-avatar>
                <div>
                  <BaseTypography
                    :text="u.displayName || u.username"
                    :variant="ITypographyVariant.body2"
                    class="font-weight-semiBold"
                  />
                  <BaseTypography
                    :text="`@${u.username}`"
                    :variant="ITypographyVariant.caption"
                    class="text-medium-emphasis"
                  />
                </div>
                <v-chip v-if="u.isAdmin" size="x-small" color="primary" variant="tonal">Admin</v-chip>
              </div>
              <v-tooltip
                v-if="u.isAdmin"
                text="Les comptes admin ne peuvent pas être supprimés depuis ce panneau"
                location="left"
              >
                <template #activator="{ props: tooltipProps }">
                  <span v-bind="tooltipProps">
                    <v-btn :icon="mdiDeleteOutline" variant="text" color="error" size="small" disabled />
                  </span>
                </template>
              </v-tooltip>
              <v-btn
                v-else
                :icon="mdiDeleteOutline"
                variant="text"
                color="error"
                size="small"
                @click="confirmDeleteUser(u.username)"
              />
            </div>
          </div>
        </v-card>
      </div>

      <!-- Notes & Todo -->
      <div class="mt-10">
        <div class="d-flex align-center justify-space-between mb-3">
          <BaseTypography :variant="ITypographyVariant.overline" text="Notes & Todo" class="text-medium-emphasis" />
          <div class="d-flex align-center ga-2">
            <BaseTypography
              v-if="notesModified"
              :variant="ITypographyVariant.caption"
              text="Non sauvegardé"
              class="text-warning"
            />
            <v-btn v-if="notesModified" size="small" variant="text" @click="cancelNotes">Annuler</v-btn>
            <v-btn v-if="notesModified" size="small" color="primary" :loading="notesSaving" @click="saveNotes"
              >Sauvegarder</v-btn
            >
          </div>
        </div>
        <v-card rounded="lg" flat border>
          <v-textarea
            v-model="notesContent"
            variant="solo"
            flat
            hide-details
            auto-grow
            rows="5"
            placeholder="Vos notes, todos, idées..."
          />
        </v-card>
      </div>

      <!-- Centre d'aide : géré directement sur la page Aide (Mode édition). -->
      <div class="mt-10">
        <BaseTypography :variant="ITypographyVariant.overline" text="Centre d'aide" class="text-medium-emphasis d-block mb-2" />
        <v-card rounded="lg" flat border class="pa-4 d-flex align-center flex-wrap ga-3">
          <span class="flex-grow-1 text-body-2">
            Les sujets d'aide (cartes, contenu, captures, catégories) se gèrent directement sur la page Aide, avec le « Mode édition ».
          </span>
          <v-btn color="primary" variant="tonal" size="small" :to="{ name: RouteName.HELP }">Ouvrir l'aide</v-btn>
        </v-card>
      </div>

      <!-- Documentation -->
      <div class="mt-10 mb-6">
        <BaseTypography
          :variant="ITypographyVariant.h2"
          text="Documentation"
          class="font-weight-bold d-block mb-4 text-center"
        />
        <div class="d-flex justify-center mb-4">
          <v-btn-toggle v-model="selectedDoc" mandatory class="doc-toggle" rounded="lg" density="comfortable">
            <v-btn
              v-for="doc in docs"
              :key="doc.title"
              :value="doc.title"
              variant="outlined"
              size="small"
              :class="{ 'doc-btn-active': selectedDoc === doc.title }"
            >
              {{ doc.title }}
            </v-btn>
          </v-btn-toggle>
        </div>
        <v-card v-if="currentDoc" rounded="lg" flat border class="pa-6 doc-card">
          <div class="markdown-content" v-html="currentDoc.html" />
        </v-card>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import ModalAdminDeleteUser from '@/components/app/ModalAdminDeleteUser.vue'
import AdminChallengeCard from './components/AdminChallengeCard.vue'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { usersService, type AdminUserSummary } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import useModalStore from '@/stores/modalStore'
import {
  mdiAccountCircleOutline,
  mdiArrowLeft,
  mdiBagSuitcaseOutline,
  mdiCamera,
  mdiDeleteOutline,
  mdiDownload,
  mdiMagnify,
  mdiMapMarker,
  mdiShieldAccount,
  mdiUpload,
  mdiWalletOutline
} from '@mdi/js'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useGetStats } from '@/composables/stats/useGetStats'
import { marked } from 'marked'
import deploiementRaw from '@/../DEPLOIEMENT.md?raw'
import setupRaw from '@/../SETUP_GUIDE.md?raw'
import documentationRaw from '@/../DOCUMENTATION.md?raw'

const docs = [
  { title: 'Déploiement', html: marked(deploiementRaw) as string },
  { title: 'Guide de setup', html: marked(setupRaw) as string },
  { title: 'Documentation', html: marked(documentationRaw) as string }
]

const selectedDoc = ref<string>(docs[0]!.title)
const currentDoc = computed(() => docs.find((d) => d.title === selectedDoc.value))

const authStore = useAuthStore()
const loaderStore = useLoaderStore()
const modalStore = useModalStore()
const { fetchStats, stats, isLoading } = useGetStats()
const { homeRoute } = useHomeRoute()

watch(
  () => authStore.isAdmin,
  (isAdmin) => {
    if (!isAdmin) router.push(homeRoute())
  }
)

const username = computed(() => authStore.user?.username ?? 'Administrateur')

const R2_FREE_STORAGE = 10 * 1024 * 1024 * 1024 // 10 GB
const R2_FREE_CLASS_A = 1_000_000
const R2_FREE_CLASS_B = 10_000_000
const storagePercent = computed(() => {
  const b = stats.value?.r2?.payloadSizeBytes ?? 0
  return Math.min(100, (b / R2_FREE_STORAGE) * 100)
})

const classAPercent = computed(() => {
  const n = stats.value?.r2?.classARequests ?? 0
  return Math.min(100, (n / R2_FREE_CLASS_A) * 100)
})

const classBPercent = computed(() => {
  const n = stats.value?.r2?.classBRequests ?? 0
  return Math.min(100, (n / R2_FREE_CLASS_B) * 100)
})

const NEON_FREE_STORAGE = 512 * 1024 * 1024 // 512 MB
const pgStoragePercent = computed(() => {
  const b = stats.value?.postgres?.dbSizeBytes ?? 0
  return Math.min(100, (b / NEON_FREE_STORAGE) * 100)
})

function formatBytes(bytes: number | null): string {
  if (bytes === null) return '—'
  if (bytes >= 1_073_741_824) return `${(bytes / 1_073_741_824).toFixed(2)} GB`
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} MB`
  return `${(bytes / 1024).toFixed(0)} KB`
}

function formatNumber(n: number | null): string {
  if (n === null) return '—'
  return n.toLocaleString('fr-FR')
}

const API_BASE = import.meta.env.VITE_API_URL || '/api'
const notesContent = ref('')
const notesSaved = ref('')
const notesSaving = ref(false)
const notesModified = computed(() => notesContent.value !== notesSaved.value)

async function loadNotes() {
  const token = localStorage.getItem('authToken')
  const res = await fetch(`${API_BASE}/admin/notes`, { headers: { Authorization: `Bearer ${token}` } })
  const data = await res.json()
  notesContent.value = data.notes
  notesSaved.value = data.notes
}

async function saveNotes() {
  notesSaving.value = true
  try {
    const token = localStorage.getItem('authToken')
    await fetch(`${API_BASE}/admin/notes`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ notes: notesContent.value })
    })
    notesSaved.value = notesContent.value
  } finally {
    notesSaving.value = false
  }
}

function cancelNotes() {
  notesContent.value = notesSaved.value
}

const registrationsEnabled = ref(true)
const registrationsToggleLoading = ref(false)

async function loadRegistrationsEnabled() {
  const res = await fetch(`${API_BASE}/settings/registrations-enabled`)
  const data = await res.json()
  registrationsEnabled.value = data.enabled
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

const userSearch = ref('')
const managedUsers = ref<AdminUserSummary[]>([])
const usersLoading = ref(false)
let userSearchTimeout: ReturnType<typeof setTimeout> | null = null

async function loadManagedUsers() {
  usersLoading.value = true
  try {
    const result = await usersService.adminListUsers({ q: userSearch.value || undefined, limit: 30 })
    managedUsers.value = result.users
  } finally {
    usersLoading.value = false
  }
}

// Recherche en direct, debouncée pour ne pas spammer l'API à chaque frappe.
watch(userSearch, () => {
  if (userSearchTimeout) clearTimeout(userSearchTimeout)
  userSearchTimeout = setTimeout(loadManagedUsers, 300)
})

function confirmDeleteUser(username: string) {
  modalStore.open({
    component: ModalAdminDeleteUser,
    componentProps: { username, onDeleted: loadManagedUsers }
  })
}

onBeforeUnmount(() => {
  if (userSearchTimeout) clearTimeout(userSearchTimeout)
})

onMounted(async () => {
  if (!authStore.isAdmin) {
    router.push(homeRoute())
    return
  }
  loaderStore.show()
  await Promise.all([fetchStats(), loadNotes(), loadRegistrationsEnabled(), loadManagedUsers()])
  loaderStore.hide()
})
</script>

<style scoped>
.profil-page {
  max-width: 900px;
  margin: 0 auto;
}

.lh-1 {
  line-height: 1;
}

.account-row + .account-row {
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
}

.doc-card {
  max-height: 500px;
  overflow-y: auto;
}

.doc-btn-active {
  background-color: rgba(var(--v-theme-primary), 0.18) !important;
}

.markdown-content :deep(h1),
.markdown-content :deep(h2),
.markdown-content :deep(h3) {
  font-weight: 700;
  margin-top: 1.4em;
  margin-bottom: 0.4em;
  line-height: 1.3;
}

.markdown-content :deep(h1) {
  font-size: 1.4rem;
}
.markdown-content :deep(h2) {
  font-size: 1.15rem;
}
.markdown-content :deep(h3) {
  font-size: 1rem;
}

.markdown-content :deep(p) {
  margin-bottom: 0.75em;
  line-height: 1.6;
}

.markdown-content :deep(ul),
.markdown-content :deep(ol) {
  padding-left: 1.5em;
  margin-bottom: 0.75em;
}

.markdown-content :deep(li) {
  margin-bottom: 0.25em;
  line-height: 1.5;
}

.markdown-content :deep(code) {
  font-family: monospace;
  font-size: 0.85em;
  background: rgba(var(--v-theme-surface-variant), 0.6);
  padding: 0.1em 0.35em;
  border-radius: 4px;
}

.markdown-content :deep(pre) {
  background: rgba(var(--v-theme-surface-variant), 0.6);
  border-radius: 8px;
  padding: 1em;
  overflow-x: auto;
  margin-bottom: 1em;
}

.markdown-content :deep(pre code) {
  background: none;
  padding: 0;
  font-size: 0.82rem;
}

.markdown-content :deep(table) {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 1em;
  font-size: 0.9rem;
}

.markdown-content :deep(th),
.markdown-content :deep(td) {
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  padding: 0.5em 0.75em;
  text-align: left;
}

.markdown-content :deep(th) {
  background: rgba(var(--v-theme-surface-variant), 0.5);
  font-weight: 600;
}

.markdown-content :deep(hr) {
  border: none;
  border-top: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  margin: 1.5em 0;
}

.markdown-content :deep(a) {
  color: rgb(var(--v-theme-primary));
}
</style>
