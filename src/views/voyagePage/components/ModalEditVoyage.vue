<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl">
    <template #dialog-text>
      <div class="pa-6">
        <div class="d-flex align-center justify-space-between mb-4">
          <BaseTypography :variant="ITypographyVariant.h3" text="Modifier l'album" class="font-weight-bold" />
          <v-btn :icon="mdiClose" variant="text" size="small" @click="close()" />
        </div>
        <div style="max-height: 65vh; overflow-y: auto" class="pr-1">
          <v-form>
            <VoyageFormFields ref="formFieldsRef" v-model="form" />
          </v-form>

          <!-- Interactions des visiteurs sur l'album et toutes ses photos. Désactiver masque les
               likes / commentaires partout (conservés : ils réapparaissent si on réactive). -->
          <div class="edit-voyage-interactions">
            <div class="edit-voyage-interactions__title">Interactions</div>
            <label class="edit-voyage-interactions__row">
              <span class="edit-voyage-interactions__text">
                <span class="edit-voyage-interactions__label">Autoriser les likes</span>
                <span class="edit-voyage-interactions__hint">Sur l'album et ses photos</span>
              </span>
              <v-switch v-model="likesEnabled" color="primary" density="compact" hide-details inset class="flex-grow-0" />
            </label>
            <label class="edit-voyage-interactions__row">
              <span class="edit-voyage-interactions__text">
                <span class="edit-voyage-interactions__label">Autoriser les commentaires</span>
                <span class="edit-voyage-interactions__hint">Les commentaires existants sont masqués, pas supprimés</span>
              </span>
              <v-switch v-model="commentsEnabled" color="primary" density="compact" hide-details inset class="flex-grow-0" />
            </label>
          </div>
        </div>
        <div class="d-flex justify-end ga-3 mt-6">
          <BaseBtnPrimary variant="outlined" text="Annuler" @click="close()" />
          <BaseBtnPrimary text="Confirmer" :loading="isLoading" @click="submit" />
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import VoyageFormFields from '@/views/voyagesPage/components/VoyageFormFields.vue'
import { useModifyVoyage } from '@/composables/voyages/useModifyVoyage'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import useModalStore from '@/stores/modalStore'
import type { IVoyage } from '@/views/voyagesPage/interfaces/IVoyage'
import { mdiClose } from '@mdi/js'
import { invalidateInteractionSettings } from '@/composables/social/useInteractionSettings'
import { computed, ref } from 'vue'

const props = defineProps<{ voyage: IVoyage; onModified?: (voyage: IVoyage) => void }>()

const { modifyVoyage, isLoading } = useModifyVoyage()
const { close } = useModalStore()

const formFieldsRef = ref<InstanceType<typeof VoyageFormFields>>()

const form = ref<IVoyage>({
  ...props.voyage,
  locations: [...props.voyage.locations],
  tags: [...(props.voyage.tags ?? [])],
  visibility: props.voyage.visibility ?? 'public'
})

const likesEnabled = computed({
  get: () => !form.value.likesDisabled,
  set: (enabled: boolean) => (form.value.likesDisabled = !enabled)
})
const commentsEnabled = computed({
  get: () => !form.value.commentsDisabled,
  set: (enabled: boolean) => (form.value.commentsDisabled = !enabled)
})

const submit = async () => {
  if (!formFieldsRef.value?.validate()) return
  const updated = await modifyVoyage(form.value)
  // Les boutons like / commentaires de l'album et de ses photos relisent leurs réglages.
  invalidateInteractionSettings()
  props.onModified?.(updated)
  close()
}
</script>

<style scoped>
.edit-voyage-interactions {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px solid rgba(var(--v-border-color), 0.12);
}

.edit-voyage-interactions__title {
  margin-bottom: 4px;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: rgb(var(--v-theme-primary));
}

.edit-voyage-interactions__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 0;
  cursor: pointer;
}

.edit-voyage-interactions__text {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.edit-voyage-interactions__label {
  font-size: 0.9rem;
  font-weight: 600;
}

.edit-voyage-interactions__hint {
  font-size: 0.75rem;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
}
</style>
