<template>
  <div
    class="list-item"
    :class="{ 'list-item--hovered': isHovered }"
    role="button"
    tabindex="0"
    @mouseenter="$emit('hover')"
    @mouseleave="$emit('leave')"
    @focus="$emit('hover')"
    @blur="$emit('leave')"
    @click="$emit('open')"
    @keydown.enter="$emit('open')"
  >
    <!-- Adresse d'une liste : numéro (repris sur la pastille de la carte), photo avec l'icône de son
         type, nom, lieu, puis qui l'a ajoutée et ses likes. Survol = mise en avant sur la carte. -->
    <div class="list-item__media">
      <img v-if="item.address.mainPicSrc" :src="adressePicThumb(item.address)" alt="" loading="lazy" class="list-item__photo" />
      <div v-else class="list-item__photo list-item__photo--empty" :style="{ background: typeConfig.hexColor }" />
      <span class="list-item__number">{{ number }}</span>
      <span class="list-item__type" :style="{ background: typeConfig.hexColor }" :title="item.address.typeOfAdress?.[0]">
        <v-icon :icon="typeConfig.icon" size="12" color="white" />
      </span>
    </div>

    <div class="list-item__content">
      <div class="list-item__head">
        <span class="list-item__title">{{ item.address.title }}</span>
        <PmIconBtn :icon="mdiClose" label="Retirer de la liste" size="sm" v-if="canRemove"
         
         
         
         
          class="list-item__remove"
          @click.stop="$emit('remove')" />
      </div>
      <span class="list-item__place">
        <v-icon :icon="mdiMapMarkerOutline" size="12" />
        {{ placeLabel }}
      </span>
      <div class="list-item__foot">
        <button type="button" class="list-item__by" @click.stop="goToProfile()">
          <v-avatar size="18" color="primary">
            <v-img alt="" v-if="item.addedByAvatarUrl" :src="item.addedByAvatarUrl" cover />
            <span v-else class="list-item__initial">{{ addedByInitial }}</span>
          </v-avatar>
          {{ addedByName }}
        </button>
        <div @click.stop>
          <LikeButton target-type="address" :target-id="item.address.id" />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import PmIconBtn from '@/components/ui-kit/form/PmIconBtn.vue'
import LikeButton from '@/components/app/social/LikeButton.vue'
import { adressePicThumb } from '@/helpers/AdressePic.helper'
import router from '@/router'
import RouteName from '@/router/RouteName'
import type { IAddressListItem } from '@/views/addressListsPage/interfaces/IAddressListItem'
import { getAdresseTypeConfig } from '@/views/adressesPage/adresseTypeConfig'
import { mdiClose, mdiMapMarkerOutline } from '@mdi/js'
import { computed } from 'vue'

const props = defineProps<{ item: IAddressListItem; number: number; canRemove: boolean; isHovered: boolean }>()

defineEmits<{ hover: []; leave: []; open: []; remove: [] }>()

const typeConfig = computed(() => getAdresseTypeConfig(props.item.address.typeOfAdress?.[0]))
const placeLabel = computed(() => {
  const { city, country, locationName } = props.item.address
  return city ? `${city}${country ? `, ${country}` : ''}` : locationName || country
})
const addedByName = computed(() => props.item.addedByDisplayName || props.item.addedByUsername)
const addedByInitial = computed(() => addedByName.value.charAt(0).toUpperCase())

const goToProfile = () => {
  router.push({ name: RouteName.USER_PROFILE, params: { username: props.item.addedByUsername } })
}
</script>

<style scoped>
.list-item {
  display: flex;
  gap: 12px;
  padding: 10px;
  border-radius: var(--pm-radius-lg);
  border: 1px solid rgba(var(--v-border-color), 0.1);
  background: rgb(var(--v-theme-surface));
  cursor: pointer;
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease,
    transform 0.15s ease;
}

.list-item:hover,
.list-item--hovered {
  border-color: rgb(var(--v-theme-primary));
  background: rgba(var(--v-theme-primary), var(--pm-alpha-4));
}

.list-item__media {
  position: relative;
  flex-shrink: 0;
  width: 84px;
  height: 84px;
}

.list-item__photo {
  width: 100%;
  height: 100%;
  border-radius: var(--pm-radius-md);
  object-fit: cover;
  display: block;
}

.list-item__photo--empty {
  opacity: var(--pm-alpha-25);
}

.list-item__number {
  position: absolute;
  top: -6px;
  left: -6px;
  display: grid;
  place-items: center;
  min-width: 24px;
  height: 24px;
  padding: 0 6px;
  border-radius: var(--pm-radius-pill);
  border: 2px solid rgb(var(--v-theme-surface));
  background: rgb(var(--v-theme-on-surface));
  color: rgb(var(--v-theme-surface));
  font-size: var(--pm-text-xs);
  font-weight: 800;
}

.list-item__type {
  position: absolute;
  right: -5px;
  bottom: -5px;
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 2px solid rgb(var(--v-theme-surface));
}

.list-item__content {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.list-item__head {
  display: flex;
  align-items: flex-start;
  gap: 4px;
}

.list-item__title {
  flex: 1;
  min-width: 0;
  font-size: var(--pm-text-lg);
  font-weight: 800;
  line-height: 1.25;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.list-item__remove {
  margin: -4px -4px 0 0;
}

.list-item__place {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: var(--pm-text-sm);
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.list-item__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
}

.list-item__by {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 0;
  border: none;
  background: none;
  color: rgba(var(--v-theme-on-surface), var(--v-medium-emphasis-opacity));
  font-size: var(--pm-text-xs);
  cursor: pointer;
}

.list-item__initial {
  font-size: 0.6rem;
  font-weight: 800;
  color: rgb(var(--v-theme-pmWhite));
}
</style>
