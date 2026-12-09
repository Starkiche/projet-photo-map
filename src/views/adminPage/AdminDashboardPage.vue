<template>
  <!-- Admin › Vue d'ensemble : chiffres clés, accès aux pages Gestion / Ressources & limites /
       Finances (avec leur état en un coup d'œil) et visites du mois. -->
  <AdminLayout title="Vue d'ensemble" :subtitle="`Bonjour ${username} : l'essentiel de Photo Map en un coup d'œil.`" :icon="mdiShieldAccount">
    <div v-if="isLoading" class="admin-kpis">
      <v-skeleton-loader v-for="i in 5" :key="i" type="card" height="118" class="rounded-xl" />
    </div>

    <template v-else>
      <!-- Chiffres clés -->
      <section class="admin-kpis">
        <div v-for="kpi in kpis" :key="kpi.label" class="admin-kpi">
          <span class="admin-kpi__icon" :style="{ '--kpi-color': kpi.color }"><v-icon :icon="kpi.icon" size="20" /></span>
          <span class="admin-kpi__value">{{ formatNumber(kpi.value) }}</span>
          <span class="admin-kpi__label">{{ kpi.label }}</span>
        </div>
      </section>

      <!-- Accès rapides -->
      <section class="admin-shortcuts">
        <router-link :to="{ name: RouteName.ADMIN_MANAGE }" class="admin-shortcut">
          <span class="admin-shortcut__icon"><v-icon :icon="mdiCogOutline" size="24" /></span>
          <span class="admin-shortcut__body">
            <span class="admin-shortcut__title">Gestion</span>
            <span class="admin-shortcut__desc">Comptes, inscriptions, défi du jour et centre d'aide.</span>
            <span class="admin-pill" :class="registrationsEnabled ? 'admin-pill--ok' : 'admin-pill--off'">
              Inscriptions {{ registrationsEnabled ? 'ouvertes' : 'fermées' }}
            </span>
          </span>
          <v-icon :icon="mdiChevronRight" size="20" class="admin-shortcut__chevron" />
        </router-link>

        <router-link :to="{ name: RouteName.ADMIN_RESOURCES }" class="admin-shortcut">
          <v-progress-circular
            :model-value="worstPercent ?? 0"
            :size="56"
            :width="6"
            :color="worstPercent === null ? 'grey' : USAGE_COLORS[usageLevel(worstPercent)]"
            bg-color="surface-variant"
            class="flex-shrink-0"
          >
            <span class="admin-shortcut__ring">{{ worstPercent === null ? '—' : `${Math.round(worstPercent)}%` }}</span>
          </v-progress-circular>
          <span class="admin-shortcut__body">
            <span class="admin-shortcut__title">Ressources & limites</span>
            <span class="admin-shortcut__desc">Stockage, base de données, serveur et emails face aux plans gratuits.</span>
            <span v-if="worstPercent !== null" class="admin-pill" :class="`admin-pill--${usageLevel(worstPercent)}`">
              {{ USAGE_LABELS[usageLevel(worstPercent)] }} · ressource la plus utilisée
            </span>
          </span>
          <v-icon :icon="mdiChevronRight" size="20" class="admin-shortcut__chevron" />
        </router-link>

        <router-link :to="{ name: RouteName.ADMIN_FINANCES }" class="admin-shortcut">
          <span class="admin-shortcut__icon"><v-icon :icon="mdiWalletOutline" size="24" /></span>
          <span class="admin-shortcut__body">
            <span class="admin-shortcut__title">Finances</span>
            <span class="admin-shortcut__desc">Dépenses et suivi du budget du projet.</span>
          </span>
          <v-icon :icon="mdiChevronRight" size="20" class="admin-shortcut__chevron" />
        </router-link>
      </section>

      <!-- Visites du mois -->
      <section v-if="stats?.analytics" class="admin-card">
        <div class="admin-card__head">
          <span class="admin-card__icon"><v-icon :icon="mdiChartLine" size="20" /></span>
          <div class="flex-grow-1">
            <h2 class="admin-card__title">Visites ce mois</h2>
            <div class="admin-card__subtitle">{{ stats.analytics.period }}</div>
          </div>
          <div class="admin-visits-total">
            <strong>{{ formatNumber(stats.analytics.totalVisits) }}</strong>
            <span>pages vues ce mois · {{ formatNumber(stats.analytics.totalPageViews) }} au total</span>
          </div>
        </div>
        <div class="admin-visits">
          <div v-for="block in visitBlocks" :key="block.title" class="admin-visits__col">
            <div class="admin-visits__title">{{ block.title }}</div>
            <div v-if="!block.rows.length" class="admin-visits__empty">Pas encore de données.</div>
            <div v-for="row in block.rows" :key="row.label" class="admin-visits__row">
              <div class="admin-visits__bar" :style="{ width: `${(row.value / block.max) * 100}%` }" />
              <span class="admin-visits__label">{{ row.label }}</span>
              <span class="admin-visits__value">{{ formatNumber(row.value) }}</span>
            </div>
          </div>
        </div>
      </section>
    </template>
  </AdminLayout>
</template>

<script setup lang="ts">
import { useGetStats } from '@/composables/stats/useGetStats'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { getAdminResources, worstUsagePercent } from '@/services/adminResourcesService'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import {
  mdiAccountGroupOutline,
  mdiBookOpenPageVariantOutline,
  mdiChartLine,
  mdiChevronRight,
  mdiCogOutline,
  mdiEyeOutline,
  mdiImageMultipleOutline,
  mdiMapMarkerOutline,
  mdiShieldAccount,
  mdiWalletOutline
} from '@mdi/js'
import { computed, onMounted, ref, watch } from 'vue'
import { formatNumber, USAGE_COLORS, USAGE_LABELS, usageLevel } from './adminFormat'
import AdminLayout from './components/AdminLayout.vue'
import { PALETTE } from '@/assets/styles/palette'

const authStore = useAuthStore()
const loaderStore = useLoaderStore()
const { fetchStats, stats, isLoading } = useGetStats()
const { homeRoute } = useHomeRoute()

watch(
  () => authStore.isAdmin,
  (isAdmin) => {
    if (!isAdmin) router.push(homeRoute())
  }
)

const username = computed(() => authStore.user?.username ?? 'admin')
const worstPercent = ref<number | null>(null)
const registrationsEnabled = ref(true)

const API_BASE = import.meta.env.VITE_API_URL || '/api'

const kpis = computed(() => [
  { label: 'Utilisateurs', value: stats.value?.content.userCount ?? null, icon: mdiAccountGroupOutline, color: PALETTE.pmMapBlue },
  { label: 'Albums', value: stats.value?.content.voyageCount ?? null, icon: mdiBookOpenPageVariantOutline, color: PALETTE.pmSage },
  { label: 'Photos', value: stats.value?.content.photoCount ?? null, icon: mdiImageMultipleOutline, color: PALETTE.pmOrange },
  { label: 'Adresses', value: stats.value?.content.addressCount ?? null, icon: mdiMapMarkerOutline, color: PALETTE.pmBrick },
  { label: 'Pages vues ce mois', value: stats.value?.analytics?.totalVisits ?? null, icon: mdiEyeOutline, color: PALETTE.pmIndigo }
])

const visitBlocks = computed(() => {
  const a = stats.value?.analytics
  const block = (title: string, rows: { label: string; value: number }[]) => ({
    title,
    rows: rows.slice(0, 6),
    max: Math.max(1, ...rows.map((r) => r.value))
  })
  return [
    block('Pages', (a?.topPages ?? []).map((p) => ({ label: p.path, value: Number(p.views) }))),
    block('Pays', (a?.topCountries ?? []).map((c) => ({ label: c.country, value: Number(c.visits) }))),
    block('Villes', (a?.topCities ?? []).map((c) => ({ label: `${c.city}, ${c.country}`, value: Number(c.visits) })))
  ]
})

onMounted(async () => {
  if (!authStore.isAdmin) {
    router.push(homeRoute())
    return
  }
  loaderStore.show()
  await Promise.all([
    fetchStats().catch(() => undefined),
    getAdminResources()
      .then((r) => (worstPercent.value = worstUsagePercent(r)))
      .catch(() => undefined),
    fetch(`${API_BASE}/settings/registrations-enabled`)
      .then((r) => r.json())
      .then((d) => (registrationsEnabled.value = d.enabled !== false))
      .catch(() => undefined)
  ])
  loaderStore.hide()
})
</script>

<style scoped>
.admin-kpis {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 20px;
}

@media (max-width: 1023px) {
  .admin-kpis {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.admin-kpi {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px 18px;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-md);
}

.admin-kpi__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin-bottom: 6px;
  border-radius: var(--pm-radius-md);
  background: color-mix(in srgb, var(--kpi-color) 16%, transparent);
  color: var(--kpi-color);
}

.admin-kpi__value {
  font-size: var(--pm-text-3xl);
  font-weight: 800;
  line-height: 1.1;
}

.admin-kpi__label {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.admin-shortcuts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 20px;
}

@media (max-width: 1023px) {
  .admin-shortcuts {
    grid-template-columns: 1fr;
  }
}

.admin-shortcut {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 18px;
  border-radius: var(--pm-radius-xl);
  background: rgb(var(--v-theme-surface));
  box-shadow:
    var(--pm-ring), var(--pm-shadow-md);
  color: inherit;
  text-decoration: none;
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease;
}

.admin-shortcut:hover {
  box-shadow:
    var(--pm-ring-focus), var(--pm-shadow-lg);
  transform: translateY(-2px);
}

.admin-shortcut__icon {
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  border-radius: var(--pm-radius-lg);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.admin-shortcut__ring {
  font-size: var(--pm-text-sm);
  font-weight: 800;
}

.admin-shortcut__body {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  min-width: 0;
}

.admin-shortcut__title {
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

.admin-shortcut__desc {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.admin-shortcut__chevron {
  flex-shrink: 0;
  opacity: var(--pm-alpha-50);
}

.admin-pill {
  margin-top: 4px;
  padding: 2px 10px;
  border-radius: var(--pm-radius-pill);
  font-size: var(--pm-text-2xs);
  font-weight: 800;
}

.admin-pill--ok {
  background: rgba(var(--v-theme-success), var(--pm-alpha-12));
  color: rgb(var(--v-theme-success));
}

.admin-pill--watch {
  background: rgba(var(--v-theme-warning), var(--pm-alpha-18));
  color: rgb(var(--v-theme-warning));
}

.admin-pill--critical,
.admin-pill--off {
  background: rgba(var(--v-theme-error), var(--pm-alpha-12));
  color: rgb(var(--v-theme-error));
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
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
}

.admin-card__icon {
  display: flex;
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
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.admin-visits-total {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

.admin-visits-total strong {
  font-size: var(--pm-text-3xl);
  font-weight: 800;
  line-height: 1.1;
  color: rgb(var(--v-theme-on-surface));
}

.admin-visits {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
}

@media (max-width: 1023px) {
  .admin-visits {
    grid-template-columns: 1fr;
  }
}

.admin-visits__title {
  margin-bottom: 8px;
  font-size: var(--pm-text-xs);
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.admin-visits__empty {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}

/* Ligne avec barre proportionnelle en fond. */
.admin-visits__row {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
  padding: 7px 10px;
  overflow: hidden;
  border-radius: var(--pm-radius-md);
  font-size: var(--pm-text-sm);
}

.admin-visits__bar {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
}

.admin-visits__label {
  position: relative;
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.admin-visits__value {
  position: relative;
  font-weight: 800;
}
</style>
