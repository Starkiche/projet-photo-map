<template>
  <v-snackbar v-model="showToast" :color="color" :timeout="snackBarTimeout" elevation="24" right>
    {{ message }}
    <template v-slot:actions>
      <BaseBtnPrimary color="white" @click="hideToast()" text="Fermer" />
    </template>
  </v-snackbar>
</template>

<script lang="ts" setup>
import { defaultToast } from '@/composables/utils/useToast'
import { TOAST_TYPE } from '@/interfaces/IToast'
import { toastStore } from '@/stores/toastStore'
import { storeToRefs } from 'pinia'
import { computed, ref, watch } from 'vue'

const { toast } = storeToRefs(toastStore())
const { hideToast } = toastStore()

const detfaultToast = defaultToast[TOAST_TYPE.ERROR]
const showToast = ref<boolean>(false)
const message = ref<string>('Une erreur est survenue, veuillez réessayer ultérieurement.')
const color = computed(() => toast.value.color || detfaultToast.color)

const INFINITE_DURATION = '-1'
const THREE_MINUTES = '180000'
const snackBarTimeout = computed(() => (toast.value.color === 'orange' ? INFINITE_DURATION : THREE_MINUTES))

watch(
  () => [toast.value.showToast, toast.value.message],
  () => {
    message.value = toast.value.message || detfaultToast.message
    showToast.value = toast.value.showToast || false
  },
  { immediate: true }
)
</script>
