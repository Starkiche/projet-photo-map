<template>
  <v-card class="address-list-card" rounded="lg" @click="goToDetail()">
    <div class="pa-4">
      <div class="d-flex align-center justify-space-between mb-2">
        <v-chip size="small" :color="list.contributionScope === 'everyone' ? 'primary' : 'secondary'" variant="outlined">
          {{ list.contributionScope === 'everyone' ? 'Ouverte à tous' : 'Abonnés uniquement' }}
        </v-chip>
        <BaseTypography :text="`${list.itemCount} adresse${list.itemCount > 1 ? 's' : ''}`" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
      </div>

      <BaseTypography :text="list.title" :variant="ITypographyVariant.h4" class="font-weight-bold mb-1" />
      <BaseTypography
        v-if="list.description"
        :text="list.description"
        :variant="ITypographyVariant.body2"
        class="text-medium-emphasis address-list-card__description mb-3"
      />

      <div class="d-flex align-center justify-space-between">
        <div class="d-flex align-center ga-2 cursor-pointer" @click.stop="goToProfile()">
          <v-avatar size="24" :color="list.creatorAvatarUrl ? undefined : 'primary'">
            <v-img v-if="list.creatorAvatarUrl" :src="list.creatorAvatarUrl" cover />
            <span v-else class="text-caption font-weight-bold text-white">{{ creatorInitial }}</span>
          </v-avatar>
          <BaseTypography :text="creatorName" :variant="ITypographyVariant.caption" class="text-medium-emphasis text-truncate" />
        </div>
        <div @click.stop>
          <LikeButton target-type="list" :target-id="list.id" />
        </div>
      </div>
    </div>
  </v-card>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import LikeButton from '@/components/app/social/LikeButton.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import type { IAddressList } from '@/views/addressListsPage/interfaces/IAddressList'
import { computed } from 'vue'

const props = defineProps<{ list: IAddressList }>()

const creatorName = computed(() => props.list.creatorDisplayName || props.list.creatorUsername)
const creatorInitial = computed(() => creatorName.value.charAt(0).toUpperCase())

const goToDetail = () => {
  router.push({ name: RouteName.ADDRESS_LIST_DETAIL, params: { id: props.list.id } })
}

const goToProfile = () => {
  router.push({ name: RouteName.USER_PROFILE, params: { username: props.list.creatorUsername } })
}
</script>

<style scoped>
.address-list-card {
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.address-list-card:hover {
  transform: translateY(-2px);
}

.address-list-card__description {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
