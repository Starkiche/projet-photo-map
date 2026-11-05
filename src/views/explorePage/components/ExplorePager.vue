<template>
  <!-- Pagination des listes d'Explorer (Adresses de la communauté, Utilisateurs) : pages numérotées
       et « 13–24 sur 250 ». Masquée s'il n'y a qu'une page. -->
  <nav v-if="pageCount > 1" class="explore-pager" aria-label="Pagination">
    <v-pagination
      :model-value="modelValue"
      :length="pageCount"
      :total-visible="mobile ? 4 : 7"
      :size="mobile ? 'small' : 'default'"
      rounded="circle"
      active-color="primary"
      density="comfortable"
      @update:model-value="(page: number) => emit('update:modelValue', page)"
    />
    <span class="explore-pager__range">{{ rangeLabel }}</span>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useDisplay } from 'vuetify'

const props = defineProps<{ modelValue: number; total: number; pageSize: number; itemLabel?: string }>()
const emit = defineEmits<{ 'update:modelValue': [page: number] }>()

const { mobile } = useDisplay()
const pageCount = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
const rangeLabel = computed(() => {
  const from = (props.modelValue - 1) * props.pageSize + 1
  const to = Math.min(props.total, props.modelValue * props.pageSize)
  return `${from}–${to} sur ${props.total}${props.itemLabel ? ` ${props.itemLabel}` : ''}`
})
</script>

<style scoped>
.explore-pager {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  margin-top: 28px;
}

/* Pages rondes, page en cours en primary (le style par défaut des boutons de l'app l'emportait). */
.explore-pager :deep(.v-pagination__item .v-btn),
.explore-pager :deep(.v-pagination__prev .v-btn),
.explore-pager :deep(.v-pagination__next .v-btn) {
  border-radius: 50% !important;
}

.explore-pager :deep(.v-pagination__item--is-active .v-btn) {
  background: rgb(var(--v-theme-primary)) !important;
  color: rgb(var(--v-theme-pmWhite)) !important;
}

.explore-pager__range {
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--pm-alpha-60));
}
</style>
