<template>
  <!-- Stockage du compte : utilisé / quota, jauge, et l'offre (lien vers Premium). Bas des réglages
       (PC) : carte avec ce qui compte dans le stockage ; ailleurs (`hide-quota-hint` : barre latérale,
       liste mobile) : version compacte. -->
  <!-- `compact` (sidebar PC) : une ligne « Stockage · 27 Mo / 10 Go · < 1 % » avec le lien Premium, puis
       une jauge fine. -->
  <div v-if="usage && compact" class="storage storage--compact">
    <div class="storage__compact-row">
      <span class="storage__compact-label">
        <strong>Stockage</strong>
        {{ usedLabel }} / {{ quotaGb }} Go
      </span>
      <span class="storage__pct" :class="{ 'storage__pct--high': pct >= 90 }">{{ pctLabel }}</span>
    </div>
    <div class="storage-track storage-track--thin">
      <div class="storage-gradient" />
      <div class="storage-mask" :style="{ left: `${pct}%` }" />
    </div>
    <!-- Pastille de l'offre, centrée sous la jauge. -->
    <div class="storage__compact-plan">
      <RouterLink :to="{ name: RouteName.PREMIUM }" class="storage-plan storage-plan--sm" :class="{ 'storage-plan--active': planStore.isPremium }">
        <v-icon :icon="planStore.isPremium ? mdiCrown : mdiCrownOutline" size="14" />
        {{ planStore.isPremium ? 'Premium actif' : 'Passer premium' }}
      </RouterLink>
    </div>
  </div>
  <div v-else-if="usage" class="storage" :class="{ 'storage--card': !hideQuotaHint }">
    <div class="storage__head">
      <span v-if="!hideQuotaHint" class="storage__icon"><v-icon :icon="mdiDatabaseOutline" size="20" /></span>
      <div class="storage__titles">
        <span class="storage__title">Stockage</span>
        <span v-if="!hideQuotaHint" class="storage__sub">{{ usedLabel }} utilisés sur {{ quotaGb }} Go</span>
      </div>
      <span class="storage__pct" :class="{ 'storage__pct--high': pct >= 90 }">{{ pctLabel }}</span>
    </div>

    <div class="storage-track">
      <div class="storage-gradient" />
      <div class="storage-mask" :style="{ left: `${pct}%` }" />
    </div>
    <!-- Version compacte : « Stockage » et le pourcentage sur une ligne, la jauge, puis la quantité
         utilisée en petit dessous. -->
    <span v-if="hideQuotaHint" class="storage__used">{{ usedLabel }} utilisés sur {{ quotaGb }} Go</span>

    <div class="storage__foot">
      <span v-if="!hideQuotaHint" class="storage__hint">Place réellement occupée par vos photos : celles de vos albums (en qualité d'origine, avec leurs retouches et vidéos), vos copies, celles ajoutées dans des albums partagés et les photos de vos adresses.</span>
      <RouterLink :to="{ name: RouteName.PREMIUM }" class="storage-plan" :class="{ 'storage-plan--active': planStore.isPremium }">
        <v-icon :icon="planStore.isPremium ? mdiCrown : mdiCrownOutline" size="16" />
        {{ planStore.isPremium ? 'Premium actif' : 'Passer premium' }}
      </RouterLink>
    </div>
  </div>
</template>

<script setup lang="ts">
import { usersService, type StorageUsage } from '@/services/usersService'
import RouteName from '@/router/RouteName'
import { usePlanStore } from '@/stores/planStore'
import { mdiCrown, mdiCrownOutline, mdiDatabaseOutline } from '@mdi/js'
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'

defineProps<{ hideQuotaHint?: boolean; compact?: boolean }>()

const usage = ref<StorageUsage>()
const planStore = usePlanStore()

const pct = computed(() => (usage.value ? Math.min(100, (usage.value.usedMb / usage.value.quotaMb) * 100) : 0))
// « 350 Mo » sous 1 Go, sinon « 2,3 Go ».
const usedLabel = computed(() => {
  const mb = usage.value?.usedMb ?? 0
  return mb < 1024 ? `${Math.round(mb)} Mo` : `${String(Math.round((mb / 1024) * 10) / 10).replace('.', ',')} Go`
})
const pctLabel = computed(() => (pct.value > 0 && pct.value < 1 ? '< 1 %' : `${Math.round(pct.value)} %`))
const quotaGb = computed(() => (usage.value ? Math.round(usage.value.quotaMb / 1024) : 0))

const load = async () => {
  usage.value = await usersService.getMeStorage()
}

onMounted(load)
// Photo ou vidéo ajoutée / supprimée : nouvelle valeur (la jauge de la sidebar PC reste montée).
watch(
  () => planStore.storageVersion,
  () => void load().catch(() => undefined)
)
</script>

<style scoped>
.storage {
  width: 100%;
  max-width: 480px;
}

/* Bas des réglages (PC) : carte pleine largeur. */
.storage--card {
  max-width: none;
  padding: 18px 20px;
  border-radius: var(--pm-radius-lg);
  background: rgb(var(--v-theme-surface));
  border: 1px solid rgba(var(--v-border-color), 0.12);
}

/* Masque de la jauge : couleur du fond de la carte. */
.storage--card .storage-mask {
  background: rgb(var(--v-theme-surface));
}

/* Compacte (sidebar PC) */
.storage__compact-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.storage__compact-label strong {
  margin-right: 4px;
  color: rgb(var(--v-theme-on-surface));
  font-weight: 800;
}

.storage--compact .storage__pct {
  font-size: var(--pm-text-xs);
}

.storage-track--thin {
  height: 10px !important;
}

.storage__compact-plan {
  display: flex;
  justify-content: center;
  margin-top: 8px;
}

.storage-plan--sm {
  padding: 4px 12px;
  font-size: var(--pm-text-xs);
}

.storage__head {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
}

.storage__icon {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: var(--pm-radius-md);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
}

.storage__titles {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.storage__title {
  font-size: var(--pm-text-lg);
  font-weight: 800;
}

.storage__sub {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.storage__pct {
  flex-shrink: 0;
  font-size: var(--pm-text-md);
  font-weight: 800;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-75));
}

.storage__used {
  display: block;
  margin-top: 6px;
  font-size: var(--pm-text-xs);
  font-style: italic;
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.storage__pct--high {
  color: rgb(var(--v-theme-error));
}

.storage__foot {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 8px 16px;
  margin-top: 12px;
}

.storage--card .storage__foot {
  justify-content: space-between;
}

.storage__hint {
  flex: 1 1 260px;
  font-size: var(--pm-text-xs);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}

.storage-plan {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: var(--pm-radius-pill);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  color: rgb(var(--v-theme-primaryText));
  font-size: var(--pm-text-sm);
  font-weight: 800;
  text-decoration: none;
}

.storage-plan--active {
  background: linear-gradient(135deg, rgb(var(--v-theme-pmGold)), rgb(var(--v-theme-pmGoldLight)));
  color: rgb(var(--v-theme-pmUmber));
}

.storage-track {
  position: relative;
  width: 100%;
  height: 12px;
  border-radius: var(--pm-radius-sm);
  overflow: hidden;
  background: rgba(var(--v-theme-on-surface), var(--pm-alpha-8));
  border: 1px solid rgba(var(--v-theme-on-surface), var(--pm-alpha-25));
}

/* Le dégradé occupe toujours toute la largeur de la piste, quel que soit le remplissage — c'est
   le masque ci-dessous (pas la largeur du dégradé) qui fait varier ce qui est visible. Sans ça,
   un remplissage faible compresserait tout le dégradé vert→rouge dans une portion minuscule au
   lieu de ne révéler que sa partie verte. */
.storage-gradient {
  position: absolute;
  inset: 0;
  background: linear-gradient(to right, rgb(var(--v-theme-pmEmerald)), rgb(var(--v-theme-pmLime)), rgb(var(--v-theme-pmOrange)), rgb(var(--v-theme-pmRed)));
}

.storage-mask {
  position: absolute;
  top: 0;
  bottom: 0;
  right: 0;
  /* Opaque (contrairement au fond translucide de .storage-track) : c'est cette couche qui doit
     réellement cacher la portion non atteinte du dégradé en dessous, pas juste la teinter. */
  background: rgb(var(--v-theme-background));
  transition: left 0.3s ease;
}
</style>
