/**
 * Configuration Cloudinary
 * Configuration centralisée pour tous les services Cloudinary
 */

/**
 * Configuration Cloudinary
 * Configuration centralisée pour tous les services Cloudinary
 */

export const cloudinaryConfig = {
  // Cloud Name (mandatory)
  cloudName: import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'dpikr7x83',

  // Upload Preset (pour les uploads non signés depuis le frontend)
  uploadPreset: import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'unsigned-preset',

  // API Key (optionnel pour le frontend)
  apiKey: import.meta.env.VITE_CLOUDINARY_API_KEY || '722845782841428',

  // Transformations par défaut
  transformations: {
    thumbnail: {
      width: 200,
      height: 200,
      crop: 'fill',
      gravity: 'auto',
      quality: 'auto',
      format: 'auto'
    },
    medium: {
      width: 600,
      height: 600,
      crop: 'limit',
      quality: 'auto',
      format: 'auto'
    },
    large: {
      width: 1200,
      crop: 'limit',
      quality: 'auto',
      format: 'auto'
    },
    fullSize: {
      width: 1920,
      crop: 'limit',
      quality: 'auto',
      format: 'auto'
    }
  }
}

export type TransformationType = keyof typeof cloudinaryConfig.transformations
