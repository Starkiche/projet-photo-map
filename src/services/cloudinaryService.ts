/**
 * Service Cloudinary
 * Gère les uploads et les transformations d'images Cloudinary
 */

import { cloudinaryConfig, type TransformationType } from '@/config/cloudinaryConfig'

interface CloudinarySignature {
  signature: string
  timestamp: number
}

export class CloudinaryService {
  /**
   * Génère l'URL Cloudinary pour une image avec une transformation
   */
  static getImageUrl(publicId: string, transformation: TransformationType = 'fullSize'): string {
    const { cloudName } = cloudinaryConfig
    const params = cloudinaryConfig.transformations[transformation]

    // Construire les paramètres de transformation
    const transformStr = this.buildTransformString(params)

    return `https://res.cloudinary.com/${cloudName}/image/upload/${transformStr}/${publicId}`
  }

  /**
   * Génère une URL avec transformation personnalisée
   */
  static getCustomImageUrl(publicId: string, customTransform: Record<string, string | number>): string {
    const { cloudName } = cloudinaryConfig
    const transformStr = this.buildTransformString(customTransform)

    return `https://res.cloudinary.com/${cloudName}/image/upload/${transformStr}/${publicId}`
  }

  /**
   * Construit la chaîne de transformation Cloudinary
   */
  private static buildTransformString(params: Record<string, string | number>): string {
    const parts: string[] = []

    if (params.width || params.height) {
      const w = params.width ? `w_${params.width}` : ''
      const h = params.height ? `h_${params.height}` : ''
      const crop = params.crop ? `c_${params.crop}` : ''
      const gravity = params.gravity ? `g_${params.gravity}` : ''

      parts.push([w, h, crop, gravity].filter(Boolean).join(','))
    }

    if (params.quality) {
      parts.push(`q_${params.quality}`)
    }

    if (params.format) {
      parts.push(`f_${params.format}`)
    }

    return parts.join('/')
  }

  /**
   * Obtient le lien d'upload Cloudinary
   */
  static getUploadUrl(): string {
    const { cloudName } = cloudinaryConfig
    return `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`
  }

  /**
   * Upload une image vers Cloudinary (côté client)
   */
  static async uploadImage(
    file: File,
    options?: { folder?: string; tags?: string[] }
  ): Promise<{
    publicId: string
    url: string
    secureUrl: string
    width: number
    height: number
    size: number
    latitude: number
    longitude: number
  }> {
    const { uploadPreset } = cloudinaryConfig

    if (!uploadPreset || uploadPreset === 'your-upload-preset') {
      throw new Error("Cloudinary upload preset non configuré. Vérifié vos variables d'environnement.")
    }

    const formData = new FormData()
    formData.append('file', file)
    formData.append('upload_preset', uploadPreset)

    if (options?.folder) {
      formData.append('folder', options.folder)
    }

    if (options?.tags) {
      formData.append('tags', options.tags.join(','))
    }

    // Ajouter un timestamp optionnel pour les uploads non signés
    formData.append('timestamp', Math.floor(Date.now() / 1000).toString())

    try {
      const response = await fetch(this.getUploadUrl(), {
        method: 'POST',
        body: formData
      })

      if (!response.ok) {
        // Essayer de parser la réponse pour connaître l'erreur exacte
        let errorMessage = `Upload failed: ${response.statusText} (${response.status})`
        try {
          const errorData = await response.json()
          if (errorData.error?.message) {
            errorMessage = `Cloudinary error: ${errorData.error.message}`
          }
        } catch (e) {
          // Si la réponse n'est pas du JSON, utiliser le message par défaut
        }
        throw new Error(errorMessage)
      }

      const data = await response.json()

      // Vérifier que les propriétés requises existent
      if (!data.public_id) {
        throw new Error('Invalid Cloudinary response: missing public_id')
      }

      // Extraire les coordonnées GPS des métadonnées EXIF
      let latitude = 0
      let longitude = 0

      // Cloudinary retourne les GPS dans metadata.exif.gps_latitude etc
      if (data.metadata?.exif) {
        const exif = data.metadata.exif
        // Format: "45.123N" ou "45.123"
        if (exif.gps_latitude) {
          latitude = parseFloat(exif.gps_latitude)
          if (exif.gps_latitude_ref === 'S') latitude = -latitude
        }
        if (exif.gps_longitude) {
          longitude = parseFloat(exif.gps_longitude)
          if (exif.gps_longitude_ref === 'W') longitude = -longitude
        }
      }

      return {
        publicId: data.public_id,
        url: data.url,
        secureUrl: data.secure_url,
        width: data.width || 0,
        height: data.height || 0,
        size: data.bytes || 0,
        latitude,
        longitude
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error)
      console.error('Erreur upload Cloudinary:', errorMessage)
      throw new Error(`Cloudinary upload error: ${errorMessage}`)
    }
  }

  /**
   * Génère une signature pour les uploads signés (plus sécurisé, nécessite le backend)
   */
  static async getUploadSignature(): Promise<CloudinarySignature> {
    // Cette méthode devrait appeler votre backend qui génère une signature
    // Voir la route backend pour les détails
    try {
      const response = await fetch('/api/cloudinary/signature')
      if (!response.ok) throw new Error('Failed to get signature')
      return response.json()
    } catch (error) {
      console.error('Erreur signature Cloudinary:', error)
      throw error
    }
  }

  /**
   * Supprime une image (nécessite les permissions et le backend)
   */
  static async deleteImage(publicId: string): Promise<void> {
    try {
      const response = await fetch('/api/cloudinary/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ publicId })
      })

      if (!response.ok) {
        throw new Error(`Delete failed: ${response.statusText}`)
      }
    } catch (error) {
      console.error('Erreur suppression Cloudinary:', error)
      throw error
    }
  }

  /**
   * Valide un public_id Cloudinary
   */
  static isValidPublicId(publicId: string): boolean {
    return typeof publicId === 'string' && publicId.trim().length > 0
  }
}

export default CloudinaryService
