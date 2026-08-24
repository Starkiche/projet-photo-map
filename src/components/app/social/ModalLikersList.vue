<template>
  <BaseDialog :fullscreen="false" card-class="rounded-xl" card-style="width: 380px;" title-class="likers-list-title">
    <template #dialog-title>
      <BaseTypography :variant="ITypographyVariant.h3" text="Likes" class="font-weight-bold" />
    </template>

    <template #dialog-text>
      <div style="max-height: 60vh; overflow-y: auto">
        <div v-if="isLoading" class="d-flex justify-center py-6">
          <v-progress-circular indeterminate color="primary" size="24" />
        </div>
        <div v-else-if="!likers.length" class="py-4 text-center">
          <BaseTypography text="Personne n'a encore liké." :variant="ITypographyVariant.body2" class="text-medium-emphasis" />
        </div>
        <div v-else class="d-flex flex-column ga-1">
          <div
            v-for="liker in likers"
            :key="liker.username"
            class="d-flex align-center ga-3 py-2 px-1 liker-row cursor-pointer"
            @click="goToProfile(liker.username)"
          >
            <v-avatar size="40" color="primary" class="flex-shrink-0">
              <v-img v-if="liker.avatarUrl" :src="liker.avatarUrl" cover />
              <span v-else class="text-body-1 font-weight-bold text-white">{{ initial(liker) }}</span>
            </v-avatar>
            <div style="min-width: 0">
              <BaseTypography :text="liker.displayName || liker.username" :variant="ITypographyVariant.body2" class="font-weight-semiBold" />
              <BaseTypography v-if="liker.displayName" :text="`@${liker.username}`" :variant="ITypographyVariant.caption" class="text-medium-emphasis" />
            </div>
          </div>
        </div>
      </div>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '@/components/ui-kit/containment/BaseDialog.vue'
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import RouteName from '@/router/RouteName'
import { likesService, type Liker, type LikeTargetType } from '@/services/likesService'
import useModalStore from '@/stores/modalStore'
import useToast from '@/composables/utils/useToast'
import { onMounted, ref } from 'vue'

const props = defineProps<{ targetType: LikeTargetType; targetId: number }>()

const { close } = useModalStore()
const toast = useToast()

const likers = ref<Liker[]>([])
const isLoading = ref(true)

const initial = (liker: Liker) => (liker.displayName || liker.username || '?').charAt(0).toUpperCase()

onMounted(async () => {
  try {
    likers.value = await likesService.listLikers(props.targetType, props.targetId)
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err)
    toast.displayError({ message: `Erreur lors du chargement : ${errorMessage}` })
  } finally {
    isLoading.value = false
  }
})

const goToProfile = (username: string) => {
  close()
  router.push({ name: RouteName.USER_PROFILE, params: { username } })
}
</script>

<style scoped>
.liker-row:hover {
  background: rgba(var(--v-theme-primary), 0.05);
  border-radius: 8px;
}
</style>

<!-- Non scopé, volontairement : VDialog téléporte son contenu (v-card-title compris) hors de
     l'arbre DOM de ce composant — un `:deep()` en <style scoped> ne l'atteindrait jamais (même
     contrainte que ModalFollowList.vue/AuthModal.vue). Titre centré + bouton de fermeture en
     cercle sombre flottant, pour rester cohérent avec ModalFollowList.vue (même type de pop-up :
     titre + liste de personnes). -->
<style>
.likers-list-title {
  position: relative;
  justify-content: center;
  padding: 24px 24px 16px;
  border-bottom: none !important;
  border-block-end-width: 0 !important;
}

.likers-list-title .v-btn {
  /* `top`/`right` positifs, contrairement à l'ancienne version (-14px) : le cercle flottait alors
     hors des bornes de la carte, qui a `overflow: hidden` (BaseDialog.vue) — il se retrouvait
     rogné, ne laissant plus qu'un éclat à peine visible au lieu du cercle complet. */
  position: absolute;
  top: 12px;
  right: 12px;
  background: rgb(30, 41, 59);
  border-radius: 50%;
}

.likers-list-title .v-btn .v-icon {
  color: white;
}
</style>
