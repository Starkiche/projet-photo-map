<template>
  <!-- Paramètres › Stockage utilisé : place occupée par chaque album, du plus lourd au plus léger
       (jauge relative à l'album le plus lourd), puis les photos des adresses à part. Styles :
       settingsSections.scss. -->
  <section class="settings-section">
    <header class="settings-section__header">
      <span class="settings-section__icon"><v-icon :icon="mdiDatabaseOutline" size="24" /></span>
      <div>
        <h2 class="settings-section__title">Stockage utilisé</h2>
        <p class="settings-section__subtitle">Place occupée par chacun de vos albums, du plus lourd au plus léger.</p>
      </div>
    </header>

    <div v-if="!details" class="d-flex justify-center py-8">
      <v-progress-circular indeterminate color="primary" />
    </div>

    <template v-else>
      <div class="settings-card-label">Albums</div>
      <div class="settings-card">
        <p v-if="!details.albums.length" class="settings-card__body settings-item__hint ma-0">Aucune photo dans vos albums pour le moment.</p>
        <router-link
          v-for="album in details.albums"
          :key="album.folder"
          :to="{ name: RouteName.VOYAGE_CONSULT, params: { folder: album.folder } }"
          class="settings-item text-decoration-none"
        >
          <span class="settings-item__icon"><v-icon :icon="mdiImageMultipleOutline" size="20" /></span>
          <span class="settings-item__text">
            <span class="settings-item__label text-truncate">{{ album.title }}</span>
            <span class="settings-item__hint">{{ album.photoCount }} photo{{ album.photoCount > 1 ? 's' : '' }}</span>
            <v-progress-linear :model-value="(album.usedMb / maxMb) * 100" color="primary" rounded height="4" class="mt-1" />
          </span>
          <span class="settings-item__action">{{ formatSize(album.usedMb) }}</span>
        </router-link>
      </div>

      <template v-if="details.addressesMb > 0">
        <div class="settings-card-label">Adresses</div>
        <div class="settings-card">
          <div class="settings-item">
            <span class="settings-item__icon"><v-icon :icon="mdiMapMarkerOutline" size="20" /></span>
            <span class="settings-item__text">
              <span class="settings-item__label">Photos de vos adresses</span>
            </span>
            <span class="settings-item__action">{{ formatSize(details.addressesMb) }}</span>
          </div>
        </div>
      </template>
    </template>
  </section>
</template>

<script setup lang="ts">
import RouteName from '@/router/RouteName'
import { usersService, type StorageDetails } from '@/services/usersService'
import { mdiDatabaseOutline, mdiImageMultipleOutline, mdiMapMarkerOutline } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'

const details = ref<StorageDetails>()

// Album le plus lourd = jauge pleine (la liste arrive déjà triée du plus lourd au plus léger).
const maxMb = computed(() => Math.max(details.value?.albums[0]?.usedMb ?? 0, 1))

// « 350 Mo » sous 1 Go, sinon « 2,3 Go » (même format que SettingsStorageBar.vue).
const formatSize = (mb: number) => {
  if (mb < 1024) {
    return `${mb > 0 && mb < 1 ? '< 1' : Math.round(mb)} Mo`
  }
  return `${String(Math.round((mb / 1024) * 10) / 10).replace('.', ',')} Go`
}

onMounted(async () => {
  details.value = await usersService.getMeStorageAlbums()
})
</script>
