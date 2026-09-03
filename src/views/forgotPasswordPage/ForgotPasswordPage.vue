<template>
  <v-container class="py-8 d-flex flex-column align-center" style="max-width: 500px">
    <template v-if="step === 'sent'">
      <div class="d-flex flex-column align-center text-center pa-6">
        <v-icon :icon="mdiEmailCheckOutline" size="48" color="primary" class="mb-4" />
        <BaseTypography :variant="ITypographyVariant.h2" text="Vérifiez votre boîte mail" class="font-weight-bold mb-2" />
        <BaseTypography
          :variant="ITypographyVariant.body2"
          text="Un email vient de vous être envoyé avec votre nom d'utilisateur et un lien pour choisir un nouveau mot de passe."
          class="text-medium-emphasis mb-6"
        />
        <BaseBtnPrimary text="Retour à l'accueil" variant="text" size="small" @click="router.push(homeRoute())" />
      </div>
    </template>

    <template v-else>
      <div class="d-flex flex-column align-center text-center pa-6 w-100">
        <v-icon :icon="mdiLockQuestion" size="48" color="primary" class="mb-4" />
        <BaseTypography :variant="ITypographyVariant.h2" text="Mot de passe oublié" class="font-weight-bold mb-2" />
        <BaseTypography
          :variant="ITypographyVariant.body2"
          text="Indiquez votre nom d'utilisateur ou votre email, on vous envoie un lien pour le réinitialiser."
          class="text-medium-emphasis mb-6"
        />

        <BaseAlert v-if="errorMessage" type="error" rounded="lg" class="mb-4 w-100">
          <template #alertText>
            <BaseTypography :variant="ITypographyVariant.body2" :text="errorMessage" />
          </template>
        </BaseAlert>

        <v-form class="w-100" @submit.prevent="handleSubmit">
          <BaseInputTextFields
            v-model="identifier"
            label="Nom d'utilisateur ou email"
            variant="outlined"
            class="mb-4"
            required
            name="username"
            autocomplete="username"
          />

          <BaseBtnPrimary
            :disabled="isLoading || !identifier"
            :loading="isLoading"
            size="large"
            block
            rounded="lg"
            text="Envoyer le lien"
            type="submit"
          />
          <BaseBtnPrimary text="Retour à l'accueil" variant="text" size="small" class="mt-3" @click="router.push(homeRoute())" />
        </v-form>
      </div>
    </template>
  </v-container>
</template>

<script setup lang="ts">
import BaseTypography from '@/components/ui-kit/customs/BaseTypography.vue'
import BaseInputTextFields from '@/components/ui-kit/form/BaseInputTextFields.vue'
import { useHomeRoute } from '@/composables/utils/useHomeRoute'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import router from '@/router'
import { useAuthStore } from '@/stores/authStore'
import { useLoaderStore } from '@/stores/loaderStore'
import { mdiEmailCheckOutline, mdiLockQuestion } from '@mdi/js'
import { onMounted, ref } from 'vue'

const authStore = useAuthStore()
const loaderStore = useLoaderStore()
const { homeRoute } = useHomeRoute()

type Step = 'form' | 'sent'
const step = ref<Step>('form')
const identifier = ref('')
const isLoading = ref(false)
const errorMessage = ref('')

const handleSubmit = async () => {
  if (!identifier.value) return
  isLoading.value = true
  errorMessage.value = ''

  const result = await authStore.forgotPassword(identifier.value.trim())

  if (result.success) {
    step.value = 'sent'
  } else {
    errorMessage.value = result.error
  }
  isLoading.value = false
}

onMounted(() => {
  loaderStore.hide()
})
</script>
