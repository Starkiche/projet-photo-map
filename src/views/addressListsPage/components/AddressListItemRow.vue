<template>
  <div
    class="address-item-row pa-3 cursor-pointer"
    :class="{ 'address-item-row--hovered': isHovered }"
    @mouseenter="$emit('hover')"
    @mouseleave="$emit('leave')"
    @click="$emit('open')"
  >
    <div class="d-flex align-center justify-space-between">
      <div style="min-width: 0" class="flex-grow-1">
        <BaseTypography :text="item.address.title" :variant="ITypographyVariant.body1" class="font-weight-semiBold text-truncate" />
        <BaseTypography :text="item.address.locationName" :variant="ITypographyVariant.caption" class="text-medium-emphasis text-truncate" />
      </div>
      <v-btn
        v-if="canRemove"
        :icon="mdiClose"
        variant="text"
        size="small"
        title="Retirer de la liste"
        @click.stop="$emit('remove')"
      />
    </div>

    <div class="d-flex align-center justify-space-between mt-2">
      <div class="d-flex align-center ga-2 cursor-pointer" @click.stop="goToProfile()">
        <v-avatar size="20" :color="item.addedByAvatarUrl ? undefined : 'primary'">
          <v-img v-if="item.addedByAvatarUrl" :src="item.addedByAvatarUrl" cover />
          <span v-else class="text-caption font-weight-bold text-white">{{ addedByInitial }}</span>
        </v-avatar>
        <BaseTypography :text="`Ajoutée par ${addedByName}`" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
      </div>
      <div @click.stop>
        <LikeButton target-type="address" :target-id="item.address.id" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import LikeButton from '@/components/app/social/LikeButton.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import type { IAddressListItem } from '@/views/addressListsPage/interfaces/IAddressListItem'
import { mdiClose } from '@mdi/js'
import { computed } from 'vue'

const props = defineProps<{ item: IAddressListItem; canRemove: boolean; isHovered: boolean }>()

defineEmits<{ hover: []; leave: []; open: []; remove: [] }>()

const addedByName = computed(() => props.item.addedByDisplayName || props.item.addedByUsername)
const addedByInitial = computed(() => addedByName.value.charAt(0).toUpperCase())

const goToProfile = () => {
  router.push({ name: RouteName.USER_PROFILE, params: { username: props.item.addedByUsername } })
}
</script>

<style scoped>
.address-item-row {
  border-radius: 8px;
  border: 1px solid rgba(var(--v-border-color), var(--v-border-opacity));
  transition: background-color 0.1s ease, border-color 0.1s ease;
}

.address-item-row:hover,
.address-item-row--hovered {
  background: rgba(var(--v-theme-primary), 0.06);
  border-color: rgb(var(--v-theme-primary));
}
</style>
