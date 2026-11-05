<template>
  <!-- Avant de supprimer une photo / un album : prévient si une de ces photos est dans le défi du
       jour (elle y reste jusqu'à minuit pour ne pas fausser la partie, cf.
       backend/src/lib/challengePhotos.ts). Rien d'affiché sinon. -->
  <div v-if="message" class="challenge-notice">
    <v-icon :icon="mdiTarget" size="16" class="flex-shrink-0" />
    <span>{{ message }}</span>
  </div>
</template>

<script setup lang="ts">
import { challengeService } from '@/services/challengeService'
import { mdiTarget } from '@mdi/js'
import { computed, onMounted, ref } from 'vue'

const props = defineProps<{
  // Photos concernées (ids en base, IPhoto.dbId), ou tout un album (`folder`).
  photoDbIds?: (number | undefined)[]
  folder?: string
}>()

const matches = ref(0)

onMounted(async () => {
  try {
    const today = await challengeService.myTodayPhotos()
    if (props.folder) {
      matches.value = today.folders.includes(props.folder) ? 1 : 0
    } else {
      const ids = new Set(today.photoDbIds)
      matches.value = (props.photoDbIds ?? []).filter((id) => id !== undefined && ids.has(id)).length
    }
  } catch {
    // Simple information : rien à afficher si on ne peut pas la charger.
  }
})

const message = computed(() => {
  if (!matches.value) return ''
  const tail = 'du défi du jour : elle y restera visible jusqu\'à minuit, puis en sera retirée.'
  if (props.folder) return `Une photo de cet album fait partie ${tail}`
  const total = props.photoDbIds?.length ?? 0
  return total > 1 ? `Une des photos sélectionnées fait partie ${tail}` : `Cette photo fait partie ${tail}`
})
</script>

<style scoped>
.challenge-notice {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  margin-top: 10px;
  padding: 10px 14px;
  border-radius: var(--pm-radius-sm);
  background: rgba(var(--v-theme-primary), var(--pm-alpha-12));
  font-size: var(--pm-text-xs);
  font-weight: 600;
  line-height: 1.4;
}
</style>
