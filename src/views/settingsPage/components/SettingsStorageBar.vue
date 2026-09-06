<template>
  <div v-if="usage" class="d-flex align-center flex-wrap ga-6">
    <div class="storage-bar-wrapper">
      <div class="d-flex justify-space-between align-baseline mb-1">
        <BaseTypography text="Stockage utilisé" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
        <BaseTypography :text="`${usedGb} Go / ${quotaGb} Go`" :variant="ITypographyVariant.body2" class="text-medium-emphasis" />
      </div>
      <div class="storage-track">
        <div class="storage-gradient" />
        <div class="storage-mask" :style="{ left: `${pct}%` }" />
      </div>
    </div>
    <BaseTypography
      v-if="!hideQuotaHint"
      :text="`Vous avez droit à ${quotaGb}Go de stockage de photo`"
      :variant="ITypographyVariant.caption"
      class="font-italic text-medium-emphasis"
    />
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { usersService, type StorageUsage } from '@/services/usersService'
import { computed, onMounted, ref } from 'vue'

defineProps<{ hideQuotaHint?: boolean }>()

const usage = ref<StorageUsage>()

const pct = computed(() => (usage.value ? Math.min(100, (usage.value.usedMb / usage.value.quotaMb) * 100) : 0))
const usedGb = computed(() => (usage.value ? Math.round((usage.value.usedMb / 1024) * 10) / 10 : 0))
const quotaGb = computed(() => (usage.value ? Math.round(usage.value.quotaMb / 1024) : 0))

onMounted(async () => {
  usage.value = await usersService.getMeStorage()
})
</script>

<style scoped>
.storage-bar-wrapper {
  width: 100%;
  max-width: 480px;
}

.storage-track {
  position: relative;
  width: 100%;
  height: 12px;
  border-radius: 6px;
  overflow: hidden;
  background: rgba(var(--v-theme-on-surface), 0.08);
  border: 1px solid rgba(var(--v-theme-on-surface), 0.25);
}

/* Le dégradé occupe toujours toute la largeur de la piste, quel que soit le remplissage — c'est
   le masque ci-dessous (pas la largeur du dégradé) qui fait varier ce qui est visible. Sans ça,
   un remplissage faible compresserait tout le dégradé vert→rouge dans une portion minuscule au
   lieu de ne révéler que sa partie verte. */
.storage-gradient {
  position: absolute;
  inset: 0;
  background: linear-gradient(to right, #43a047, #c0d92c, #f9a825, #e53935);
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
