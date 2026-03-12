<template>
  <img
    :src="imageUrl"
    :alt="alt"
    :class="className"
    :width="width"
    :height="height"
    :loading="lazy ? 'lazy' : 'eager'"
    @error="onImageError"
  />
</template>

<script setup lang="ts">
import { CloudinaryService } from '@/services/cloudinaryService'
import type { TransformationType } from '@/config/cloudinaryConfig'
import { computed } from 'vue'

interface Props {
  publicId: string
  alt?: string
  transformation?: TransformationType
  className?: string
  width?: number
  height?: number
  lazy?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  alt: 'Image',
  transformation: 'fullSize',
  lazy: true
})

const emit = defineEmits<{
  error: [error: Error]
}>()

const imageUrl = computed(() => {
  if (!props.publicId) return ''
  return CloudinaryService.getImageUrl(props.publicId, props.transformation)
})

const onImageError = (event: Event) => {
  const error = new Error(`Failed to load image: ${props.publicId}`)
  emit('error', error)
  console.error(error)
}
</script>
