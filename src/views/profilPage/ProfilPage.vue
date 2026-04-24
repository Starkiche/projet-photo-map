<template>
  <div class="profil-page pa-6 pa-md-10">
    <!-- Header -->
    <div class="d-flex align-center ga-4 mb-10">
      <v-avatar color="primary" size="56">
        <v-icon :icon="mdiAccount" size="32" color="white" />
      </v-avatar>
      <div>
        <BaseTypography :variant="ITypographyVariant.h3" text="Mon profil" class="font-weight-bold" />
        <BaseTypography :variant="ITypographyVariant.body2" :text="username" class="text-medium-emphasis" />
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
      <!-- Contenu -->
      <BaseTypography :variant="ITypographyVariant.overline" text="Contenu" class="text-medium-emphasis d-block mb-3" />
      <v-row class="mb-8" dense>
        <v-col v-for="stat in contentStats" :key="stat.label" cols="6" sm="3">
          <v-card
            rounded="lg"
            class="stat-card pa-5 d-flex flex-column align-center text-center"
            height="110"
            flat
            border
          >
            <v-icon :icon="stat.icon" size="24" color="primary" class="mb-2" />
            <BaseTypography :variant="ITypographyVariant.h4" :text="String(stat.value)" class="font-weight-bold lh-1" />
            <BaseTypography
              :variant="ITypographyVariant.caption"
              :text="stat.label"
              class="text-medium-emphasis mt-1"
            />
          </v-card>
        </v-col>
      </v-row>

      <!-- Destinations -->
      <template v-if="stats.content.pays.length">
        <BaseTypography
          :variant="ITypographyVariant.overline"
          text="Destinations visitées"
          class="text-medium-emphasis d-block mb-3"
        />
        <div class="d-flex flex-wrap ga-2 mb-10">
          <v-chip
            v-for="pays in stats.content.pays"
            :key="pays"
            size="small"
            rounded="lg"
            variant="tonal"
            color="primary"
          >
            {{ pays }}
          </v-chip>
        </div>
      </template>

      <!-- R2 + Postgres + Analytics -->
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
                  <BaseTypography :variant="ITypographyVariant.h4" :text="formatBytes(stats.r2.payloadSizeBytes)" class="font-weight-bold" />
                  <BaseTypography :variant="ITypographyVariant.caption" text="/ 10 GB gratuits" class="text-medium-emphasis" />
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
              <BaseTypography :variant="ITypographyVariant.caption" text="OPÉRATIONS CE MOIS" class="text-medium-emphasis d-block mb-3" />

              <!-- Class A -->
              <div class="mb-3">
                <div class="d-flex justify-space-between align-baseline mb-1">
                  <div class="d-flex align-center ga-1">
                    <v-icon :icon="mdiUpload" size="14" color="warning" />
                    <BaseTypography :variant="ITypographyVariant.body2" :text="formatNumber(stats.r2.classARequests)" class="font-weight-semiBold" />
                  </div>
                  <BaseTypography :variant="ITypographyVariant.caption" text="/ 1 M gratuits" class="text-medium-emphasis" />
                </div>
                <v-progress-linear
                  :model-value="classAPercent"
                  :color="classAPercent > 85 ? 'error' : classAPercent > 60 ? 'warning' : 'warning'"
                  bg-color="surface-variant"
                  rounded
                  height="5"
                />
                <BaseTypography :variant="ITypographyVariant.caption" text="Class A (writes)" class="text-medium-emphasis" />
              </div>

              <!-- Class B -->
              <div>
                <div class="d-flex justify-space-between align-baseline mb-1">
                  <div class="d-flex align-center ga-1">
                    <v-icon :icon="mdiDownload" size="14" color="info" />
                    <BaseTypography :variant="ITypographyVariant.body2" :text="formatNumber(stats.r2.classBRequests)" class="font-weight-semiBold" />
                  </div>
                  <BaseTypography :variant="ITypographyVariant.caption" text="/ 10 M gratuits" class="text-medium-emphasis" />
                </div>
                <v-progress-linear
                  :model-value="classBPercent"
                  :color="classBPercent > 85 ? 'error' : classBPercent > 60 ? 'warning' : 'info'"
                  bg-color="surface-variant"
                  rounded
                  height="5"
                />
                <BaseTypography :variant="ITypographyVariant.caption" text="Class B (reads)" class="text-medium-emphasis" />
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
                  <BaseTypography :variant="ITypographyVariant.h4" :text="formatBytes(stats.postgres.dbSizeBytes)" class="font-weight-bold" />
                  <BaseTypography :variant="ITypographyVariant.caption" text="/ 512 MB gratuits" class="text-medium-emphasis" />
                </div>
                <v-progress-linear
                  :model-value="pgStoragePercent"
                  :color="pgStoragePercent > 85 ? 'error' : pgStoragePercent > 60 ? 'warning' : 'success'"
                  bg-color="surface-variant"
                  rounded
                  height="6"
                />
                <BaseTypography :variant="ITypographyVariant.caption" text="Stockage utilisé" class="text-medium-emphasis" />
              </div>
              <v-divider class="mb-4" />
              <div class="d-flex flex-column ga-3">
                <div class="d-flex justify-space-between align-center">
                  <div class="d-flex align-center ga-1">
                    <v-icon :icon="mdiBagSuitcaseOutline" size="14" color="primary" />
                    <BaseTypography :variant="ITypographyVariant.body2" :text="formatNumber(stats.content.voyageCount)" class="font-weight-semiBold" />
                  </div>
                  <BaseTypography :variant="ITypographyVariant.caption" text="voyages" class="text-medium-emphasis" />
                </div>
                <div class="d-flex justify-space-between align-center">
                  <div class="d-flex align-center ga-1">
                    <v-icon :icon="mdiCamera" size="14" color="primary" />
                    <BaseTypography :variant="ITypographyVariant.body2" :text="formatNumber(stats.content.photoCount)" class="font-weight-semiBold" />
                  </div>
                  <BaseTypography :variant="ITypographyVariant.caption" text="photos" class="text-medium-emphasis" />
                </div>
                <div class="d-flex justify-space-between align-center">
                  <div class="d-flex align-center ga-1">
                    <v-icon :icon="mdiMapMarker" size="14" color="primary" />
                    <BaseTypography :variant="ITypographyVariant.body2" :text="formatNumber(stats.content.addressCount)" class="font-weight-semiBold" />
                  </div>
                  <BaseTypography :variant="ITypographyVariant.caption" text="adresses" class="text-medium-emphasis" />
                </div>
              </div>
            </template>
            <template v-else>
              <v-alert type="warning" variant="tonal" density="compact" rounded="lg" text="Stats PostgreSQL indisponibles" />
            </template>
          </v-card>
        </v-col>

        <!-- Analytics -->
        <v-col cols="12" md="4">
          <BaseTypography
            :variant="ITypographyVariant.overline"
            text="Visites (ce mois)"
            class="text-medium-emphasis d-block mb-3"
          />
          <v-card rounded="lg" flat border class="pa-6">
            <template v-if="stats.analytics">
              <v-row dense class="mb-4">
                <v-col cols="6">
                  <BaseTypography
                    :variant="ITypographyVariant.h4"
                    :text="formatNumber(stats.analytics.totalVisits)"
                    class="font-weight-bold"
                  />
                  <BaseTypography
                    :variant="ITypographyVariant.caption"
                    text="Pages vues ce mois"
                    class="text-medium-emphasis"
                  />
                </v-col>
                <v-col cols="6">
                  <BaseTypography
                    :variant="ITypographyVariant.h4"
                    :text="formatNumber(stats.analytics.totalPageViews)"
                    class="font-weight-bold"
                  />
                  <BaseTypography
                    :variant="ITypographyVariant.caption"
                    text="Total toutes périodes"
                    class="text-medium-emphasis"
                  />
                </v-col>
              </v-row>
              <v-divider class="mb-4" />
              <BaseTypography
                :variant="ITypographyVariant.caption"
                text="PAGES LES PLUS VISITÉES"
                class="text-medium-emphasis d-block mb-3"
              />
              <div class="d-flex flex-column ga-2">
                <div
                  v-for="page in stats.analytics.topPages"
                  :key="page.path"
                  class="d-flex justify-space-between align-center"
                >
                  <BaseTypography
                    :variant="ITypographyVariant.body2"
                    :text="page.path"
                    class="text-truncate mr-4"
                    style="max-width: 200px"
                  />
                  <v-chip size="x-small" variant="tonal" color="primary">{{ formatNumber(page.views) }}</v-chip>
                </div>
              </div>
              <BaseTypography
                :variant="ITypographyVariant.caption"
                :text="stats.analytics.period"
                class="text-medium-emphasis d-block mt-4"
              />
            </template>
            <template v-else>
              <BaseTypography
                :variant="ITypographyVariant.body2"
                text="Aucune visite enregistrée"
                class="text-medium-emphasis"
              />
            </template>
          </v-card>
        </v-col>
      </v-row>

      <!-- Notes & Todo -->
      <div class="mt-10">
        <div class="d-flex align-center justify-space-between mb-3">
          <BaseTypography :variant="ITypographyVariant.overline" text="Notes & Todo" class="text-medium-emphasis" />
          <div class="d-flex align-center ga-2">
            <BaseTypography v-if="notesModified" :variant="ITypographyVariant.caption" text="Non sauvegardé" class="text-warning" />
            <v-btn v-if="notesModified" size="small" variant="text" @click="cancelNotes">Annuler</v-btn>
            <v-btn v-if="notesModified" size="small" color="primary" :loading="notesSaving" @click="saveNotes">Sauvegarder</v-btn>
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
    </template>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { mdiAccount, mdiCamera, mdiDownload, mdiEarth, mdiMapMarker, mdiBagSuitcaseOutline, mdiUpload } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'
import { useGetStats } from '@/composables/stats/useGetStats'

const authStore = useAuthStore()
const loaderStore = useLoaderStore()
const { fetchStats, stats, isLoading } = useGetStats()

const username = computed(() => authStore.user?.username ?? 'Administrateur')

const contentStats = computed(() => [
  { label: 'Voyages', value: stats.value?.content.voyageCount ?? 0, icon: mdiBagSuitcaseOutline },
  { label: 'Photos', value: stats.value?.content.photoCount ?? 0, icon: mdiCamera },
  { label: 'Adresses', value: stats.value?.content.addressCount ?? 0, icon: mdiMapMarker },
  { label: 'Destinations', value: stats.value?.content.paysCount ?? 0, icon: mdiEarth }
])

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

onMounted(async () => {
  if (!authStore.isAuthenticated) {
    router.push({ name: RouteName.HOME })
    return
  }
  loaderStore.show()
  await Promise.all([fetchStats(), loadNotes()])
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
</style>
