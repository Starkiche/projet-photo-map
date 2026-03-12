/**
 * Composable pour faciliter l'utilisation de Cloudinary
 */

import { ref, type Ref } from 'vue'
import { CloudinaryService } from '@/services/cloudinaryService'
import type { CloudinaryUploadResponse } from '@/types/cloudinary'

interface UseCloudinaryUpload {
  isUploading: Ref<boolean>
  uploadProgress: Ref<number>
  error: Ref<string | null>
  uploadedFiles: Ref<CloudinaryUploadResponse[]>
  upload: (files: File[], options?: { folder?: string; tags?: string[] }) => Promise<void>
  reset: () => void
}

/**
 * Hook pour gérer les uploads Cloudinary
 */
export function useCloudinaryUpload(): UseCloudinaryUpload {
  const isUploading = ref(false)
  const uploadProgress = ref(0)
  const error = ref<string | null>(null)
  const uploadedFiles = ref<CloudinaryUploadResponse[]>([])

  const upload = async (files: File[], options?: { folder?: string; tags?: string[] }): Promise<void> => {
    error.value = null
    isUploading.value = true
    uploadProgress.value = 0
    uploadedFiles.value = []

    try {
      const uploaded = []

      for (let i = 0; i < files.length; i++) {
        try {
          const file = files[i]
          if (!file) continue
          const result = await CloudinaryService.uploadImage(file, options)
          uploaded.push({
            name: file.name,
            ...result
          })
        } catch (err) {
          const errorMsg = err instanceof Error ? err.message : 'Upload failed'
          error.value = errorMsg
          console.error('Upload error:', err)
        }

        uploadProgress.value = Math.round(((i + 1) / files.length) * 100)
      }

      uploadedFiles.value = uploaded
    } finally {
      isUploading.value = false
    }
  }

  const reset = () => {
    isUploading.value = false
    uploadProgress.value = 0
    error.value = null
    uploadedFiles.value = []
  }

  return {
    isUploading,
    uploadProgress,
    error,
    uploadedFiles,
    upload,
    reset
  }
}

interface UseCloudinaryImage {
  getImageUrl: (publicId: string, transformation?: 'thumbnail' | 'medium' | 'large' | 'fullSize') => string
  getCustomUrl: (publicId: string, transform: Record<string, string | number>) => string
  getDimensions: (width: number, height: number) => { w: number; h: number }
}

/**
 * Hook pour gérer les images Cloudinary
 */
export function useCloudinaryImage(): UseCloudinaryImage {
  const getImageUrl = (
    publicId: string,
    transformation: 'thumbnail' | 'medium' | 'large' | 'fullSize' = 'fullSize'
  ): string => {
    return CloudinaryService.getImageUrl(publicId, transformation)
  }

  const getCustomUrl = (publicId: string, transform: Record<string, string | number>): string => {
    return CloudinaryService.getCustomImageUrl(publicId, transform)
  }

  const getDimensions = (width: number, height: number) => ({
    w: width,
    h: height
  })

  return {
    getImageUrl,
    getCustomUrl,
    getDimensions
  }
}

interface UseCloudinaryOptimization {
  responsive: (baseUrl: string, sizes: { mobile: number; tablet: number; desktop: number }) => string
  lazyLoad: (publicId: string) => boolean
  preload: (publicId: string) => string
}

/**
 * Hook pour les optimisations Cloudinary avancées
 */
export function useCloudinaryOptimization(): UseCloudinaryOptimization {
  const responsive = (baseUrl: string, sizes: { mobile: number; tablet: number; desktop: number }): string => {
    // Vous pouvez implémenter une logique responsive ici
    // Pour maintenant, retourner une version optimisée
    return CloudinaryService.getCustomImageUrl(baseUrl, {
      width: sizes.desktop,
      quality: 'auto',
      format: 'auto'
    })
  }

  const lazyLoad = (publicId: string): boolean => {
    return CloudinaryService.isValidPublicId(publicId)
  }

  const preload = (publicId: string): string => {
    return CloudinaryService.getImageUrl(publicId, 'thumbnail')
  }

  return {
    responsive,
    lazyLoad,
    preload
  }
}
