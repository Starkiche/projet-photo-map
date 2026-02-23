<template>
  <div class="cloudinary-upload">
    <input
      ref="fileInput"
      type="file"
      accept="image/*,video/*"
      :multiple="multiple"
      :disabled="isUploading"
      @change="handleFileSelect"
      style="display: none"
    />

    <v-btn :loading="isUploading" :disabled="isUploading" @click="openFileDialog">
      <template v-if="isUploading"> Téléchargement... ({{ uploadProgress }}%) </template>
      <template v-else>
        {{ buttonText }}
      </template>
    </v-btn>

    <div v-if="uploadedFiles.length > 0" class="mt-4">
      <div v-for="(file, index) in uploadedFiles" :key="index" class="uploaded-file mb-3">
        <div class="d-flex align-center ga-2">
          <v-icon>mdi-check-circle</v-icon>
          <span>{{ file.name }}</span>
        </div>
        <small class="text-grey">Public ID: {{ file.publicId }}</small>
      </div>
    </div>

    <v-alert v-if="error" type="error" class="mt-4" closable @click:close="error = null">
      {{ error }}
    </v-alert>
  </div>
</template>

<script setup lang="ts">
import { CloudinaryService } from '@/services/cloudinaryService'
import { ref } from 'vue'

interface UploadedFile {
  name: string
  publicId: string
  url: string
  width: number
  height: number
  size: number
}

interface Props {
  multiple?: boolean
  folder?: string
  buttonText?: string
  tags?: string[]
}

const props = withDefaults(defineProps<Props>(), {
  multiple: false,
  buttonText: 'Uploader une image'
})

const emit = defineEmits<{
  uploaded: [files: UploadedFile[]]
  error: [error: Error]
}>()

const fileInput = ref<HTMLInputElement>()
const isUploading = ref(false)
const uploadProgress = ref(0)
const error = ref<string | null>(null)
const uploadedFiles = ref<UploadedFile[]>([])

const openFileDialog = () => {
  fileInput.value?.click()
}

const handleFileSelect = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const files = input.files

  if (!files || files.length === 0) return

  error.value = null
  isUploading.value = true
  uploadProgress.value = 0
  uploadedFiles.value = []

  const filesToUpload = props.multiple ? Array.from(files) : [files[0]]
  const uploaded: UploadedFile[] = []

  for (let i = 0; i < filesToUpload.length; i++) {
    try {
      const file = filesToUpload[i]
      if (!file) continue
      const result = await CloudinaryService.uploadImage(file, {
        folder: props.folder,
        tags: props.tags
      })

      uploaded.push({
        name: file.name,
        publicId: result.publicId,
        url: result.secureUrl,
        width: result.width,
        height: result.height,
        size: result.size
      })

      uploadProgress.value = Math.round(((i + 1) / filesToUpload.length) * 100)
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'Upload failed'
      error.value = `Erreur lors du téléchargement: ${errorMsg}`
      emit('error', new Error(errorMsg))
    }
  }

  uploadedFiles.value = uploaded
  emit('uploaded', uploaded)

  // Réinitialiser l'input
  isUploading.value = false
  uploadProgress.value = 0
  if (fileInput.value) {
    fileInput.value.value = ''
  }
}
</script>

<style scoped lang="scss">
.cloudinary-upload {
  .uploaded-file {
    padding: 12px;
    background-color: #f5f5f5;
    border-radius: 4px;
  }
}
</style>
