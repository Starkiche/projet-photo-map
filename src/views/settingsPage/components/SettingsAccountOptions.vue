<template>
  <div class="d-flex flex-column ga-4" style="max-width: 480px">
    <!-- Mobile uniquement : sur PC le bascule thème reste directement accessible dans la barre de
         navigation (AppNavDesktop.vue) — le dupliquer ici y ferait doublon. Sur mobile, en
         revanche, la barre de navigation n'a plus de menu "Réglages" (remplacé par un accès direct
         aux notifications), donc cette page devient le seul endroit où basculer le thème. -->
    <v-card v-if="mobile" class="pa-4">
      <div class="d-flex align-center justify-space-between">
        <BaseTypography text="Thème" :variant="ITypographyVariant.body1" class="font-weight-semiBold" />
        <DarkModeToggle />
      </div>
    </v-card>

    <v-card class="pa-4">
      <div class="d-flex align-center justify-space-between">
        <div>
          <BaseTypography text="Compte privé" :variant="ITypographyVariant.body1" class="font-weight-semiBold" />
          <BaseTypography
            text="Les demandes de suivi devront être approuvées par vous avant que quelqu'un puisse vous suivre."
            :variant="ITypographyVariant.caption"
            class="font-italic text-medium-emphasis"
            style="font-size: 0.7rem; max-width: 320px"
          />
        </div>
        <v-switch v-model="isPrivate" color="primary" hide-details :disabled="isLoading" @update:model-value="onTogglePrivate" />
      </div>
    </v-card>

    <v-card class="pa-4">
      <BaseTypography text="Mon réseau" :variant="ITypographyVariant.body1" class="font-weight-semiBold mb-3" />
      <div class="d-flex ga-3 flex-wrap">
        <BaseBtnPrimary text="Voir mes abonnés" variant="outlined" :prepend-icon="mdiAccountGroup" @click="openFollowList('followers')" />
        <BaseBtnPrimary text="Voir mes abonnements" variant="outlined" :prepend-icon="mdiAccountArrowRightOutline" @click="openFollowList('following')" />
      </div>
    </v-card>

    <v-card class="pa-4" color="error" variant="tonal">
      <BaseTypography text="Zone dangereuse" :variant="ITypographyVariant.body1" class="font-weight-semiBold mb-1" />
      <BaseTypography
        text="Supprimer votre compte effacera définitivement vos albums, photos, adresses, lieux, likes, commentaires et abonnements."
        :variant="ITypographyVariant.caption"
        class="text-medium-emphasis mb-3"
        style="max-width: 420px"
      />
      <BaseBtnPrimary text="Supprimer mon compte" color="error" :prepend-icon="mdiDeleteOutline" @click="openDeleteAccount" />
    </v-card>
  </div>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import DarkModeToggle from '@/components/app/DarkModeToggle.vue'
import ModalDeleteAccount from '@/components/app/ModalDeleteAccount.vue'
import ModalFollowList from '@/views/homePage/components/ModalFollowList.vue'
import { useUpdateProfile } from '@/composables/users/useUpdateProfile'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { usersService } from '@/services/usersService'
import { useAuthStore } from '@/stores/authStore'
import useModalStore from '@/stores/modalStore'
import useToast from '@/composables/utils/useToast'
import { mdiAccountArrowRightOutline, mdiAccountGroup, mdiDeleteOutline } from '@mdi/js'
import { onMounted, ref } from 'vue'
import { useDisplay } from 'vuetify'

const authStore = useAuthStore()
const modalStore = useModalStore()
const toast = useToast()
const { isLoading, updateProfile } = useUpdateProfile()
const { mobile } = useDisplay()

const isPrivate = ref(false)

onMounted(async () => {
  if (!authStore.currentUsername) return
  const profile = await usersService.getByUsername(authStore.currentUsername)
  isPrivate.value = profile.isPrivate
})

const onTogglePrivate = async (value: boolean | null) => {
  const previous = !value
  const result = await updateProfile({ isPrivate: !!value })
  if (!result) {
    // Échec (déjà signalé par le toast du composable) : on revient à l'état précédent plutôt que
    // de laisser l'interrupteur mentir sur l'état réellement enregistré côté serveur.
    isPrivate.value = previous
    return
  }
  toast.displaySuccess({ message: value ? 'Votre compte est maintenant privé.' : 'Votre compte est maintenant public.', hideCloseButton: true })
}

const openFollowList = (mode: 'followers' | 'following') => {
  if (!authStore.currentUsername) return
  modalStore.open({
    component: ModalFollowList,
    componentProps: { username: authStore.currentUsername, mode, isOwnProfile: true }
  })
}

const openDeleteAccount = () => {
  modalStore.open({ component: ModalDeleteAccount })
}
</script>
