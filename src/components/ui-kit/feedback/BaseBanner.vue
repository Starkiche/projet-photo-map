<template>
  <v-banner v-if="showBanner" class="d-flex align-center pa-2 ma-0" bg-color="transparent" border="0">
    <template v-slot:text>
      <div class="d-flex ga-2 align-center">
        <BaseTypography :variant="ITypographyVariant.body1" :text="bannerText" />
        <PmBtn :text="buttonLabel" class="text-decoration-underline align-self-center" @click="handleClose" />
      </div>
    </template>
  </v-banner>
</template>

<script setup lang="ts">
import PmBtn from '@/components/ui-kit/form/PmBtn.vue'
import { ITypographyVariant } from '@/interfaces/ITypographyVariant'
import { ref, toRefs } from 'vue'

interface IProps {
  buttonLabel?: string
  bannerText?: string
  onClose?: () => void
}
const props = withDefaults(defineProps<IProps>(), {
  buttonLabel: 'close',
  bannerText: 'banner text',
  onClose: () => {}
})

const { buttonLabel, bannerText, onClose } = toRefs(props)
const showBanner = ref<boolean>(true)

const handleClose = () => {
  showBanner.value = false
  if (onClose.value) {
    onClose.value()
  }
}
</script>
